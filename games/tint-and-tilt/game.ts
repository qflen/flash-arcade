import { Keyboard } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import {
  BLUE, DOWN, DX, DY, GREEN, LEFT, MUD, ORANGE, PURPLE, RED, RIGHT, STONE, Tile, UP, YELLOW,
  isSolved, parseLevel, solveSteps, tilt,
  type Board, type Dir, type Move, type SolveResult, type State,
} from './logic';
import { LEVELS } from './levels';

const SLUG = 'tint-and-tilt';
const W = 800;
const H = 600;
const STEP_TIME = 0.055;
const TOTAL = LEVELS.length;

type Scene = 'title' | 'select' | 'playing' | 'stuck' | 'cleared' | 'won';

interface Save {
  unlocked: number;
  stars: number[];
  best: number[];
}

const FILL: Record<number, string> = {
  [STONE]: '#a7a9b4', [RED]: '#ff4f5e', [YELLOW]: '#ffcf3a', [BLUE]: '#3b8cff',
  [ORANGE]: '#ff9530', [GREEN]: '#38c76a', [PURPLE]: '#a25bff', [MUD]: '#7b5a3f',
};
const EDGE: Record<number, string> = {
  [STONE]: '#6c6f7d', [RED]: '#b8243a', [YELLOW]: '#c98f0e', [BLUE]: '#1d55b8',
  [ORANGE]: '#c2600b', [GREEN]: '#1d8541', [PURPLE]: '#6a2fc0', [MUD]: '#4b3420',
};
const NOTE: Record<number, number> = { [RED]: 523, [YELLOW]: 659, [BLUE]: 392, [ORANGE]: 587, [GREEN]: 698, [PURPLE]: 440, [MUD]: 147, [STONE]: 196 };

const TILT_KEYS: readonly (readonly string[])[] = [
  ['ArrowUp', 'KeyW'],
  ['ArrowRight', 'KeyD'],
  ['ArrowDown', 'KeyS'],
  ['ArrowLeft', 'KeyA'],
];
const CONFIRM = ['Space', 'Enter', 'NumpadEnter'];

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; r: number }

