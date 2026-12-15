import type { Mount, Launch } from '../../net/client/game';
import { connect, type Session, type Status } from '../../net/client/index';
import sim, { DIG, DOWN, LEFT, READY, RIGHT, SELECT, UP, rank, start, type State } from './sim/index';
import { plots } from './sim/plots';
import { Screens, type Action, type Mode, type Screen, type Target } from './screens';
import { I, STAGE_H, STAGE_W, layer, paint, setQuality, type Quality } from './art/pen';
import { Board, banner } from './board';
import { Sound } from './sound';

const keys: Record<string, number> = {
  KeyW: UP, KeyA: LEFT, KeyS: DOWN, KeyD: RIGHT, Space: DIG,
  ArrowUp: UP, ArrowLeft: LEFT, ArrowDown: DOWN, ArrowRight: RIGHT, Enter: DIG,
};
const saveKey = 'snowbank-scramble:stars';
const qualityKey = 'snowbank-quality';
const qualities: Quality[] = ['low', 'medium', 'high'];
function storedQuality(): Quality {
  const saved = localStorage.getItem(qualityKey) as Quality | null;
  return saved && qualities.includes(saved) ? saved : 'high';
}
function loadStars() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) ?? '[]');
    return plots.map((_, i) => ([1, 2, 3].includes(saved?.[i]) ? Number(saved[i]) : 0));
  } catch { return plots.map(() => 0); }
}

