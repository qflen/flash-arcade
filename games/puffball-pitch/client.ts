import type { Mount, Launch } from '../../net/client/game';
import { connect, type Session, type Status } from '../../net/client/index';
import sim, { LEFT, RIGHT, JUMP, KICK, type State } from './sim/index';
import { cpu } from './cpu';
import { H, W, at, drawOn, layer } from './art/pen';
import { Pitch } from './renderer';
import { drawTargets, Screens, type Mode, type Target, type Action, type Screen } from './screens';
import { Sound } from './sound';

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
  const ctx = canvas.getContext('2d')!;
  const screens = new Screens();
  const sound = new Sound();
  const held = new Set<string>();
  const taps = new Map<string, number>();
  let pitch: Pitch;
  let mode: Mode = 'solo';
  let screen: Screen = 'splash';
  let difficulty: 0 | 1 | 2 = 0;
  let state: State | null = null;
  let status = neutral;
  let session: Session<State> | undefined;
  let targets: Target[] = [];
  let switches: HTMLCanvasElement;
  let highlighted = -1;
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
      get: () => ({ status, state, phases, frames, screen, mode, difficulty, targets }),
    });
  }
  canvas.tabIndex = 0;
  canvas.style.touchAction = 'manipulation';

  function clear() {
    held.clear();
    taps.clear();
    session?.input(0);
  }
  function show(next: Screen) {
    screen = next;
    dirty = true;
    highlighted = -1;
    targets = [];
    canvas.style.cursor = 'default';
    clear();
    last = performance.now();
  }
  function close() {
    const old = session;
    session = undefined;
    old?.close();
    status = neutral;
    state = null;
    elapsed = 0;
    copyUntil = 0;
  }
  function begin() {
    pitch ??= new Pitch();
    lastHit = state?.hit ?? -1;
    lastGoal = state ? state.players[0].score + state.players[1].score : 0;
    lastJump = state?.players.map((p) => p.vy) ?? [0, 0];
    show('match');
    sound.whistle();
  }
  function startLocal(next: 'two' | 'solo' | 'practice') {
    if (next !== 'practice') close();
    mode = next;
    state = sim.init(crypto.getRandomValues(new Uint32Array(1))[0]);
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
          begin();
        } else if (update.phase === 'finished' || update.phase === 'opponent-left') {
          state = connection.sample();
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
        dirty = true;
        break;
      case 'online':
      case 'difficulty':
      case 'instructions':
        show(action);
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
        show('match');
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
        if (keys[code] & (JUMP | KICK)) taps.set(code, performance.now() + 38);
        if (mode === 'online') session?.input(mask(false));
      } else {
        const expiry = taps.get(code);
        if (expiry && expiry > performance.now()) {
          setTimeout(() => {
            if (taps.get(code) === expiry) release(code);
          }, expiry - performance.now());
        } else release(code);
      }
      return;
    }
    if (e.type !== 'keydown' || e.repeat) return;
    if (screen === 'splash') {
      show('title');
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (screen === 'match') activate('pause');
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
      show('title');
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
          show('results');
        }
        return;
      }
    }
  }
  function effects(s: State) {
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
    if (screen === 'splash' && now - start > 650) show('title');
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
    if (mode === 'online' && (screen === 'match' || screen === 'pause')) state = session?.sample() ?? null;
    else if (screen === 'match') local(now);
    const moving = screen === 'match' || (screen === 'pause' && mode === 'online');
    if (moving || dirty)
      drawOn(ctx, () => {
        if ((moving || screen === 'pause') && state) {
          pitch.draw(state, { two: mode === 'two', practice: mode === 'practice', seat: status.seat });
          if (moving) {
            frames++;
            effects(state);
          }
        }
        if (dirty || screen === 'pause') {
          targets = screens.paint({
            screen,
            status,
            elapsed,
            muted: sound.muted,
            mode,
            copied: !!copyUntil,
            scores: state?.players.map((p) => p.score) ?? [0, 0],
          });
          if (dirty) {
            canvas.setAttribute(
              'aria-label',
              `${game.title}: ${screen}. ${targets.map((t) => t.label).join(', ')}`,
            );
            if (screen === 'match')
              switches = layer(109, 60, () =>
                at(-851, 0, 1, () => drawTargets(targets, highlighted, mode, sound.muted)),
              );
          }
        }
        if (screen === 'match') ctx.drawImage(switches, 851, 0);
        else drawTargets(targets, highlighted, mode, sound.muted);
        dirty = false;
      });
    requestAnimationFrame(frame);
  }
  if (launch.mode === 'solo') show('difficulty');
  else if (launch.mode !== 'title') online(launch);
  requestAnimationFrame(frame);
};
