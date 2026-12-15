import type { Launch, Mount } from '../../net/client/game';
import { connect, type Session, type Status } from '../../net/client/index';
import sim, { DOWN, FIRE, LEFT, ready, RIGHT, UP, type State } from './sim/index';
import { maze } from './sim/maze';
import { cpu, settle } from './cpu';
import { drawOn, layer, setGrade } from './art/pen';
import { lettersWidth } from './art/letters';
import { arena } from './art/field';
import { Field, footer, type Quality } from './renderer';
import { Menus, type Action, type Screen, type Target } from './screens';
import { Sound } from './sound';
import { load, owned, quality as recalledQuality, save, setQuality, shelf, tally, type Profile } from './store';
import { PAINTS, toyBounds } from './art/toy';

const keys: Record<string, number> = {
  KeyW: UP,
  KeyS: DOWN,
  KeyA: LEFT,
  KeyD: RIGHT,
  Space: FIRE,
  ArrowUp: UP,
  ArrowDown: DOWN,
  ArrowLeft: LEFT,
  ArrowRight: RIGHT,
  Enter: FIRE,
  NumpadEnter: FIRE,
};
const second = (code: string) => code.startsWith('Arrow') || code === 'Enter' || code === 'NumpadEnter';
const neutral: Status = { phase: 'closed' };