export const mount: Mount = (canvas, game, launch) => {
  const ctx = canvas.getContext('2d')!;
  const buffer = layer(STAGE_W, STAGE_H, () => {});
  const screens = new Screens(), sound = new Sound();
  const down = new Set<string>();
  const grace = new Map<string, number>();
  let sent = -1;
  const phases: Status['phase'][] = [];
  const trail: string[] = [];
  let screen: Screen = 'preload', mode: Mode = 'solo';
  let state: State | null = null, status: Status = { phase: 'closed' };
  let board: Board | undefined, session: Session<State> | undefined;
  let targets: Target[] = [], focus = -1, dirty = true;
  let frames = 0, elapsed = 0, search = 0, copyUntil = 0, last = performance.now();
  let played: number | undefined;
  let announced = -1, announcedAt = 0;
  let queued = false;
  let cursor = 0;
  let coach = localStorage.getItem('snowbank-coach') ? 9 : 0;
  let walls = 0;
  let best = loadStars();
  let quality = storedQuality();
  setQuality(quality);
  let load = 0, intro = 0, splashAt = last;
  const skipIntro = new URLSearchParams(location.search).has('nointro');
  const unlocked = (i: number) => i === 0 || best[i - 1] > 0;
  const firstOpen = () => { const i = plots.findIndex((_, n) => !best[n] && unlocked(n)); return i < 0 ? 0 : i; };

  if (import.meta.env.MODE === 'e2e') Object.defineProperty(window, 'snow', {
    get: () => ({ screen, mode, status, state, targets, frames, phases, best, trail, quality, width: STAGE_W, height: STAGE_H, view: { ...view }, canvas: { w: canvas.width, h: canvas.height }, beats: sound.beats }),
  });
  if (import.meta.env.MODE === 'e2e') trail.push(`${Math.round(performance.now())}:${screen}`);
  canvas.tabIndex = 0;
  canvas.style.imageRendering = 'pixelated';
  ctx.imageSmoothingEnabled = false;

  // Period stage: one fixed 550 x 400 back buffer, scaled by whole steps when it fits and
  // letterboxed in ink. Below the native size it scales down rather than cropping the HUD.
  const view = { ox: 0, oy: 0, scale: 1 };
  function fit() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(rect.width * dpr)), h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
  }
  new ResizeObserver(fit).observe(canvas);
  fit();

  function clear() {
    down.clear();
    grace.clear();
    sent = -1;
    session?.input(0);
  }
  function show(next: Screen) {
    if (import.meta.env.MODE === 'e2e') trail.push(`${Math.round(performance.now())}:${next}`);
    clear();
    focus = -1;
    screen = next;
    targets = [];
    dirty = true;
    intro = 0;
    last = performance.now();
    canvas.style.cursor = 'default';
  }
  function close() {
    played = undefined;
    announced = -1;
    const old = session;
    session = undefined;
    old?.close();
    state = null;
    board = undefined;
    status = { phase: 'closed' };
    copyUntil = 0;
    elapsed = 0;
  }
  function finish() {
    if (status.result === 'won' && state) {
      best = loadStars();
      best[state.level] = Math.max(best[state.level], rank(state));
      try { localStorage.setItem(saveKey, JSON.stringify(best)); } catch {}
    }
    if (screen !== 'results') sound.finish(status.result === 'won');
    show('results');
  }
  function begin(s: State) {
    sound.setWorld(plots[s.level].world);
    state = s;
    played = s.level;
    walls = 0;
    board = new Board(s);
    show('play');
  }
  function local(level: number) {
    if (mode !== 'practice') close();
    begin(start(level, mode !== 'two'));
  }
  function announce() {
    if (mode !== 'online') return;
    const far = best.every(n => n > 0) ? plots.length - 1 : firstOpen(), now = performance.now();
    if (far === announced && now - announcedAt < 400) return;
    announced = far;
    announcedAt = now;
    session?.input(READY + far);
  }
  function sync(s: State) {
    state = s;
    if (s.chooser !== -1) {
      if (s.chooser !== status.seat || played === undefined) announce();
      if (played !== undefined) {
        if (s.chooser === status.seat) session?.input(SELECT + played);
        return;
      }
      const setup = s.chooser === status.seat ? 'map' : 'waiting';
      if (screen !== setup) show(setup);
    } else if (!board || screen === 'map' || screen === 'waiting') begin(s);
  }
  function online(request: Launch) {
    close();
    mode = 'online';
    show('lobby');
    const connection = connect({
      slug: game.slug, sim, launch: request,
      onStatus(update) {
        if (session !== connection) return;
        status = update;
        if (import.meta.env.MODE === 'e2e') phases.push(update.phase);
        if (update.phase === 'playing') {
          mode = 'online';
          board = undefined;
          const sample = connection.sample();
          if (sample) sync(sample);
        } else if (update.phase === 'finished' || update.phase === 'opponent-left') {
          state = connection.sample();
          finish();
        } else {
          if (update.phase === 'searching') search = performance.now();
          show('lobby');
        }
      },
    });
    session = connection;
  }
  async function copy() {
    const link = status.link;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      if (status.link === link) { copyUntil = performance.now() + 1800; dirty = true; }
    } catch {
      if (status.link === link) window.prompt('Copy this party link:', link);
    }
  }
  function cycleQuality() {
    quality = qualities[(qualities.indexOf(quality) + 1) % qualities.length];
    setQuality(quality);
    try { localStorage.setItem(qualityKey, quality); } catch {}
    sound.click();
    dirty = true;
  }
  function activate(action: Action) {
    if (import.meta.env.MODE === 'e2e') trail.push(`${Math.round(performance.now())}:act:${String(action)}`);
    sound.unlock();
    if (action !== 'sound' && action !== 'quality') sound.click();
    if (typeof action === 'number') {
      if (!unlocked(action)) { sound.deny(); return; }
      if (mode === 'online') session?.input(SELECT + action);
      else local(action);
      return;
    }
    switch (action) {
      case 'home': case 'leave': close(); show('title'); break;
      case 'online': case 'help': case 'map': case 'pause': show(action); break;
      case 'solo': case 'two': close(); mode = action; cursor = firstOpen(); show('map'); break;
      case 'party': case 'quickplay': online({ mode: action }); break;
      case 'practice': mode = 'practice'; local(0); break;
      case 'next': if (state && unlocked(state.level + 1)) local(state.level + 1); break;
      case 'resume': show('play'); break;
      case 'copy': void copy(); break;
      case 'forfeit': session?.forfeit(); break;
      case 'rematch':
        if (mode === 'online') session?.rematch();
        else local(state!.level);
        break;
      case 'portal': location.assign(import.meta.env.BASE_URL); break;
      case 'sound': sound.toggle(); sound.click(); dirty = true; break;
      case 'music': sound.toggleMusic(); sound.click(); dirty = true; break;
      case 'quality': cycleQuality(); break;
    }
  }
  function mask(second = false) {
    const now = performance.now();
    let dir = 0, dig = 0;
    for (const code of down) {
      if (mode === 'two' && second !== (code.startsWith('Arrow') || code === 'Enter')) continue;
      if (keys[code] === DIG) dig = DIG;
      else dir = keys[code];
    }
    for (const [code, until] of grace) {
      if (now > until) { grace.delete(code); continue; }
      if (down.has(code)) continue;
      if (mode === 'two' && second !== (code.startsWith('Arrow') || code === 'Enter')) continue;
      if (keys[code] === DIG) dig = DIG;
      else dir = dir || keys[code];
    }
    return dir | dig;
  }
  function input() {
    if (mode !== 'online') return;
    const bits = mask();
    if (bits === sent) return;
    sent = bits;
    session?.input(bits);
  }
  function keyboard(event: KeyboardEvent) {
    const code = event.code;
    if (event.type === 'keyup') {
      down.delete(code);
      if (screen === 'play') input();
      return;
    }
    if (event.metaKey || event.altKey || event.ctrlKey || (event.target !== canvas && event.target !== document.body)) return;
    if (!keys[code] && !['KeyM', 'Escape', 'KeyP'].includes(code)) return;
    event.preventDefault();
    if (event.repeat) return;
    sound.unlock();
    if (screen === 'preload' || screen === 'splash') { enter(); return; }
    if (code === 'KeyM') { activate('sound'); return; }
    if (code === 'Escape' || code === 'KeyP') {
      if (screen === 'play') activate('pause');
      else if (screen === 'pause') activate('resume');
      else if (code === 'Escape') activate('home');
      return;
    }
    if (screen === 'map' && keys[code] && keys[code] !== DIG) {
      const step = keys[code] === LEFT ? -1 : keys[code] === RIGHT ? 1 : keys[code] === UP ? -8 : 8;
      const next = cursor + step;
      if (next >= 0 && next < plots.length) cursor = next;
      focus = -1;
      dirty = true;
      input();
      return;
    }
    if (screen === 'play') {
      down.add(code);
      grace.set(code, performance.now() + 130);
      input();
    } else if (code.startsWith('Arrow') && targets.length) {
      const delta = code === 'ArrowDown' || code === 'ArrowRight' ? 1 : -1;
      focus = (Math.max(0, focus) + delta + targets.length) % targets.length;
      dirty = true;
    } else if (code === 'Space' || code === 'Enter') {
      if (screen === 'map') { activate(cursor); return; }
      const target = targets[Math.max(focus, 0)];
      if (target) activate(target.action);
      else if (!targets.length) queued = true;
    }
  }
  function hit(e: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * canvas.width / rect.width;
    const py = (e.clientY - rect.top) * canvas.height / rect.height;
    const x = (px - view.ox) / view.scale, y = (py - view.oy) / view.scale;
    if (x < 0 || y < 0 || x > STAGE_W || y > STAGE_H) return -1;
    return targets.findIndex(t => Math.abs(x - t.x) <= t.w / 2 && Math.abs(y - t.y) <= t.h / 2);
  }
  canvas.addEventListener('pointermove', e => {
    const i = hit(e);
    if (focus !== i) { focus = i; dirty = true; canvas.style.cursor = i < 0 ? 'default' : 'pointer'; }
  });
  canvas.addEventListener('pointerleave', () => { focus = -1; dirty = true; });
  canvas.addEventListener('click', e => {
    canvas.focus({ preventScroll: true });
    const t = targets[hit(e)];
    if (screen === 'preload' || screen === 'splash') { enter(); return; }
    if (t) activate(t.action);
  });
  window.addEventListener('keydown', keyboard);
  window.addEventListener('keyup', keyboard);
  window.addEventListener('blur', () => {
    clear();
    if (mode !== 'online' && screen === 'play') show('pause');
  });
  window.addEventListener('pagehide', () => { close(); show('title'); });

  function teach(s: State): string[] | null {
    if (coach > 2 || mode !== 'solo' || s.level !== 0) return null;
    let snow = 0;
    for (const v of s.ground) if (v & 1) snow++;
    if (coach === 0 && s.left < plots[0].waves[0].length) coach = 1;
    else if (coach === 1) {
      if (snow > 0 && (!walls || snow < walls)) walls = snow;
      if (snow > walls) coach = 2;
    } else if (coach === 2 && snow <= walls) { coach = 9; try { localStorage.setItem('snowbank-coach', '1'); } catch {} }
    const lines = [['WALK ONTO A BULB TO DIG IT UP', ''],
      ['FACE OPEN GROUND, PRESS SPACE', 'TO RAISE A BANK IN A LINE'],
      ['PRESS SPACE AGAIN', 'TO SMASH THE WHOLE ROW']][Math.min(coach, 2)];
    if (coach > 2) return null;
    return lines;
  }
  function advance(now: number) {
    if (mode === 'online' && status.phase === 'playing') {
      const sample = session?.sample();
      if (sample) sync(sample);
    } else if (screen === 'play' && state) {
      last = Math.max(last, now - 250);
      while (now - last >= 100) {
        last += 100;
        sim.applyInput(state, 0, mask());
        if (mode === 'two') sim.applyInput(state, 1, mask(true));
        sim.step(state);
        const result = sim.result(state);
        if (result) {
          if (mode === 'practice') { mode = 'online'; state = null; show('lobby'); }
          else { status = { phase: 'finished', result }; finish(); }
          return;
        }
      }
    }
  }

  // The preloader runs real preparation: the poster, the field surround, the sprites and the
  // audio graph. One stage per frame so the bar is honest about how much is left.
  const prep: (() => void)[] = [
    () => screens.prepare(),
    () => screens.prepareSheets(),
    () => Board.prepare(),
    () => sound.prepare(),
  ];
  let step = 0;
  const mountAt = performance.now();

  /** Where the session actually starts, once the preloader has done its work. */
  function enter() {
    const pick = Number(new URLSearchParams(location.search).get('level'));
    const wanted = Number.isInteger(pick) && pick > 0 && pick <= plots.length && unlocked(pick - 1) ? pick - 1 : -1;
    if (wanted >= 0 && (launch.mode === 'solo' || launch.mode === 'title')) local(wanted);
    else if (launch.mode === 'solo') { cursor = firstOpen(); show('map'); }
    else if (launch.mode !== 'title') online(launch);
    else show('title');
  }
  function preparing(now: number) {
    if (step < prep.length) { prep[step++](); load = step / prep.length; }
    if (step < prep.length || (!skipIntro && now - mountAt < 700)) return;
    if (skipIntro) enter();
    else { splashAt = now; show('splash'); }
  }

  function frame(now: number) {
    if (screen === 'preload') {
      preparing(now);
    } else if (screen === 'splash') {
      intro = now - splashAt;
      if (intro > 1500) enter();
    }
    input();
    if (copyUntil && now > copyUntil) { copyUntil = 0; dirty = true; }
    if (screen === 'lobby' && search && Math.floor((now - search) / 1000) !== elapsed) {
      elapsed = Math.floor((now - search) / 1000);
      dirty = true;
    }
    if (screen === 'splash' || screen === 'preload') dirty = true;
    advance(now);
    const moving = screen === 'play' || (screen === 'pause' && mode === 'online');
    const alive = moving || screen === 'results' || screen === 'lobby';
    if (alive || dirty) {
      paint(buffer.getContext('2d')!, () => {
        if (state && board && (moving || screen === 'pause' || screen === 'results')) {
          const coachLines = screen === 'play' ? teach(state) : null;
          board.draw(state, now, sound, status.seat ?? 0, mode === 'two', mode === 'practice', !!coachLines);
          if (coachLines) banner(coachLines, 318);
        }
        const fresh = dirty || screen === 'pause' || !moving;
        if (fresh) {
          targets = screens.draw({
            screen, mode, state, status, elapsed, best, muted: sound.muted, music: sound.music,
            quality, load, intro, copied: !!copyUntil, cursor, coach, unlocked: plots.map((_, i) => unlocked(i)),
          }, focus);
          if (dirty) canvas.ariaLabel = `${game.title}: ${screen}. ${targets.map(t => t.label).join(', ')}`;
          dirty = false;
        }
        if (queued && targets.length) {
          queued = false;
          const choice = targets[Math.max(focus, 0)];
          if (choice) activate(choice.action);
        }
      });
      // Whole-step nearest-neighbour upscale, centred, letterboxed in the game's own ink;
      // if the frame is smaller than the stage it scales down instead of cropping.
      const raw = Math.min(canvas.width / STAGE_W, canvas.height / STAGE_H);
      view.scale = raw >= 1 ? Math.floor(raw) : raw;
      view.ox = Math.round((canvas.width - STAGE_W * view.scale) / 2);
      view.oy = Math.round((canvas.height - STAGE_H * view.scale) / 2);
      ctx.imageSmoothingEnabled = quality === 'low';
      ctx.fillStyle = I;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = quality === 'low';
      ctx.drawImage(buffer, view.ox, view.oy, STAGE_W * view.scale, STAGE_H * view.scale);
      ctx.imageSmoothingEnabled = false;
      if (alive) frames++;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
};