interface Anim {
  dir: Dir;
  before: State;
  moves: Move[];
  t: number;
  maxSteps: number;
  /** Seconds at which each blob's slide ended (for wobble), by id. */
  landed: Map<number, number>;
  fx: Set<number>;
}

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.tabIndex = 0;
  canvas.style.touchAction = 'none';
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;

  const keys = new Keyboard();
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, stars: [], best: [] });
  const save = store.load();

  let scene: Scene = 'title';
  let time = 0;
  let cursor = Math.min(save.unlocked, TOTAL) - 1;
  let levelIndex = cursor;

  let board: Board = parseLevel(LEVELS[0].map).board;
  let state: State = { blobs: [], filled: [] };
  let history: State[] = [];
  let hintsUsed = false;
  let anim: Anim | null = null;
  let queued: Dir | null = null;
  let lastDir: Dir = DOWN;
  let tiltAmount = 0;
  let settleWobble = new Map<number, number>();
  let particles: Particle[] = [];
  let sceneTime = 0;
  let clearedStars = 0;
  let newBest = false;
  let tipAlpha = 0;
  let hintDir: Dir | null = null;
  let hintTimer = 0;
  let toast = '';
  let toastTimer = 0;

  let search: { it: Generator<void, SolveResult>; key: number } | null = null;
  let analysis: SolveResult | null = null;
  let searchToken = 0;

  const totalStars = () => save.stars.reduce((a, b) => a + (b ?? 0), 0);
  const score = () => totalStars() * 100;

  const persist = () => store.save(save);

  // ---------- layout ----------
  let cell = 56;
  let ox = 0;
  let oy = 0;
  const layout = () => {
    cell = Math.floor(Math.min(62, 600 / board.w, 430 / board.h));
    ox = Math.round((W - cell * board.w) / 2);
    oy = Math.round(88 + (440 - cell * board.h) / 2);
  };
  const cellXY = (i: number) => {
    const x = i % board.w;
    return [x, (i - x) / board.w] as const;
  };

  // ---------- background (pre-rendered once) ----------
  const bg = document.createElement('canvas');
  bg.width = W;
  bg.height = H;
  {
    const b = bg.getContext('2d')!;
    const g = b.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2c1f4a');
    g.addColorStop(1, '#1a1430');
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const cols = [FILL[RED], FILL[YELLOW], FILL[BLUE], FILL[GREEN], FILL[PURPLE], FILL[ORANGE]];
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = 2 + rnd() * rnd() * 34;
      b.globalAlpha = 0.05 + rnd() * 0.08;
      b.fillStyle = cols[i % cols.length];
      b.beginPath();
      b.arc(x, y, r, 0, Math.PI * 2);
      b.fill();
    }
    b.globalAlpha = 1;
    for (let i = 0; i < 9; i++) {
      const x = 40 + rnd() * (W - 80);
      const len = 30 + rnd() * 70;
      b.fillStyle = cols[i % cols.length];
      b.globalAlpha = 0.18;
      roundRect(b, x - 5, -10, 10, len, 5);
      b.fill();
      b.beginPath();
      b.arc(x, len - 10, 8, 0, Math.PI * 2);
      b.fill();
    }
    b.globalAlpha = 1;
    const v = b.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 520);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.45)');
    b.fillStyle = v;
    b.fillRect(0, 0, W, H);
  }

  // ---------- level control ----------
  const startLevel = (i: number) => {
    levelIndex = i;
    const lv = parseLevel(LEVELS[i].map);
    board = lv.board;
    state = lv.state;
    history = [];
    hintsUsed = false;
    anim = null;
    queued = null;
    settleWobble = new Map();
    particles = [];
    hintDir = null;
    tipAlpha = LEVELS[i].tip ? 1 : 0;
    scene = 'playing';
    sceneTime = 0;
    layout();
    analyse();
  };

  const analyse = () => {
    analysis = null;
    const token = ++searchToken;
    search = { it: solveSteps(board, state, 120_000, 250), key: token };
  };

  const runSearch = (budgetMs: number) => {
    if (!search) return;
    const t0 = performance.now();
    while (performance.now() - t0 < budgetMs) {
      const r = search.it.next();
      if (r.done) {
        if (search.key === searchToken) analysis = r.value;
        search = null;
        if (analysis && !analysis.path && !analysis.truncated && scene === 'playing' && !anim) {
          scene = 'stuck';
          sceneTime = 0;
          sfx.sequence([330, 262, 196], 0.12, { type: 'triangle', volume: 0.18 });
        }
        return;
      }
    }
  };

  const doTilt = (dir: Dir) => {
    const r = tilt(board, state, dir);
    lastDir = dir;
    tiltAmount = 1;
    if (!r.changed) {
      sfx.tone({ freq: 110, duration: 0.06, type: 'sine', volume: 0.12 });
      return;
    }
    history.push(state);
    const before = state;
    state = r.state;
    hintDir = null;
    tipAlpha = Math.min(tipAlpha, 0.99);
    const maxSteps = Math.max(1, ...r.moves.map((m) => m.steps));
    anim = { dir, before, moves: r.moves, t: 0, maxSteps, landed: new Map(), fx: new Set() };
    sfx.noise({ duration: Math.min(0.35, maxSteps * STEP_TIME + 0.05), filterFreq: 900, filterTo: 300, volume: 0.05 });
    analyse();
  };

  const undo = () => {
    if (!history.length || anim) return;
    state = history.pop()!;
    if (scene === 'stuck') scene = 'playing';
    hintDir = null;
    sfx.tone({ freq: 440, slideTo: 300, duration: 0.1, type: 'triangle', volume: 0.15 });
    analyse();
  };

  const restart = () => {
    startLevel(levelIndex);
    sfx.tone({ freq: 300, slideTo: 500, duration: 0.12, type: 'triangle', volume: 0.15 });
  };

  const starsFor = (moves: number, par: number) => {
    const s = moves <= par ? 3 : moves <= par + Math.max(2, Math.ceil(par * 0.5)) ? 2 : 1;
    return hintsUsed ? Math.min(2, s) : s;
  };

  const onSolved = () => {
    const par = LEVELS[levelIndex].par;
    clearedStars = starsFor(history.length, par);
    const prevStars = save.stars[levelIndex] ?? 0;
    const prevBest = save.best[levelIndex] ?? Infinity;
    newBest = clearedStars > prevStars;
    save.stars[levelIndex] = Math.max(prevStars, clearedStars);
    save.best[levelIndex] = Math.min(prevBest, history.length);
    save.unlocked = Math.max(save.unlocked, Math.min(TOTAL, levelIndex + 2));
    if (levelIndex === TOTAL - 1) save.unlocked = TOTAL + 1;
    persist();
    scene = 'cleared';
    sceneTime = 0;
    sfx.sequence([523, 659, 784, 1047], 0.09, { type: 'triangle', volume: 0.2 });
    for (let i = 0; i < 60; i++) {
      const cols = [FILL[RED], FILL[YELLOW], FILL[BLUE], FILL[GREEN], FILL[PURPLE], FILL[ORANGE]];
      burst(W / 2 + (Math.random() - 0.5) * 300, 230, cols[i % 6], 1, 260);
    }
  };

  const burst = (x: number, y: number, color: string, n: number, speed: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const max = 0.5 + Math.random() * 0.5;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: max, max, color, r: 2 + Math.random() * 4 });
    }
  };

  const center = (i: number) => {
    const [x, y] = cellXY(i);
    return [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell] as const;
  };

  const advanceAnim = (dt: number) => {
    if (!anim) return;
    anim.t += dt;
    const progress = anim.t / STEP_TIME;
    for (const m of anim.moves) {
      if (m.steps === 0 || anim.fx.has(m.id) || progress < m.steps) continue;
      anim.fx.add(m.id);
      anim.landed.set(m.id, anim.t);
      const [cx, cy] = center(m.to);
      if (m.fate === 'fused') {
        burst(cx, cy, FILL[m.newColor!], 18, 160);
        if (m.newColor === MUD) sfx.tone({ freq: 120, slideTo: 70, duration: 0.3, type: 'sawtooth', volume: 0.14 });
        else sfx.sequence([NOTE[m.color], NOTE[m.newColor!] * 1.5], 0.07, { type: 'sine', volume: 0.22 });
        settleWobble.set(m.into!, time);
      } else if (m.fate === 'fell') {
        burst(cx, cy, '#2a2236', 10, 90);
        sfx.tone({ freq: 300, slideTo: 80, duration: 0.25, type: 'triangle', volume: 0.2 });
      } else {
        settleWobble.set(m.id, time);
        sfx.tone({ freq: (NOTE[m.color] ?? 300) / 2, duration: 0.05, type: 'sine', volume: 0.1 });
        if (board.target[m.to] === m.color) sfx.tone({ freq: NOTE[m.color] * 2, duration: 0.18, type: 'sine', volume: 0.12, delay: 0.03 });
      }
    }
    if (progress >= anim.maxSteps) {
      anim = null;
      if (isSolved(board, state)) onSolved();
      else if (analysis && !analysis.path && !analysis.truncated) {
        scene = 'stuck';
        sceneTime = 0;
        sfx.sequence([330, 262, 196], 0.12, { type: 'triangle', volume: 0.18 });
      }
    }
  };

  // ---------- pointer (swipe / tap) ----------
  let pointerStart: { x: number; y: number } | null = null;
  const toCanvas = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const onPointerDown = (e: PointerEvent) => {
    canvas.focus();
    pointerStart = toCanvas(e);
  };
  const onPointerUp = (e: PointerEvent) => {
    if (!pointerStart) return;
    const p = toCanvas(e);
    const dx = p.x - pointerStart.x;
    const dy = p.y - pointerStart.y;
    pointerStart = null;
    if (Math.hypot(dx, dy) > 30 && scene === 'playing') {
      requestTilt(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? RIGHT : LEFT) : dy > 0 ? DOWN : UP);
      return;
    }
    tap(p.x, p.y);
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  const buttons = () => [
    { label: 'Undo', key: 'U', x: 196, act: undo },
    { label: 'Restart', key: 'R', x: 316, act: restart },
    { label: 'Hint', key: 'H', x: 436, act: () => hint() },
    { label: 'Levels', key: 'Esc', x: 556, act: () => toSelect() },
  ];

  const tap = (x: number, y: number) => {
    if (scene === 'title') {
      if (y > 515 && y < 565 && Math.abs(x - W / 2) < 160) confirm();
      return;
    }
    if (scene === 'select') {
      const i = selectHit(x, y);
      if (i !== null && i < save.unlocked) {
        cursor = i;
        startLevel(i);
      }
      return;
    }
    if (scene === 'cleared' || scene === 'won') return confirm();
    if (y > 548 && y < 584) for (const b of buttons()) if (x > b.x && x < b.x + 108) b.act();
  };

  const requestTilt = (d: Dir) => {
    if (anim) queued = d;
    else doTilt(d);
  };

  const hint = () => {
    if (scene !== 'playing' || anim) return;
    if (!analysis?.path?.length) {
      toast = search ? 'Thinking…' : 'No hint available';
      toastTimer = 1.2;
      return;
    }
    hintsUsed = true;
    hintDir = analysis.path[0];
    hintTimer = 0;
    sfx.tone({ freq: 880, duration: 0.12, type: 'sine', volume: 0.15 });
  };

  const toSelect = () => {
    scene = 'select';
    sceneTime = 0;
    cursor = Math.min(levelIndex, save.unlocked - 1, TOTAL - 1);
    anim = null;
    search = null;
  };

  const confirm = () => {
    if (scene === 'title') {
      sfx.sequence([392, 523, 659], 0.08, { type: 'triangle', volume: 0.2 });
      scene = 'select';
      sceneTime = 0;
      cursor = Math.min(save.unlocked, TOTAL) - 1;
    } else if (scene === 'select') {
      if (cursor < save.unlocked) startLevel(cursor);
    } else if (scene === 'cleared') {
      if (sceneTime < 0.35) return;
      if (levelIndex === TOTAL - 1) {
        scene = 'won';
        sceneTime = 0;
        sfx.sequence([523, 659, 784, 1047, 784, 1047, 1319], 0.11, { type: 'triangle', volume: 0.22 });
      } else startLevel(levelIndex + 1);
    } else if (scene === 'won') {
      if (sceneTime < 0.5) return;
      toSelect();
    }
  };

  // ---------- update ----------
  const anyKey = (codes: readonly string[]) => codes.some((c) => keys.wasPressed(c));

  const loop: Loop = createLoop({
    update(dt) {
      time += dt;
      sceneTime += dt;
      tiltAmount = Math.max(0, tiltAmount - dt * 4);
      if (toastTimer > 0) toastTimer -= dt;
      if (hintDir !== null) hintTimer += dt;
      if (keys.wasPressed('KeyM')) {
        const m = sfx.toggleMuted();
        toast = m ? 'Sound off' : 'Sound on';
        toastTimer = 1.2;
      }

      if (scene === 'title') {
        if (anyKey(CONFIRM)) confirm();
      } else if (scene === 'select') {
        const cols = 6;
        if (anyKey(TILT_KEYS[RIGHT])) cursor = Math.min(TOTAL - 1, cursor + 1);
        if (anyKey(TILT_KEYS[LEFT])) cursor = Math.max(0, cursor - 1);
        if (anyKey(TILT_KEYS[DOWN])) cursor = Math.min(TOTAL - 1, cursor + cols);
        if (anyKey(TILT_KEYS[UP])) cursor = Math.max(0, cursor - cols);
        if (anyKey(CONFIRM)) {
          if (cursor < save.unlocked) confirm();
          else sfx.tone({ freq: 120, duration: 0.1, type: 'square', volume: 0.1 });
        }
        if (keys.wasPressed('Escape')) {
          scene = 'title';
          sceneTime = 0;
        }
      } else if (scene === 'playing' || scene === 'stuck') {
        if (scene === 'playing') {
          for (const d of [UP, RIGHT, DOWN, LEFT] as Dir[]) if (anyKey(TILT_KEYS[d])) requestTilt(d);
          if (keys.wasPressed('KeyH')) hint();
        }
        if (anyKey(['KeyU', 'KeyZ', 'Backspace'])) undo();
        if (keys.wasPressed('KeyR')) restart();
        if (keys.wasPressed('Escape')) toSelect();
        if (anim) {
          advanceAnim(dt);
          if (!anim && queued !== null && scene === 'playing') {
            const q = queued;
            queued = null;
            doTilt(q);
          }
        } else queued = null;
        if (history.length > 0 && tipAlpha < 1) tipAlpha = Math.max(0, tipAlpha - dt * 1.5);
        runSearch(4);
      } else if (scene === 'cleared') {
        if (anyKey(CONFIRM)) confirm();
        if (keys.wasPressed('KeyR')) restart();
        if (keys.wasPressed('Escape')) toSelect();
      } else if (scene === 'won') {
        if (anyKey(CONFIRM) || keys.wasPressed('Escape')) confirm();
        if (Math.random() < 0.3) {
          const cols = [FILL[RED], FILL[YELLOW], FILL[BLUE], FILL[GREEN], FILL[PURPLE], FILL[ORANGE]];
          burst(Math.random() * W, -10, cols[Math.floor(Math.random() * 6)], 1, 60);
        }
      }

      for (const p of particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.vx *= 0.99;
      }
      if (particles.length) particles = particles.filter((p) => p.life > 0);
      keys.endFrame();
    },
    render() {
      ctx.drawImage(bg, 0, 0);
      if (scene === 'title') drawTitle();
      else if (scene === 'select') drawSelect();
      else if (scene === 'won') drawWon();
      else drawPlay();
      drawParticles();
      if (toastTimer > 0) {
        ctx.globalAlpha = Math.min(1, toastTimer * 3);
        pill(W / 2, 64, toast, '#2b2140', '#fff');
        ctx.globalAlpha = 1;
      }
    },
  });

  // ---------- drawing ----------
  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function text(s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 'bold') {
    ctx.font = weight + ' ' + size + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }

  function pill(x: number, y: number, s: string, bgc: string, fg: string) {
    ctx.font = 'bold 15px "Trebuchet MS", system-ui, sans-serif';
    const w = ctx.measureText(s).width + 28;
    ctx.fillStyle = bgc;
    roundRect(ctx, x - w / 2, y - 15, w, 30, 15);
    ctx.fill();
    text(s, x, y + 1, 15, fg);
  }

  function star(x: number, y: number, r: number, on: boolean, off = 'rgba(255,255,255,0.14)') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = on ? '#ffd54a' : off;
    ctx.fill();
    if (on) {
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = Math.max(1, r / 8);
      ctx.stroke();
    }
  }

  function drawBlob(x: number, y: number, size: number, color: number, o: { sx?: number; sy?: number; look?: Dir | null; alpha?: number; seed?: number } = {}) {
    const sx = o.sx ?? 1;
    const sy = o.sy ?? 1;
    const s = size * 0.84;
    ctx.save();
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.translate(x, y + s * 0.5);
    ctx.scale(sx, sy);
    ctx.translate(0, -s * 0.5);
    ctx.fillStyle = 'rgba(20,10,30,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.47, s * 0.46, s * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    const r = color === STONE ? s * 0.22 : s * 0.36;
    ctx.fillStyle = EDGE[color];
    roundRect(ctx, -s / 2, -s / 2, s, s, r);
    ctx.fill();
    ctx.fillStyle = FILL[color];
    roundRect(ctx, -s / 2 + 2, -s / 2 + 1, s - 4, s - 6, r * 0.92);
    ctx.fill();
    if (color === STONE) {
      ctx.strokeStyle = 'rgba(70,72,85,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.22, -s * 0.3);
      ctx.lineTo(-s * 0.05, -s * 0.08);
      ctx.lineTo(-s * 0.14, s * 0.12);
      ctx.moveTo(s * 0.1, s * 0.05);
      ctx.lineTo(s * 0.28, s * 0.2);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.18, -s * 0.24, s * 0.16, s * 0.08, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-s * 0.32, -s * 0.06, s * 0.04, 0, Math.PI * 2);
    ctx.fill();
    // face
    const lx = o.look != null ? DX[o.look] * s * 0.07 : 0;
    const ly = o.look != null ? DY[o.look] * s * 0.05 : 0;
    const blink = ((time + (o.seed ?? 0) * 1.7) % 4.3) < 0.12;
    const ey = -s * 0.02;
    for (const ex of [-s * 0.14, s * 0.14]) {
      if (blink) {
        ctx.strokeStyle = '#1d1426';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - s * 0.06, ey);
        ctx.lineTo(ex + s * 0.06, ey);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(ex, ey, s * 0.085, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d1426';
      ctx.beginPath();
      ctx.arc(ex + lx, ey + ly + s * 0.01, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#1d1426';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (color === MUD) {
      ctx.moveTo(-s * 0.09, s * 0.2);
      ctx.quadraticCurveTo(0, s * 0.13, s * 0.09, s * 0.2);
    } else {
      ctx.arc(0, s * 0.13, s * 0.08, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();
    if (color !== MUD) {
      ctx.fillStyle = 'rgba(255,120,150,0.35)';
      ctx.beginPath();
      ctx.arc(-s * 0.27, s * 0.1, s * 0.05, 0, Math.PI * 2);
      ctx.arc(s * 0.27, s * 0.1, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTitle() {
    const t = time;
    // logo letters as jelly tiles
    const word1 = 'TINT';
    const word2 = 'TILT';
    const cols1 = [RED, ORANGE, YELLOW, GREEN];
    const cols2 = [BLUE, PURPLE, RED, ORANGE];
    const tile = 74;
    const drawWord = (w: string, cols: number[], cx: number, cy: number, phase: number) => {
      for (let i = 0; i < w.length; i++) {
        const x = cx + (i - (w.length - 1) / 2) * (tile + 8);
        const bob = Math.sin(t * 2.2 + i * 0.7 + phase) * 5;
        const squash = 1 + Math.sin(t * 2.2 + i * 0.7 + phase + 1.2) * 0.04;
        ctx.save();
        ctx.translate(x, cy + bob);
        ctx.rotate(Math.sin(t * 1.3 + i + phase) * 0.05);
        ctx.scale(2 - squash, squash);
        ctx.fillStyle = EDGE[cols[i]];
        roundRect(ctx, -tile / 2, -tile / 2 + 4, tile, tile, 22);
        ctx.fill();
        ctx.fillStyle = FILL[cols[i]];
        roundRect(ctx, -tile / 2, -tile / 2, tile, tile - 4, 22);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.ellipse(-16, -22, 16, 7, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '900 52px "Trebuchet MS", "Arial Black", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillText(w[i], 0, 5);
        ctx.fillStyle = '#fff';
        ctx.fillText(w[i], 0, 1);
        ctx.restore();
      }
    };
    ctx.save();
    ctx.translate(W / 2, 0);
    ctx.rotate(Math.sin(t * 0.8) * 0.015);
    ctx.translate(-W / 2, 0);
    drawWord(word1, cols1, W / 2 - 4, 120, 0);
    text('&', W / 2, 192, 40, '#ffe9a8');
    drawWord(word2, cols2, W / 2 + 4, 262, 1.5);
    ctx.restore();
    text('a colour-mixing tilt puzzle', W / 2, 330, 20, '#d9cdfa', 'center', 'italic bold');

    // demo tray: red and blue slide together and fuse into purple, forever
    const cycle = 3.2;
    const k = (t % cycle) / cycle;
    const tx = W / 2;
    const ty = 432;
    const tw = 360;
    const th = 76;
    const tiltA = k < 0.5 ? Math.sin(Math.min(1, k * 4) * Math.PI) * 0.06 : 0;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(tiltA);
    ctx.fillStyle = '#4a3a6e';
    roundRect(ctx, -tw / 2 - 10, -th / 2 - 10, tw + 20, th + 20, 18);
    ctx.fill();
    ctx.fillStyle = '#efe4cf';
    roundRect(ctx, -tw / 2, -th / 2, tw, th, 12);
    ctx.fill();
    const sz = 64;
    const slide = Math.min(1, Math.max(0, (k - 0.08) / 0.22));
    const e = slide * slide;
    const rx = -tw / 2 + 40 + e * (tw / 2 - 40 - sz / 2 - 2);
    const bx = tw / 2 - 40 - e * (tw / 2 - 40 - sz / 2 - 2);
    if (k < 0.3) {
      drawBlob(rx, 0, sz, RED, { look: RIGHT, seed: 1 });
      drawBlob(bx, 0, sz, BLUE, { look: LEFT, seed: 2 });
    } else {
      const pop = Math.max(0, 1 - (k - 0.3) * 6);
      drawBlob(0, 0, sz * (1 + pop * 0.25), PURPLE, { sx: 1 + pop * 0.2, sy: 1 - pop * 0.15, seed: 3, alpha: k > 0.9 ? (1 - k) * 10 : 1 });
      ctx.fillStyle = FILL[PURPLE];
      for (let i = 0; i < 8 && pop > 0; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.globalAlpha = pop;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (40 + (1 - pop) * 50), Math.sin(a) * (20 + (1 - pop) * 30), 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    text('red  +  blue  =  purple', W / 2, 498, 16, '#b8a9e6');

    ctx.globalAlpha = 0.75 + Math.sin(t * 4) * 0.25;
    pill(W / 2, 540, 'Press SPACE or ENTER to play', '#ffcf3a', '#3a2410');
    ctx.globalAlpha = 1;
    const st = totalStars();
    if (st > 0) text('★ ' + st + ' / ' + TOTAL * 3, W - 20, 24, 18, '#ffd54a', 'right');
    text('Arrows / WASD tilt · U undo · R restart · H hint · M sound', W / 2, 580, 13, 'rgba(230,220,255,0.6)', 'center', 'normal');
  }

  function selectHit(x: number, y: number): number | null {
    for (let i = 0; i < TOTAL; i++) {
      const [bx, by] = selectPos(i);
      if (x > bx && x < bx + 104 && y > by && y < by + 74) return i;
    }
    return null;
  }
  function selectPos(i: number) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    return [W / 2 - 3 * 116 + 6 + col * 116, 110 + row * 88] as const;
  }

  function drawSelect() {
    text('Choose a canvas', W / 2, 50, 34, '#fff');
    text('★ ' + totalStars() + ' / ' + TOTAL * 3, W / 2, 84, 17, '#ffd54a');
    const chapterCol = (i: number) => (i < 4 ? RED : i < 14 ? PURPLE : i < 19 ? BLUE : i < 24 ? GREEN : ORANGE);
    for (let i = 0; i < TOTAL; i++) {
      const [x, y] = selectPos(i);
      const open = i < save.unlocked;
      const sel = i === cursor;
      const c = chapterCol(i);
      const lift = sel ? -4 + Math.sin(time * 5) * 1.5 : 0;
      ctx.fillStyle = open ? EDGE[c] : '#2c2440';
      roundRect(ctx, x, y + 4 + lift, 104, 74, 16);
      ctx.fill();
      ctx.fillStyle = open ? FILL[c] : '#3a3152';
      roundRect(ctx, x, y + lift, 104, 70, 16);
      ctx.fill();
      if (sel) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        roundRect(ctx, x - 3, y - 3 + lift, 110, 80, 18);
        ctx.stroke();
      }
      if (open) {
        text(String(i + 1), x + 52, y + 27 + lift, 26, '#fff');
        const s = save.stars[i] ?? 0;
        for (let k = 0; k < 3; k++) star(x + 34 + k * 18, y + 54 + lift, 7, k < s);
      } else {
        ctx.fillStyle = '#5d5478';
        roundRect(ctx, x + 42, y + 30, 20, 16, 4);
        ctx.fill();
        ctx.strokeStyle = '#5d5478';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x + 52, y + 30, 7, Math.PI, 0);
        ctx.stroke();
      }
    }
    const lv = LEVELS[cursor];
    text(cursor < save.unlocked ? (cursor + 1) + ' · ' + lv.name + '   (par ' + lv.par + ')' : 'Locked: clear level ' + cursor + ' first', W / 2, 562, 18, '#e8defc');
    text('Arrows choose · Enter play · Esc title', W / 2, 586, 13, 'rgba(230,220,255,0.55)', 'center', 'normal');
  }

  function drawBoard() {
    const bw = cell * board.w;
    const bh = cell * board.h;
    // tray frame
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, ox - 8, oy - 2, bw + 16, bh + 18, 20);
    ctx.fill();
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      if (t === Tile.Void) continue;
      const [cx, cy] = cellXY(i);
      const x = ox + cx * cell;
      const y = oy + cy * cell;
      if (t === Tile.Wall) continue;
      ctx.fillStyle = (cx + cy) % 2 ? '#efe4cf' : '#e8dcc3';
      ctx.fillRect(x, y, cell, cell);
      if (t === Tile.Pit) {
        const filled = state.filled.includes(i) && !(anim && !anim.before.filled.includes(i) && !anim.fx.has(fellInto(i)));
        if (filled) {
          ctx.fillStyle = '#d4c4a3';
          ctx.beginPath();
          ctx.ellipse(x + cell / 2, y + cell / 2, cell * 0.38, cell * 0.3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#b9a77f';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const g = ctx.createRadialGradient(x + cell / 2, y + cell / 2 - 4, 2, x + cell / 2, y + cell / 2, cell * 0.42);
          g.addColorStop(0, '#07040c');
          g.addColorStop(1, '#3b2f4f');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(x + cell / 2, y + cell / 2, cell * 0.4, cell * 0.33, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (t === Tile.Gate) {
        const c = board.gate[i];
        ctx.fillStyle = FILL[c];
        ctx.globalAlpha = 0.28;
        ctx.fillRect(x, y, cell, cell);
        ctx.globalAlpha = 1;
        ctx.fillStyle = EDGE[c];
        for (let k = 0; k < 4; k++) {
          ctx.fillRect(x + cell * (0.14 + k * 0.22), y + 4, cell * 0.08, cell - 8);
        }
        ctx.fillStyle = FILL[c];
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + cell / 2, y + cell * 0.32);
        ctx.lineTo(x + cell * 0.68, y + cell / 2);
        ctx.lineTo(x + cell / 2, y + cell * 0.68);
        ctx.lineTo(x + cell * 0.32, y + cell / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const tg = board.target[i];
      if (tg >= 0) {
        const pulse = 1 + Math.sin(time * 3 + i) * 0.05;
        ctx.strokeStyle = FILL[tg];
        ctx.lineWidth = Math.max(3, cell * 0.08);
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.34 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = FILL[tg];
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // walls drawn after floor so they overlap neighbours slightly
    for (let i = 0; i < board.tiles.length; i++) {
      if (board.tiles[i] !== Tile.Wall) continue;
      const [cx, cy] = cellXY(i);
      const x = ox + cx * cell;
      const y = oy + cy * cell;
      ctx.fillStyle = '#3b2d5c';
      roundRect(ctx, x + 1, y + 3, cell - 2, cell - 2, cell * 0.2);
      ctx.fill();
      ctx.fillStyle = '#5e4a8c';
      roundRect(ctx, x + 1, y, cell - 2, cell - 5, cell * 0.2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(ctx, x + 5, y + 4, cell - 10, cell * 0.22, cell * 0.1);
      ctx.fill();
    }
  }

  function fellInto(i: number): number {
    if (!anim) return -1;
    const m = anim.moves.find((mv) => mv.fate === 'fell' && mv.to === i);
    return m ? m.id : -1;
  }

  function drawBlobs() {
    const look = anim ? anim.dir : null;
    if (anim) {
      const progress = anim.t / STEP_TIME;
      const colorNow = new Map<number, number>();
      for (const b of anim.before.blobs) colorNow.set(b.id, b.color);
      for (const m of anim.moves) if (m.fate === 'fused' && anim.fx.has(m.id)) colorNow.set(m.into!, m.newColor!);
      const list = [...anim.moves].sort((a, b) => a.from - b.from);
      for (const m of list) {
        const [fx, fy] = center(m.from);
        const d = Math.min(m.steps, progress);
        const x = fx + DX[anim.dir] * d * cell;
        const y = fy + DY[anim.dir] * d * cell;
        const moving = d < m.steps;
        if (m.fate !== 'rest' && !moving) continue;
        let alpha = 1;
        let scale = 1;
        if (m.fate === 'fell' && m.steps - d < 1) scale = Math.max(0.2, m.steps - d);
        if (m.fate === 'fused' && m.steps - d < 0.6) alpha = (m.steps - d) / 0.6;
        const stretch = moving ? 0.12 : 0;
        const horiz = anim.dir === LEFT || anim.dir === RIGHT;
        const wob = wobble(m.id);
        drawBlob(x, y + (cell * 0.84 * (1 - scale)) / 2, cell * scale, colorNow.get(m.id) ?? m.color, {
          sx: (horiz ? 1 + stretch : 1 - stretch) * (1 + wob),
          sy: (horiz ? 1 - stretch : 1 + stretch) * (1 - wob),
          look,
          alpha,
          seed: m.id,
        });
      }
      return;
    }
    for (const b of state.blobs) {
      const [x, y] = center(b.at);
      const wob = wobble(b.id);
      drawBlob(x, y, cell, b.color, { sx: 1 + wob, sy: 1 - wob, look: lastDir, seed: b.id });
      if (board.target[b.at] === b.color) {
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + Math.sin(time * 4) * 0.25) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.47, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function wobble(id: number): number {
    const t0 = settleWobble.get(id);
    if (t0 === undefined) return 0;
    const dt = time - t0;
    if (dt > 0.5) return 0;
    return Math.sin(dt * 28) * 0.16 * Math.exp(-dt * 7);
  }

  function drawPlay() {
    const lv = LEVELS[levelIndex];
    // header
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(ctx, 16, 12, W - 32, 52, 16);
    ctx.fill();
    text(levelIndex + 1 + '', 46, 38, 26, '#ffd54a');
    text(lv.name, 72, 38, 22, '#fff', 'left');
    text('Moves ' + history.length, W - 220, 38, 18, '#fff', 'right', 'bold');
    text('Par ' + lv.par, W - 150, 38, 18, '#c9bdf0', 'right', 'bold');
    const preview = starsFor(Math.max(history.length, 0), lv.par);
    for (let k = 0; k < 3; k++) star(W - 118 + k * 30, 38, 11, k < preview);

    // tray with a small tilt toward the last direction
    const amt = Math.sin(Math.min(1, tiltAmount) * Math.PI) * (anim ? 1 : 0.6);
    const tx = DX[lastDir] * 6 * amt;
    const ty = DY[lastDir] * 6 * amt;
    ctx.save();
    ctx.translate(W / 2 + tx, oy + (cell * board.h) / 2 + ty);
    ctx.rotate(DX[lastDir] * 0.015 * amt);
    ctx.translate(-W / 2, -(oy + (cell * board.h) / 2));
    drawBoard();
    drawBlobs();
    ctx.restore();

    if (hintDir !== null && scene === 'playing') {
      const a = 0.6 + Math.sin(hintTimer * 8) * 0.4;
      ctx.globalAlpha = a;
      const cx = W / 2 + DX[hintDir] * (cell * board.w * 0.5 + 34);
      const cy = oy + (cell * board.h) / 2 + DY[hintDir] * (cell * board.h * 0.5 + 26);
      arrow(cx, cy, hintDir, '#ffd54a');
      ctx.globalAlpha = 1;
    }

    // tip
    if (lv.tip && tipAlpha > 0 && scene === 'playing') {
      ctx.globalAlpha = tipAlpha;
      ctx.fillStyle = 'rgba(255,248,225,0.95)';
      ctx.font = 'bold 15px "Trebuchet MS", system-ui, sans-serif';
      const w = Math.min(W - 60, ctx.measureText(lv.tip).width + 36);
      roundRect(ctx, W / 2 - w / 2, 74, w, 30, 12);
      ctx.fill();
      text(lv.tip, W / 2, 90, 15, '#3a2a55');
      ctx.globalAlpha = 1;
    }

    // footer buttons
    for (const b of buttons()) {
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      roundRect(ctx, b.x, 550, 108, 32, 12);
      ctx.fill();
      text(b.label, b.x + 40, 567, 14, '#efe7ff', 'center', 'bold');
      text(b.key, b.x + 86, 567, 12, '#ffd54a', 'center', 'bold');
    }
    drawLegend();

    if (scene === 'stuck') {
      ctx.fillStyle = 'rgba(20,10,35,' + Math.min(0.35, sceneTime * 2) + ')';
      ctx.fillRect(0, 0, W, H);
      const yy = 62 + (1 - easeOut(Math.min(1, sceneTime * 4))) * -40;
      card(W / 2, yy, 520, 96);
      text('Smudged!', W / 2 - 150, yy - 14, 30, FILL[RED]);
      text('No tilt can finish this canvas now.', W / 2 + 60, yy - 14, 15, '#4b3a68', 'center', 'bold');
      text('U  undo        R  restart        Esc  levels', W / 2, yy + 24, 15, '#6c5a8e', 'center', 'bold');
    }
    if (scene === 'cleared') {
      const k = Math.min(1, sceneTime * 3);
      ctx.fillStyle = 'rgba(20,10,35,' + 0.5 * k + ')';
      ctx.fillRect(0, 0, W, H);
      const yy = 290 + (1 - easeOut(k)) * 60;
      card(W / 2, yy, 440, 230);
      text(levelIndex === TOTAL - 1 ? 'Masterpiece!' : 'Canvas complete!', W / 2, yy - 82, 32, '#5b2fa8');
      for (let i = 0; i < 3; i++) {
        const appear = Math.min(1, Math.max(0, (sceneTime - 0.25 - i * 0.18) * 5));
        const r = 26 * (appear > 0 ? 1 + (1 - appear) * 0.6 : 1);
        star(W / 2 + (i - 1) * 70, yy - 22, r, appear > 0 && i < clearedStars, 'rgba(90,60,140,0.16)');
      }
      text(history.length + ' moves · par ' + lv.par + (hintsUsed ? '  ·  hint used' : '') + (newBest ? '  ·  new best!' : ''), W / 2, yy + 30, 17, '#4b3a68');
      text((levelIndex === TOTAL - 1 ? 'Enter  finale' : 'Enter  next') + '      R  replay      Esc  levels', W / 2, yy + 74, 15, '#6c5a8e');
    }
  }

  function drawWon() {
    text('Gallery complete!', W / 2, 150, 46, '#ffd54a');
    text('All ' + TOTAL + ' canvases are dry and framed.', W / 2, 205, 20, '#efe7ff');
    const cols = [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE];
    for (let i = 0; i < 6; i++) {
      const x = W / 2 + (i - 2.5) * 86;
      const bob = Math.sin(time * 4 + i * 0.8) * 10;
      drawBlob(x, 300 + bob, 70, cols[i], { seed: i, sy: 1 + Math.sin(time * 8 + i) * 0.05 });
    }
    text('★ ' + totalStars() + ' / ' + TOTAL * 3 + ' stars', W / 2, 400, 28, '#ffd54a');
    text(totalStars() < TOTAL * 3 ? 'Beat par everywhere to collect every star.' : 'Every star collected. Flawless.', W / 2, 440, 17, '#c9bdf0');
    pill(W / 2, 510, 'Press ENTER for the level list', '#ffcf3a', '#3a2410');
  }

  function drawLegend() {
    const items: Array<[number, number, number]> = [[RED, YELLOW, ORANGE], [YELLOW, BLUE, GREEN], [RED, BLUE, PURPLE]];
    const x0 = 24;
    const y0 = 520;
    ctx.globalAlpha = 0.85;
    items.forEach(([a, b, c], i) => {
      const x = x0;
      const y = y0 - i * 22;
      dot(x, y, a);
      text('+', x + 14, y, 12, '#cbbfef');
      dot(x + 28, y, b);
      text('=', x + 42, y, 12, '#cbbfef');
      dot(x + 56, y, c);
    });
    ctx.globalAlpha = 1;
  }

  function dot(x: number, y: number, c: number) {
    ctx.fillStyle = FILL[c];
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function arrow(x: number, y: number, d: Dir, color: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((d * Math.PI) / 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(16, 4);
    ctx.lineTo(6, 4);
    ctx.lineTo(6, 18);
    ctx.lineTo(-6, 18);
    ctx.lineTo(-6, 4);
    ctx.lineTo(-16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function card(cx: number, cy: number, w: number, h: number) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, cx - w / 2, cy - h / 2 + 8, w, h, 24);
    ctx.fill();
    ctx.fillStyle = '#fff8e6';
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 24);
    ctx.fill();
  }

  loop.start();

  const clearHooks = exposeTestHooks(SLUG, () => ({
    state: scene,
    score: score(),
    level: levelIndex + 1,
    moves: history.length,
    par: LEVELS[levelIndex].par,
    animating: anim !== null,
    unlocked: save.unlocked,
    stars: totalStars(),
    cursor: cursor + 1,
  }));

  cleanup = () => {
    loop.stop();
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}

function easeOut(k: number) {
  return 1 - (1 - k) * (1 - k);
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}
