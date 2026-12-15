import type { Mount, Launch } from '../../net/client/game';
import { connect, type Session, type Status } from '../../net/client/index';
import sim, { PICKS, exhibition, LEFT, RIGHT, JUMP, KICK, type State } from './sim/index';
import { cpu } from './cpu';
import { H, W, drawOn } from './art/pen';
import { Pitch } from './renderer';
import { drawTargets, Screens, type Mode, type Target, type Action, type Screen } from './screens';
import { Sound } from './sound';
import { captains, grounds, legs, lineup, pick } from './content';
import { loadPrefs, loadRecords, recordMatch, savePrefs, saveRecords } from './records';

const keys: Record<string, number> = {
  KeyA: LEFT,
  KeyD: RIGHT,
  KeyW: JUMP,
  KeyS: KICK,
  ArrowLeft: LEFT,
  ArrowRight: RIGHT,
  ArrowUp: JUMP,
  ArrowDown: KICK,
  Space: KICK,
};
const neutral: Status = { phase: 'closed' };

export const mount: Mount = (canvas, game, launch) => {
  // The page shows the cabinet-sized frame; the game itself is always drawn at
  // its 600x450 period stage and upscaled smoothly by the browser.
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const screens = new Screens();
  const prefs = loadPrefs();
  const sound = new Sound();
  sound.muted = !prefs.sound;
  sound.music = prefs.music;
  const query = new URLSearchParams(location.search);
  const team = lineup(query);
  const records = loadRecords();
  let saved = true;
  let credited = false;
  let earned: string[] = [];
  let collected = 0;
  const held = new Set<string>();
  const taps = new Set<string>();
  // Taps stay held until a simulation tick has sampled them, so neither a slow
  // frame nor a fast one can eat a jump: a render callback count is not the
  // same thing as the 60 Hz clock the input is read on.
  const latched = new Map<string, { tick: number; at: number }>();
  let pitch: Pitch;
  let mode: Mode = 'solo';
  let screen: Screen = 'splash';
  // Tests run without the preloader; ?preload=1 keeps it for a capture.
  const skip = import.meta.env.MODE === 'e2e' && !query.has('preload');
  let quality = prefs.quality;
  let progress = 0;
  let total = 1;
  let jobs: (() => void)[] | undefined;
  let difficulty: 0 | 1 | 2 = 0;
  let state: State | null = null;
  let status = neutral;
  let session: Session<State> | undefined;
  let targets: Target[] = [];
  let highlighted = -1;
  let picking = false;
  let wantPick = 0;
  let pickTimer = 0;
  let creditedTick = -1;
  let dirty = true;
  let frames = 0;
  let copyUntil = 0;
  let searchStart = 0;
  let elapsed = 0;
  let last = performance.now();
  const start = last;
  let lastHit = -1,
    lastGoal = 0,
    lastJump = [0, 0];
  const phases: Status['phase'][] = [];
  if (import.meta.env.MODE === 'e2e') {
    Object.defineProperty(canvas, 'pitch', {
      get: () => ({ status, state, phases, frames, screen, mode, difficulty, targets, team, records }),
    });
  }
  const stopOnHide = () => stopPick();
  window.addEventListener('pagehide', stopOnHide);
  canvas.tabIndex = 0;
  canvas.style.touchAction = 'manipulation';

  function clear() {
    held.clear();
    taps.clear();
    latched.clear();
    session?.input(0);
  }
  function show(next: Screen) {
    if (next === 'title' || next === 'results') {
      wantPick = 0;
      stopPick();
    }
    if (screen === 'coach' && !records.coached) {
      records.coached = true;
      saved = saveRecords(records);
    }
    screen = next;
    dirty = true;
    highlighted = -1;
    targets = [];
    canvas.style.cursor = 'default';
    clear();
    last = performance.now();
  }
  function welcome() {
    show(records.coached ? 'title' : 'coach');
  }
  function remember() {
    savePrefs({ sound: !sound.muted, music: sound.music, quality });
  }
  // The preloader does real work: it builds the three cached grounds, the four
  // captain sheets and the title art, one job per frame, so the percentage is
  // the actual load rather than a timer.
  function prepare() {
    pitch ??= new Pitch();
    const list = pitch.prepare();
    list.push(screens.prepare());
    total = list.length;
    progress = 0;
    jobs = list;
  }
  function loading() {
    if (!jobs?.length) return;
    jobs.shift()!();
    progress = (total - jobs.length) / total;
    dirty = true;
  }
  function credit() {
    if (credited || !state || mode === 'practice' || mode === 'two' || status.phase !== 'finished') return;
    credited = true;
    creditedTick = state.tick;
    const seat = status.seat ?? 0;
    const me = state.players[seat];
    const forfeit = status.result === 'forfeit';
    const won = forfeit ? status.forfeitedBy === 1 - seat : status.result === (seat ? 'p2' : 'p1');
    earned = recordMatch(records, mode, won, me.score, state.players[1 - seat].score, me.collected, forfeit);
    saved = saveRecords(records);
    if (mode === 'cup' && records.leg === legs.length) sound.cup();
  }
  function stopPick() {
    clearInterval(pickTimer);
    pickTimer = 0;
    session?.input(mask(false));
  }
  function close() {
    const old = session;
    stopPick();
    session = undefined;
    old?.close();
    status = neutral;
    state = null;
    wantPick = 0;
    creditedTick = -1;
    elapsed = 0;
    copyUntil = 0;
    earned = [];
    credited = false;
  }
  const choosing = () => !!state && state.pickTime > 0 && state.locked !== 3;
  function begin() {
    pitch ??= new Pitch();
    lastHit = state?.hit ?? -1;
    lastGoal = state ? state.players[0].score + state.players[1].score : 0;
    lastJump = state?.players.map((p) => p.vy) ?? [0, 0];
    collected = state?.players.reduce((n, p) => n + p.collected, 0) ?? 0;
    picking = choosing();
    show(picking ? 'pick' : 'match');
    if (!picking) sound.whistle();
  }
  function startLocal(next: 'two' | 'solo' | 'practice' | 'cup') {
    if (next !== 'practice') close();
    mode = next;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    if (next === 'cup') {
      if (!records.leg) records.skipper = team.left;
      difficulty = records.leg === 0 ? 0 : records.leg === 1 ? 1 : 2;
      state = exhibition(
        seed,
        records.leg,
        records.skipper,
        (records.skipper + records.leg + 1) % captains.length,
      );
    } else state = exhibition(seed, team.arena, team.left, team.right);
    begin();
  }
  function online(request: Launch) {
    close();
    mode = 'online';
    pitch ??= new Pitch();
    show('lobby');
    status = { phase: 'connecting' };
    const connection = connect({
      slug: game.slug,
      sim,
      launch: request,
      onStatus(update) {
        if (connection !== session) return;
        const previous = status.phase;
        status = update;
        if (import.meta.env.MODE === 'e2e') phases.push(update.phase);
        if (update.phase === 'playing') {
          mode = 'online';
          state = connection.sample();
          if (credited && state && state.tick < creditedTick) {
            earned = [];
            credited = false;
          }
          begin();
        } else if (update.phase === 'finished' || update.phase === 'opponent-left') {
          state = connection.sample();
          if (update.phase === 'finished') credit();
          else earned = [];
          if (previous === 'playing') sound.whistle();
          show('results');
        } else {
          if (update.phase === 'searching') searchStart = performance.now();
          show('lobby');
        }
      },
    });
    session = connection;
  }
  async function copyLink() {
    const link = status.link;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      if (link === status.link) {
        copyUntil = performance.now() + 1800;
        dirty = true;
      }
    } catch {
      if (link === status.link) window.prompt('Copy this match link:', link);
    }
  }

  function activate(action: Action) {
    sound.unlock();
    sound.click();
    switch (action) {
      case 'sound':
        sound.toggle();
        remember();
        dirty = true;
        break;
      case 'music':
        sound.musicOn(!sound.music);
        remember();
        dirty = true;
        break;
      case 'quality':
        quality = (quality + 1) % 3;
        pitch = new Pitch();
        prepare();
        show(screen);
        remember();
        break;
      case 'online':
      case 'difficulty':
      case 'instructions':
      case 'team':
      case 'trophies':
      case 'coach':
      case 'cup':
        if (screen === 'results') close();
        show(action);
        break;
      case 'cycleLeft':
      case 'cycleRight':
        pick(team, action === 'cycleRight', 1);
        dirty = true;
        break;
      case 'arena':
        team.arena = (team.arena + 1) % grounds.length;
        dirty = true;
        break;
      case 'newCup':
        records.leg = 0;
        saved = saveRecords(records);
        show('cup');
        break;
      case 'startLeg':
        startLocal('cup');
        break;
      case 'portal':
        location.assign(import.meta.env.BASE_URL);
        break;
      case 'easy':
      case 'normal':
      case 'hard':
        difficulty = action === 'easy' ? 0 : action === 'normal' ? 1 : 2;
        startLocal('solo');
        break;
      case 'two':
      case 'practice':
        startLocal(action);
        break;
      case 'party':
      case 'quickplay':
        online({ mode: action });
        break;
      case 'copy':
        void copyLink();
        break;
      case 'pause':
        show('pause');
        break;
      case 'resume':
        show(picking ? 'pick' : 'match');
        break;
      case 'pick0':
      case 'pick1':
      case 'pick2':
      case 'pick3':
        wantPick = PICKS[Number(action.slice(4))];
        session?.select(wantPick);
        pickTimer ||= window.setInterval(() => {
          if (!wantPick || (state && state.tick > 0)) stopPick();
          else session?.select(wantPick);
        }, 150);
        break;
      case 'forfeit':
        session?.forfeit();
        break;
      case 'rematch':
        if (mode === 'online') session?.rematch();
        else startLocal(mode);
        break;
      case 'home':
      case 'leave':
        close();
        show('title');
        break;
    }
  }

  function mask(right: boolean) {
    let bits = 0;
    for (const code of held) {
      if (mode !== 'two' || right === code.startsWith('Arrow')) bits |= keys[code];
    }
    return (bits & (LEFT | RIGHT)) === (LEFT | RIGHT) ? bits & ~(LEFT | RIGHT) : bits;
  }
  function release(code: string) {
    taps.delete(code);
    held.delete(code);
    if (mode === 'online') session?.input(mask(false));
  }
  function keyboard(e: KeyboardEvent) {
    if (e.type === 'keydown' && (e.altKey || e.ctrlKey || e.metaKey)) return;
    if (
      e.target instanceof HTMLElement &&
      e.target !== canvas &&
      e.target !== document.body &&
      e.type === 'keydown'
    )
      return;
    const code = e.code;
    if ((screen === 'match' && keys[code]) || (e.type === 'keyup' && held.has(code))) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.type === 'keydown') {
        sound.unlock();
        held.add(code);
        if (keys[code] & (JUMP | KICK)) {
          taps.add(code);
          latched.delete(code);
        }
        if (mode === 'online') session?.input(mask(false));
      } else if (taps.has(code)) latched.set(code, { tick: state?.tick ?? 0, at: performance.now() });
      else release(code);
      return;
    }
    if (e.type !== 'keydown' || e.repeat) return;
    if (screen === 'splash') {
      welcome();
      return;
    }
    if (screen === 'team' && ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
      pick(team, code.startsWith('Arrow'), code === 'KeyA' || code === 'ArrowLeft' ? -1 : 1);
      dirty = true;
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (screen === 'match' || screen === 'pick') activate('pause');
      else if (screen === 'pause') activate('resume');
      else if (code === 'Escape') activate('home');
      return;
    }
    if (code === 'KeyM') {
      activate('sound');
      return;
    }
    if (code.startsWith('Arrow') && targets.length) {
      e.preventDefault();
      const step = code === 'ArrowDown' || code === 'ArrowRight' ? 1 : -1;
      highlighted =
        highlighted < 0
          ? step === 1
            ? 0
            : targets.length - 1
          : (highlighted + step + targets.length) % targets.length;
      dirty = true;
    }
    if (screen === 'pick' && /^Digit[1-4]$/.test(code)) {
      e.preventDefault();
      activate(`pick${Number(code.slice(5)) - 1}` as Action);
      return;
    }
    if ((code === 'Enter' || code === 'Space') && screen !== 'match') {
      e.preventDefault();
      const choice = targets[highlighted] ?? targets[0];
      if (choice) activate(choice.action);
    }
  }
  function locate(event: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / W, rect.height / H);
    const x = (event.clientX - rect.left - rect.width / 2) / scale + W / 2;
    const y = (event.clientY - rect.top - rect.height / 2) / scale + H / 2;
    return targets.findIndex((t) => Math.abs(x - t.x) <= t.w / 2 && Math.abs(y - t.y) <= t.h / 2);
  }
  canvas.addEventListener('pointermove', (event) => {
    const index = locate(event);
    canvas.style.cursor = index < 0 ? 'default' : 'pointer';
    if (index !== highlighted) {
      highlighted = index;
      dirty = true;
    }
  });
  canvas.addEventListener('pointerleave', () => {
    highlighted = -1;
    dirty = true;
  });
  canvas.addEventListener('click', (event) => {
    canvas.focus({ preventScroll: true });
    if (screen === 'splash') {
      welcome();
      return;
    }
    const choice = targets[locate(event)];
    if (choice) activate(choice.action);
  });
  window.addEventListener('keydown', keyboard);
  window.addEventListener('keyup', keyboard);
  window.addEventListener('blur', () => {
    clear();
    if (screen === 'match' && mode !== 'online') show('pause');
  });
  window.addEventListener('pagehide', () => {
    close();
    show('title');
  });

  function local(now: number) {
    if (!state) return;
    last = Math.max(now - 100, last);
    while (now - last >= 1000 / 60) {
      last += 1000 / 60;
      sim.applyInput(state, 0, mask(false));
      sim.applyInput(
        state,
        1,
        mode === 'two' ? mask(true) : cpu(state, 1, mode === 'practice' ? 0 : difficulty),
      );
      sim.step(state);
      const result = sim.result(state);
      if (result) {
        sound.goal();
        if (mode === 'practice') {
          state = null;
          show('lobby');
        } else {
          status = { phase: 'finished', result };
          credit();
          show('results');
        }
        return;
      }
    }
  }
  function effects(s: State) {
    const boosts = s.players[0].collected + s.players[1].collected;
    if (boosts > collected) {
      collected = boosts;
      sound.boost();
    }
    if (s.hit > lastHit) {
      lastHit = s.hit;
      sound.hit();
    }
    if (s.players[0].score + s.players[1].score > lastGoal) {
      lastGoal++;
      sound.goal();
    }
    for (const i of [0, 1]) {
      if (s.players[i].vy < 0 && lastJump[i] >= 0) sound.jump();
      lastJump[i] = s.players[i].vy;
    }
  }
  function frame(now: number) {
    if (jobs?.length) loading();
    if (screen === 'loading' && !jobs?.length && now - start > 320) show('splash');
    if (screen === 'splash' && now - start > 650) welcome();
    if (copyUntil && now >= copyUntil) {
      copyUntil = 0;
      dirty = true;
    }
    if (screen === 'lobby' && (status.phase === 'searching' || status.phase === 'still-searching')) {
      const age = Math.floor((now - searchStart) / 1000);
      if (age !== elapsed) {
        elapsed = age;
        dirty = true;
      }
    }
    if (mode === 'online' && screen !== 'lobby' && screen !== 'results') {
      state = session?.sample() ?? null;
      if (pickTimer && (!wantPick || (state && state.tick > 0))) stopPick();

      const next = choosing();
      if (next !== picking && (screen === 'pick' || screen === 'match')) {
        picking = next;
        show(next ? 'pick' : 'match');
        if (!next) sound.whistle();
      }
    } else if (screen === 'match') local(now);
    const moving = screen === 'match' || screen === 'pick' || (screen === 'pause' && mode === 'online');
    if (moving || dirty)
      drawOn(ctx, () => {
        if ((moving || screen === 'pause') && state) {
          pitch.draw(state, {
            two: mode === 'two',
            practice: mode === 'practice',
            seat: status.seat,
            quality,
            muted: sound.muted,
            music: sound.music,
          });
          if (screen === 'match') {
            frames++;
            effects(state);
          }
        }
        if (dirty || screen === 'pause' || screen === 'pick') {
          targets = screens.paint({
            screen,
            status,
            elapsed,
            muted: sound.muted,
            music: sound.music,
            quality,
            progress,
            mode,
            copied: !!copyUntil,
            scores: state?.players.map((p) => p.score) ?? [0, 0],
            lineup: state
              ? { arena: state.arena, left: state.players[0].captain, right: state.players[1].captain }
              : team,
            records,
            earned,
            saved,
            locked: state?.locked ?? 3,
            pickSeconds: state ? (state.locked === 3 ? 0 : Math.ceil(state.pickTime / 60)) : 0,
          });
          if (dirty) {
            canvas.setAttribute(
              'aria-label',
              `${game.title}: ${screen}. ${targets.map((t) => t.label).join(', ')}`,
            );
          }
        }
        drawTargets(targets, highlighted, sound.muted, sound.music);
        dirty = false;
      });
    for (const [code, tap] of latched) {
      const since = performance.now() - tap.at;
      // Local play samples input every simulation tick, so one tick is enough.
      // Online, the net clock can advance without queueing controls, so a tap
      // has to outlive several of its sixty-hertz sends before it is dropped.
      const used = mode === 'online' ? since > 100 : (state?.tick ?? 0) > tap.tick;
      if (used || since > 250) {
        latched.delete(code);
        release(code);
      }
    }
    requestAnimationFrame(frame);
  }
  if (!skip) {
    screen = 'loading';
    prepare();
  }
  const opening = query.get('screen');
  if (launch.mode === 'solo') show('difficulty');
  else if (launch.mode !== 'title') online(launch);
  else if (
    captains.some((p) => p.name.toLowerCase() === query.get('captain')) ||
    grounds.some((g) => g.id === query.get('arena'))
  )
    show('team');
  else if (opening === 'cup' || opening === 'trophies' || opening === 'coach') show(opening);
  requestAnimationFrame(frame);
};