export const mount: Mount = (canvas, game, launch: Launch) => {
  const ctx = canvas.getContext('2d')!;
  const menus = new Menus();
  const sound = new Sound();
  const field = new Field();
  const held = new Set<string>();
  const skip = new URLSearchParams(location.search).get('intro') === 'off';
  let mode: 'solo' | 'two' | 'online' = 'solo';
  let screen: Screen = 'loading';
  let grade: Quality = recalledQuality();
  setGrade(grade);
  let difficulty = 0;
  let state: State | null = null;
  let status: Status = neutral;
  let session: Session<State> | undefined;
  let targets: Target[] = [];
  let highlighted: Action | null = null;
  let dirty = true;
  let frames = 0;
  let draws = 0;
  let copyUntil = 0;
  let elapsed = 0;
  let searchStart = 0;
  let last = performance.now();
  let shells = 0;
  let bouts = 0;
  let rang = 0;
  let clanged = 0;
  let taps: [number, number] = [0, 0];
  let sent = -1;
  let driven: 0 | 1 | null = null;
  let practice = false;
  let profile: Profile = load();

  /** Real start-up work: the bar moves when a piece of the game is actually ready. */
  const boot: [string, () => void][] = [
    ['TYPE', () => {
      for (const t of ['TIN TUSSLE', 'PARTY WITH A FRIEND', 'FIND A RIVAL NOW', 'MORE GAMES', 'HOW TO PLAY', 'TOY SHOP'])
        lettersWidth(t, 14, { track: 8 });
    }],
    ['PAINT', () => toyBounds(PAINTS.tiger)],
    ['TOYS', () => {
      toyBounds(PAINTS.shark, true);
      toyBounds(PAINTS.brass);
    }],
    ['SOUND', () => sound.unlock()],
    ['BOARD', () => arena(1, maze(1).walls)],
    ['BOX', () => layer(640, 480, () => menus.paint('title', options()))],
  ];
  let step = 0;
  let stepAt = performance.now();

  /** Only an official finish counts, once per match, keyed by the server's match number. */
  const record = (won: boolean, rounds: number) => {
    const id = `${mode}:${status.match ?? `solo-${bouts}`}:${status.round ?? rounds}`;
    const next = tally(profile, id, won, rounds);
    if (next === profile) return;
    profile = next;
    save(profile);
  };
  const seat = () => status.seat ?? 0;
  /** Your paint job on your toy, and the rival in the other paint on the shelf. */
  const skins = (): [typeof PAINTS.tiger, typeof PAINTS.tiger] => {
    const mine = PAINTS[profile.skin] ?? PAINTS.tiger;
    const rival = PAINTS[profile.skin === 'shark' ? 'tiger' : 'shark'];
    const theirs = mode === 'two' ? rival : PAINTS.shark;
    return seat() === 0 ? [mine, theirs] : [theirs, mine];
  };
  let scored: [number, number] = [0, 0];
  const phases: Status['phase'][] = [];

  function options() {
    return {
      status,
      elapsed,
      muted: sound.muted,
      copied: !!copyUntil,
      scores: state ? ([state.tanks[0].score, state.tanks[1].score] as [number, number]) : ([0, 0] as [number, number]),
      local: seat() as 0 | 1,
      hot: highlighted,
      profile,
      difficulty,
      mode: (practice ? 'solo' : mode) as 'solo' | 'two' | 'online',
      quality: grade,
      music: sound.music,
      loading: boot.length ? Math.min(1, step / boot.length) : 1,
    };
  }

  if (import.meta.env.MODE === 'e2e') {
    Object.defineProperty(canvas, 'tint', {
      get: () => ({
        status, state, phases, frames, draws, screen, mode, difficulty, targets,
        quality: grade, music: sound.music, muted: sound.muted, loading: step / boot.length,
        drive: (seat: 0 | 1) => {
          driven = seat;
        },
      }),
    });
  }
  canvas.tabIndex = 0;
  canvas.style.touchAction = 'manipulation';

  function clear() {
    held.clear();
    sent = 0;
    session?.input(0);
  }
  function show(next: Screen) {
    screen = next;
    dirty = true;
    highlighted = null;
    targets = [];
    canvas.style.cursor = 'default';
    clear();
    last = performance.now();
  }
  function close() {
    const old = session;
    session = undefined;
    practice = false;
    old?.close();
    status = neutral;
    state = null;
    elapsed = 0;
    copyUntil = 0;
  }
  function begin() {
    bouts++;
    scored = [0, 0];
    shells = 0;
    sent = -1;
    show('match');
    sound.whirr();
  }
  function fresh(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
    state = sim.init(seed);
    begin();
  }
  function online(request: Launch) {
    close();
    mode = 'online';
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
          if (previous !== 'playing' || practice) {
            practice = false;
            state = connection.sample();
            begin();
          }
        } else if (update.phase === 'finished' || update.phase === 'opponent-left') {
          state = connection.sample();
          if (update.phase === 'finished') {
            const mine = update.seat === 0 ? 'p1' : 'p2';
            const won = update.result === mine || update.forfeitedBy === (1 - (update.seat ?? 0));
            if (won) sound.fanfare();
            else sound.lose();
            record(won, state ? state.round : 1);
          } else {
            sound.clatter();
          }
          show('lobby');
        } else {
          if (update.phase === 'searching') searchStart = performance.now();
          if (!practice) show('lobby');
          if (update.phase === 'hosting') sound.wind();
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
      if (link === status.link) window.prompt('Copy this party link:', link);
    }
  }

  function activate(action: Action) {
    sound.unlock();
    if (action !== 'sound' && action !== 'music' && action !== 'quality') sound.click();
    switch (action) {
      case 'sound':
        sound.toggle();
        dirty = true;
        break;
      case 'music':
        sound.toggleMusic();
        dirty = true;
        break;
      case 'quality':
        grade = (grade + 1) % 3 as Quality;
        setGrade(grade);
        setQuality(grade);
        sound.plink();
        dirty = true;
        break;
      case 'play':
      case 'cpu':
      case 'how':
        show(action);
        break;
      case 'portal':
        location.assign(import.meta.env.BASE_URL);
        break;
      case 'easy':
      case 'normal':
      case 'hard':
        difficulty = action === 'easy' ? 0 : action === 'normal' ? 1 : 2;
        close();
        mode = 'solo';
        fresh();
        break;
      case 'two':
        close();
        mode = 'two';
        fresh();
        break;
      case 'party':
      case 'quickplay':
        online({ mode: action });
        break;
      case 'practice':
        fresh();
        practice = true;
        break;
      case 'copy':
        void copyLink();
        break;
      case 'cancel':
        close();
        show('title');
        break;
      case 'shop':
        show('shop');
        break;
      case 'paint0':
      case 'paint1':
      case 'paint2':
      case 'paint3':
      case 'paint4': {
        const row = shelf[Number(action.slice(5))];
        if (!owned(profile, row)) {
          sound.plink();
          break;
        }
        profile.skin = row.skin;
        save(profile);
        dirty = true;
        break;
      }
      case 'pause':
        show('pause');
        break;
      case 'resume':
        show('match');
        break;
      case 'restart':
        if (mode === 'online' && !practice) show('match');
        else if (state) fresh(state.seed);
        break;
      case 'forfeit':
        if (!practice) session?.forfeit();
        else {
          practice = false;
          state = null;
          show('lobby');
        }
        break;
      case 'rematch':
        if (mode === 'online' && !practice) session?.rematch();
        else fresh();
        break;
      case 'back':
        show(screen === 'how' || screen === 'cpu' ? 'play' : 'title');
        break;
      case 'home':
        close();
        show('title');
        break;
    }
  }

  function mask(rightSide: boolean, now = performance.now()) {
    let bits = 0;
    for (const code of held) {
      if (mode === 'two' && rightSide !== second(code)) continue;
      bits |= keys[code];
    }
    if ((bits & (UP | DOWN)) === (UP | DOWN)) bits &= ~(UP | DOWN);
    if ((bits & (LEFT | RIGHT)) === (LEFT | RIGHT)) bits &= ~(LEFT | RIGHT);
    if (now < taps[rightSide ? 1 : 0]) bits |= FIRE;
    return bits;
  }
  function keyboard(e: KeyboardEvent) {
    if (e.type === 'keydown' && (e.altKey || e.ctrlKey || e.metaKey)) return;
    if (e.target instanceof HTMLElement && e.target !== canvas && e.target !== document.body && e.type === 'keydown') return;
    const code = e.code;
    if ((screen === 'match' && keys[code]) || (e.type === 'keyup' && held.has(code))) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.type === 'keydown') {
        sound.unlock();
        held.add(code);
        if (keys[code] & FIRE) taps[mode === 'two' && second(code) ? 1 : 0] = performance.now() + 90;
      } else {
        held.delete(code);
      }
      return;
    }
    if (e.type !== 'keydown' || e.repeat) return;
    if (screen === 'loading') {
      step = boot.length;
      show('splash');
      return;
    }
    if (screen === 'splash') {
      show('title');
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (screen === 'match') show('pause');
      else if (screen === 'pause') show('match');
      else if (code === 'Escape') {
        close();
        show('title');
      }
      return;
    }
    if (code === 'KeyM') {
      activate('sound');
      return;
    }
    if (code.startsWith('Arrow') && targets.length) {
      e.preventDefault();
      const step = code === 'ArrowDown' || code === 'ArrowRight' ? 1 : -1;
      const atIndex = targets.findIndex((t) => t.action === highlighted);
      const next = atIndex < 0 ? (step > 0 ? 0 : targets.length - 1) : (atIndex + step + targets.length) % targets.length;
      highlighted = targets[next].action;
      dirty = true;
    }
    if ((code === 'Enter' || code === 'Space') && screen !== 'match') {
      e.preventDefault();
      const choice = targets.find((t) => t.action === highlighted) ?? targets[0];
      if (choice) activate(choice.action);
    }
  }
  function locate(event: MouseEvent) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / canvas.width, box.height / canvas.height);
    const x = (event.clientX - box.left - box.width / 2) / scale + canvas.width / 2;
    const y = (event.clientY - box.top - box.height / 2) / scale + canvas.height / 2;
    return targets.find((t) => Math.abs(x - t.x) <= t.w / 2 && Math.abs(y - t.y) <= t.h / 2) ?? null;
  }
  canvas.addEventListener('pointermove', (event) => {
    const hit = locate(event);
    canvas.style.cursor = hit ? 'pointer' : 'default';
    if ((hit?.action ?? null) !== highlighted) {
      highlighted = hit?.action ?? null;
      dirty = true;
    }
  });
  canvas.addEventListener('pointerleave', () => {
    highlighted = null;
    dirty = true;
  });
  canvas.addEventListener('click', (event) => {
    canvas.focus({ preventScroll: true });
    if (screen === 'loading') {
      step = boot.length;
      show('splash');
      return;
    }
    if (screen === 'splash') {
      show('title');
      return;
    }
    const hit = locate(event);
    if (hit) activate(hit.action);
  });
  window.addEventListener('keydown', keyboard);
  window.addEventListener('keyup', keyboard);
  window.addEventListener('blur', () => {
    clear();
    if (screen === 'match') show('pause');
  });
  window.addEventListener('pagehide', () => {
    sound.stop();
    close();
    show('title');
  });

  function cues(s: State) {
    if (s.balls.length > shells) sound.pop();
    shells = s.balls.length;
    if (field.pings > rang) sound.ricochet();
    rang = field.pings;
    if (field.hits > clanged) sound.crunch();
    clanged = field.hits;
    for (const seat of [0, 1] as const) {
      if (s.tanks[seat].score > scored[seat]) sound.clatter();
    }
    if (s.tanks[0].score !== scored[0] || s.tanks[1].score !== scored[1]) sound.clatter();
    scored = [s.tanks[0].score, s.tanks[1].score];
  }

  function tickLocal(now: number) {
    if (!state) return;
    last = Math.max(now - 100, last);
    while (now - last >= 1000 / 60) {
      last += 1000 / 60;
      sim.applyInput(state, 0, mask(false));
      sim.applyInput(state, 1, mode === 'two' ? mask(true) : cpu(state, difficulty));
      sim.step(state);
      if (state.age > ready) cues(state);
      const result = sim.result(state);
      if (result) {
        status = { phase: 'finished', result, seat: 0 };
        show('results');
        if (result === 'p1') sound.fanfare();
        else sound.lose();
        if (!practice) record(result === 'p1', state.round);
        return;
      }
    }
  }

  /** The preloader paints once per completed piece of real start-up work. */
  function booting(now: number) {
    if (step >= boot.length) {
      show('splash');
      return;
    }
    if (now - stepAt < 90) return;
    drawOn(ctx, boot[step][1]);
    step++;
    stepAt = now;
    dirty = true;
    if (step >= boot.length) show('splash');
  }

  function frame(now: number) {
    if (screen === 'loading') booting(now);
    if (screen === 'splash' && now - last > 1500) show('title');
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
    if (mode === 'online' && !practice && (screen === 'match' || screen === 'pause')) {
      const next = session?.sample() ?? null;
      if (next && next !== state) dirty = true;
      state = next;
    } else if (screen === 'match') tickLocal(now);

    const playing = screen === 'match';
    if (playing || dirty) {
      drawOn(ctx, () => {
        if ((playing || screen === 'pause') && state) {
          field.draw(state, mode === 'two' ? 0 : (status.seat ?? 0), skins(), grade);
          const hud = footer(mode === 'two', sound.muted, grade);
          if (playing) {
            frames++;
            if (state.tanks[mode === 'two' ? 0 : (status.seat ?? 0)].input & (UP | DOWN)) sound.tread();
            if (mode === 'online') cues(state);
          }
          if (mode === 'online' || playing) {
            targets = [
              { ...hud.pause, action: 'pause', label: 'Pause' },
              { ...hud.sound, action: 'sound', label: 'Sound' },
              { ...hud.quality, action: 'quality', label: `Quality: ${['low', 'medium', 'high'][grade]}` },
            ];
          }
        }
        if (screen !== 'match') {
          targets = menus.paint(screen, options());
          const spot = targets.find((t) => t.action === highlighted);
          if (spot) {
            ctx.save();
            ctx.strokeStyle = '#ffe9a8';
            ctx.lineWidth = 2;
            ctx.strokeRect(spot.x - spot.w / 2 - 3, spot.y - spot.h / 2 - 3, spot.w + 6, spot.h + 6);
            ctx.restore();
          }
          canvas.setAttribute('aria-label', `${game.title}: ${screen}. ${targets.map((t) => t.label).join(', ')}`);
        }
        dirty = false;
        draws++;
      });
    }
    if (mode === 'online' && !practice && screen === 'match') {
      const bits = driven === null || !state ? mask(false) : settle(state, status.seat ?? 0);
      if (bits !== sent) {
        sent = bits;
        session?.input(bits);
      }
    }
    requestAnimationFrame(frame);
  }

  if (skip) {
    step = boot.length;
    show('title');
  }
  if (launch.mode === 'solo') {
    step = boot.length;
    show('cpu');
  } else if (launch.mode !== 'title') {
    step = boot.length;
    online(launch);
  }
  requestAnimationFrame(frame);
};
