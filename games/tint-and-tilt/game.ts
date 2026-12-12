import { Keyboard } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import {
  BLUE, DOWN, DX, DY, GREEN, LEFT, MUD, ORANGE, PURPLE, RED, RIGHT, Tile, UP, YELLOW,
  isSolved, parseLevel, solveSteps, tilt,
  type Board, type Dir, type Move, type SolveResult, type State,
} from './logic';
import { LEVELS } from './levels';
import {
  type Box, button, clamp01, easeOutBack, easeOutElastic, easeInOutSine, hudText, inked, letters, lightOf,
  playButton, panel, rng, shadowOf, spring, sunburst, wobblyRect,
} from './flash-art';
import {
  CREAM, FILL, INK, WALL, WOOD, type Mood, coin, drawBlob, drawMarks, keyCap, splat, star, targetRing, woodSign,
} from './art';

const SLUG = 'tint-and-tilt';
const W = 800;
const H = 600;
const STEP_TIME = 0.055;
const TOTAL = LEVELS.length;
const FLOOR_Y = 540;
const IRIS_TIME = 0.32;

type Scene = 'title' | 'select' | 'playing' | 'stuck' | 'cleared' | 'won';

interface Save {
  unlocked: number;
  stars: number[];
  best: number[];
}

const NOTE: Record<number, number> = { [RED]: 523, [YELLOW]: 659, [BLUE]: 392, [ORANGE]: 587, [GREEN]: 698, [PURPLE]: 440, [MUD]: 147, 0: 196 };
const CONFETTI = ['#ffcf2e', '#ff6b3d', '#ff5fa2', '#4fc3ff', '#7bd23a', '#8a5cff'];

const TILT_KEYS: readonly (readonly string[])[] = [
  ['ArrowUp', 'KeyW'],
  ['ArrowRight', 'KeyD'],
  ['ArrowDown', 'KeyS'],
  ['ArrowLeft', 'KeyA'],
];
const CONFIRM = ['Space', 'Enter', 'NumpadEnter'];

type ParticleKind = 'drop' | 'star' | 'conf' | 'ring';
interface Particle { kind: ParticleKind; x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; r: number; rot: number; spin: number }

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

interface Ui { id: string; hit: (x: number, y: number) => boolean; act: () => void }

const inBox = (b: Box) => (x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const inCircle = (cx: number, cy: number, r: number) => (x: number, y: number) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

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
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  let howTo = false;
  let shake = 0;
  let irisT = IRIS_TIME;
  let irisKey = 'title';
  let starsStamped = 0;
  const mouse = { x: -999, y: -999, moved: -99 };
  const hover = new Map<string, { x: number; v: number }>();
  let hoverId: string | null = null;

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

  // ---------- studio wall (pre-rendered once) ----------
  const bg = document.createElement('canvas');
  bg.width = W;
  bg.height = H;
  {
    const b = bg.getContext('2d')!;
    b.fillStyle = WALL;
    b.fillRect(0, 0, W, H);
    b.fillStyle = lightOf(WALL, 0.22);
    for (let x = 0; x < W; x += 64) b.fillRect(x, 0, 32, FLOOR_Y);
    b.fillStyle = shadowOf(WALL, 0.08);
    for (let x = 0; x < W; x += 64) b.fillRect(x + 30, 0, 4, FLOOR_Y);
    splat(b, 18, 150, 40, FILL[YELLOW], 3);
    splat(b, 778, 474, 30, FILL[RED], 8);
    drawFloor(b);
  }

  function drawFloor(b: CanvasRenderingContext2D) {
    b.fillStyle = CREAM;
    b.fillRect(0, FLOOR_Y - 14, W, 14);
    b.fillStyle = shadowOf(CREAM, 0.2);
    b.fillRect(0, FLOOR_Y - 5, W, 5);
    b.fillStyle = WOOD;
    b.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    const rnd = rng(17);
    for (let row = 0; row < 3; row++) {
      const y = FLOOR_Y + row * 22;
      b.fillStyle = lightOf(WOOD, 0.3);
      b.fillRect(0, y + 2, W, 3);
      b.strokeStyle = shadowOf(WOOD, 0.5);
      b.lineWidth = 2.5;
      b.beginPath();
      b.moveTo(0, y + 22);
      b.lineTo(W, y + 22);
      let x = rnd() * 140;
      while (x < W) {
        b.moveTo(x, y);
        b.lineTo(x, y + 22);
        x += 140 + rnd() * 120;
      }
      b.stroke();
    }
    b.strokeStyle = INK;
    b.lineWidth = 4;
    b.beginPath();
    b.moveTo(0, FLOOR_Y - 14);
    b.lineTo(W, FLOOR_Y - 14);
    b.moveTo(0, FLOOR_Y);
    b.lineTo(W, FLOOR_Y);
    b.stroke();
  }

  // ---------- tray (pre-rendered once per level) ----------
  const tray = document.createElement('canvas');
  tray.width = W;
  tray.height = H;
  const buildTray = () => {
    const c = tray.getContext('2d')!;
    c.clearRect(0, 0, W, H);
    const d = Math.round(cell * 0.16);
    const tileAt = (x: number, y: number) => (x < 0 || y < 0 || x >= board.w || y >= board.h ? Tile.Void : board.tiles[y * board.w + x]);
    const isWall = (x: number, y: number) => tileAt(x, y) === Tile.Wall;
    const all = new Path2D();
    for (let i = 0; i < board.tiles.length; i++) {
      if (board.tiles[i] === Tile.Void) continue;
      const [cx, cy] = cellXY(i);
      all.rect(ox + cx * cell, oy + cy * cell, cell, cell);
      if (board.tiles[i] === Tile.Wall) all.rect(ox + cx * cell, oy + cy * cell - d, cell, cell);
    }
    c.save();
    c.fillStyle = 'rgba(30,16,48,0.25)';
    c.translate(10, 12);
    c.fill(all);
    c.restore();
    c.lineJoin = 'round';
    c.lineWidth = 12;
    c.strokeStyle = INK;
    c.stroke(all);
    c.fillStyle = INK;
    c.fill(all);

    const floorA = CREAM;
    const floorB = '#f7e4b4';
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      if (t === Tile.Void || t === Tile.Wall) continue;
      const [cx, cy] = cellXY(i);
      const x = ox + cx * cell;
      const y = oy + cy * cell;
      c.fillStyle = (cx + cy) % 2 ? floorA : floorB;
      c.fillRect(x, y, cell, cell);
    }
    // cast shadows of the raised walls (light from the top left)
    c.fillStyle = 'rgba(42,22,96,0.16)';
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      if (t === Tile.Void || t === Tile.Wall) continue;
      const [cx, cy] = cellXY(i);
      const x = ox + cx * cell;
      const y = oy + cy * cell;
      if (isWall(cx, cy - 1)) c.fillRect(x, y, cell, cell * 0.16);
      if (isWall(cx - 1, cy)) c.fillRect(x, y + (isWall(cx, cy - 1) ? cell * 0.16 : 0), cell * 0.14, cell - (isWall(cx, cy - 1) ? cell * 0.16 : 0));
    }
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      const [cx, cy] = cellXY(i);
      const x = ox + cx * cell;
      const y = oy + cy * cell;
      if (t === Tile.Pit) drawPit(c, x + cell / 2, y + cell / 2);
      if (t === Tile.Gate) drawGate(c, x, y, board.gate[i], isWall(cx - 1, cy) && isWall(cx + 1, cy));
      if (board.target[i] >= 0) targetRing(c, x + cell / 2, y + cell / 2, cell, board.target[i]);
    }
    // wooden walls: sides, then tops, so neighbouring blocks fuse into one frame
    const side = shadowOf(WOOD, 0.42);
    const top = WOOD;
    for (let i = 0; i < board.tiles.length; i++) {
      if (board.tiles[i] !== Tile.Wall) continue;
      const [cx, cy] = cellXY(i);
      c.fillStyle = side;
      c.fillRect(ox + cx * cell - 0.5, oy + cy * cell - 0.5, cell + 1, cell + 1);
    }
    const rnd = rng(board.w * 31 + board.h * 7 + levelIndex);
    for (let i = 0; i < board.tiles.length; i++) {
      if (board.tiles[i] !== Tile.Wall) continue;
      const [cx, cy] = cellXY(i);
      const x = ox + cx * cell;
      const y = oy + cy * cell - d;
      c.fillStyle = top;
      c.fillRect(x - 0.5, y - 0.5, cell + 1, cell + 1);
      c.strokeStyle = shadowOf(WOOD, 0.22);
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.beginPath();
      for (let k = 0; k < 2; k++) {
        const gx = x + 6 + rnd() * (cell - 26);
        const gy = y + 8 + rnd() * (cell - 16);
        c.moveTo(gx, gy);
        c.lineTo(gx + 8 + rnd() * 10, gy);
      }
      c.stroke();
      if (!isWall(cx, cy - 1)) {
        c.fillStyle = lightOf(WOOD, 0.4);
        c.fillRect(x, y + 3, cell, 4);
      }
      if (!isWall(cx - 1, cy)) {
        c.fillStyle = lightOf(WOOD, 0.25);
        c.fillRect(x + 3, y, 3, cell);
      }
    }
    c.strokeStyle = INK;
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < board.tiles.length; i++) {
      if (board.tiles[i] !== Tile.Wall) continue;
      const [cx, cy] = cellXY(i);
      const x = ox + cx * cell;
      const y = oy + cy * cell;
      const below = isWall(cx, cy + 1);
      if (!isWall(cx, cy - 1)) { c.moveTo(x, y - d); c.lineTo(x + cell, y - d); }
      if (!below) { c.moveTo(x, y + cell); c.lineTo(x + cell, y + cell); }
      if (!isWall(cx - 1, cy)) { c.moveTo(x, y - d); c.lineTo(x, below ? y + cell - d : y + cell); }
      if (!isWall(cx + 1, cy)) { c.moveTo(x + cell, y - d); c.lineTo(x + cell, below ? y + cell - d : y + cell); }
    }
    c.lineWidth = 3.5;
    c.stroke();
    c.beginPath();
    for (let i = 0; i < board.tiles.length; i++) {
      if (board.tiles[i] !== Tile.Wall) continue;
      const [cx, cy] = cellXY(i);
      if (isWall(cx, cy + 1)) continue;
      const x = ox + cx * cell;
      const y = oy + cy * cell;
      c.moveTo(x, y + cell - d);
      c.lineTo(x + cell, y + cell - d);
    }
    c.lineWidth = 2.5;
    c.stroke();
  };

  function drawPit(c: CanvasRenderingContext2D, cx: number, cy: number) {
    const rx = cell * 0.4;
    const ry = cell * 0.33;
    const hole = new Path2D();
    hole.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    c.save();
    c.fillStyle = '#4b37a3';
    c.fill(hole);
    c.clip(hole);
    c.fillStyle = '#26165e';
    c.beginPath();
    c.ellipse(cx, cy + ry * 0.42, rx * 0.95, ry * 0.85, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.lineWidth = Math.max(3, cell * 0.06);
    c.strokeStyle = INK;
    c.stroke(hole);
  }

  function drawPlug(cx: number, cy: number) {
    const rx = cell * 0.4;
    const ry = cell * 0.33;
    const p = new Path2D();
    p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    inked(ctx, p, '#d9a35f', { b: { x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2 }, ink: INK, line: Math.max(3, cell * 0.06), shade: 0.18, gloss: false });
    ctx.strokeStyle = shadowOf('#d9a35f', 0.4);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.55, ry * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawGate(c: CanvasRenderingContext2D, x: number, y: number, color: number, horizontalBars: boolean) {
    const fill = FILL[color];
    const pad = 3;
    const back = wobblyRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.14, 0.8, color + 2);
    c.fillStyle = lightOf(fill, 0.62);
    c.fill(back);
    c.lineWidth = 2.5;
    c.strokeStyle = INK;
    c.lineJoin = 'round';
    c.stroke(back);
    const bars = 4;
    for (let k = 0; k < bars; k++) {
      const u = (k + 0.5) / bars;
      const bw = cell * 0.1;
      const b: Box = horizontalBars
        ? { x: x + pad + 1, y: y + pad + u * (cell - pad * 2) - bw / 2, w: cell - pad * 2 - 2, h: bw }
        : { x: x + pad + u * (cell - pad * 2) - bw / 2, y: y + pad + 1, w: bw, h: cell - pad * 2 - 2 };
      const p = wobblyRect(b.x, b.y, b.w, b.h, bw / 2, 0, k + 1);
      inked(c, p, fill, { b, ink: INK, line: 2, shade: 0.25, gloss: false });
    }
    const r = cell * 0.22;
    const badge = new Path2D();
    badge.arc(x + cell / 2, y + cell / 2, r, 0, Math.PI * 2);
    inked(c, badge, CREAM, { b: { x: x + cell / 2 - r, y: y + cell / 2 - r, w: r * 2, h: r * 2 }, ink: INK, line: 2.5, shade: 0.12, gloss: false });
    drawMarks(c, x + cell / 2, y + cell / 2, cell * 0.24, color);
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
    buildTray();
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
    sfx.tone({ freq: 180, slideTo: 260, duration: 0.08, type: 'sine', volume: 0.08 });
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
    starsStamped = 0;
    sfx.sequence([523, 659, 784, 1047], 0.09, { type: 'triangle', volume: 0.2 });
    for (let i = 0; i < 50; i++) burst('conf', W / 2 + (Math.random() - 0.5) * 420, 120, CONFETTI[i % CONFETTI.length], 1, 320);
  };

  const burst = (kind: ParticleKind, x: number, y: number, color: string, n: number, speed: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const max = kind === 'ring' ? 0.4 : 0.5 + Math.random() * 0.4;
      particles.push({
        kind, x, y, vx: kind === 'ring' ? 0 : Math.cos(a) * v, vy: kind === 'ring' ? 0 : Math.sin(a) * v - 80, life: max, max, color,
        r: kind === 'conf' ? 5 + Math.random() * 4 : kind === 'star' ? 7 + Math.random() * 3 : kind === 'ring' ? cell * 0.42 : 4 + Math.random() * 4,
        rot: Math.random() * 6, spin: (Math.random() - 0.5) * 12,
      });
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
        burst('drop', cx, cy, FILL[m.newColor!], 9, 190);
        burst('ring', cx, cy, FILL[m.newColor!], 1, 0);
        if (m.newColor === MUD) {
          sfx.tone({ freq: 120, slideTo: 70, duration: 0.3, type: 'sawtooth', volume: 0.14 });
          sfx.noise({ duration: 0.18, filterFreq: 400, filterTo: 120, volume: 0.12 });
          if (!reduceMotion) shake = 0.2;
        } else {
          sfx.sequence([NOTE[m.color], NOTE[m.newColor!] * 1.5], 0.07, { type: 'sine', volume: 0.22 });
          sfx.tone({ freq: 240, slideTo: 620, duration: 0.09, type: 'sine', volume: 0.1 });
        }
        settleWobble.set(m.into!, time);
      } else if (m.fate === 'fell') {
        burst('drop', cx, cy, '#4b37a3', 8, 90);
        sfx.tone({ freq: 300, slideTo: 80, duration: 0.25, type: 'triangle', volume: 0.2 });
        sfx.tone({ freq: 90, duration: 0.08, type: 'sine', volume: 0.16, delay: 0.22 });
      } else {
        settleWobble.set(m.id, time);
        sfx.tone({ freq: (NOTE[m.color] ?? 300) / 2, duration: 0.05, type: 'sine', volume: 0.1 });
        if (board.target[m.to] === m.color) {
          sfx.tone({ freq: NOTE[m.color] * 2, duration: 0.18, type: 'sine', volume: 0.12, delay: 0.03 });
          burst('star', cx, cy - cell * 0.2, '#ffcf2e', 5, 130);
        }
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

  // ---------- pointer (swipe / tap / hover) ----------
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
  const onPointerMove = (e: PointerEvent) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = time;
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointermove', onPointerMove);

  const toggleSound = () => {
    const m = sfx.toggleMuted();
    toast = m ? 'Sound off' : 'Sound on';
    toastTimer = 1.2;
    if (!m) pop();
  };
  const pop = () => sfx.tone({ freq: 520, slideTo: 880, duration: 0.07, type: 'sine', volume: 0.14 });

  // Title: PLAY and How to play sit in the right third, outside the square the portal crops.
  const PLAY = { x: 748, y: 292, r: 46 };
  const HELP = { x: 748, y: 398, r: 30 };
  const SOUND = { x: W - 34, y: 36, r: 22 };
  const BACK = { x: 38, y: 40, r: 24 };
  const FOOT_Y = 548;
  const FOOT_W = 118;
  const FOOT_H = 44;
  const footer = () => [
    { id: 'undo', label: 'Undo', key: 'U', x: 140, color: '#ffcf2e', act: undo },
    { id: 'restart', label: 'Restart', key: 'R', x: 274, color: '#ff9f1c', act: restart },
    { id: 'hint', label: 'Hint', key: 'H', x: 408, color: '#4fc3ff', act: () => hint() },
    { id: 'levels', label: 'Levels', key: 'ESC', x: 542, color: '#ff5fa2', act: () => toSelect() },
  ];
  const CLEAR_Y = 310;
  const clearedButtons = () => {
    const y = CLEAR_Y + 98;
    return [
      { id: 'replay', label: 'Replay', box: { x: W / 2 - 214, y, w: 112, h: 54 }, color: '#ffcf2e', act: restart },
      { id: 'next', label: levelIndex === TOTAL - 1 ? 'Finish' : 'Next level', box: { x: W / 2 - 88, y, w: 176, h: 54 }, color: '#7bd23a', act: confirm },
      { id: 'tolevels', label: 'Levels', box: { x: W / 2 + 102, y, w: 112, h: 54 }, color: '#4fc3ff', act: () => toSelect() },
    ];
  };
  const WON_BTN: Box = { x: W / 2 - 100, y: 470, w: 200, h: 58 };

  const ui = (): Ui[] => {
    if (scene === 'title') {
      if (howTo) return [{ id: 'close', hit: inCircle(642, 112, 24), act: () => { howTo = false; pop(); } }];
      return [
        { id: 'play', hit: inCircle(PLAY.x, PLAY.y, PLAY.r + 6), act: confirm },
        { id: 'help', hit: inCircle(HELP.x, HELP.y, HELP.r + 4), act: () => { howTo = true; pop(); } },
        { id: 'sound', hit: inCircle(SOUND.x, SOUND.y, SOUND.r + 4), act: toggleSound },
      ];
    }
    if (scene === 'select') {
      return [
        { id: 'back', hit: inCircle(BACK.x, BACK.y, BACK.r + 4), act: () => { scene = 'title'; sceneTime = 0; pop(); } },
        { id: 'sound', hit: inCircle(SOUND.x, SOUND.y, SOUND.r + 4), act: toggleSound },
      ];
    }
    if (scene === 'playing' || scene === 'stuck') {
      return footer().map((b) => ({ id: b.id, hit: inBox({ x: b.x, y: FOOT_Y - 4, w: FOOT_W, h: FOOT_H + 8 }), act: b.act }));
    }
    if (scene === 'cleared') return clearedButtons().map((b) => ({ id: b.id, hit: inBox(b.box), act: b.act }));
    if (scene === 'won') return [{ id: 'wonlevels', hit: inBox(WON_BTN), act: confirm }];
    return [];
  };

  const tap = (x: number, y: number) => {
    for (const u of ui()) {
      if (u.hit(x, y)) {
        u.act();
        return;
      }
    }
    if (scene === 'title' && howTo) {
      howTo = false;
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
  };

  const requestTilt = (d: Dir) => {
    if (anim) queued = d;
    else doTilt(d);
  };

  const hint = () => {
    if (scene !== 'playing' || anim) return;
    if (!analysis?.path?.length) {
      toast = search ? 'Thinking...' : 'No hint available';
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

  function confirm() {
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
  }

  // ---------- update ----------
  const anyKey = (codes: readonly string[]) => codes.some((c) => keys.wasPressed(c));

  const loop: Loop = createLoop({
    update(dt) {
      time += dt;
      sceneTime += dt;
      irisT += dt;
      shake = Math.max(0, shake - dt);
      tiltAmount = Math.max(0, tiltAmount - dt * 4);
      if (toastTimer > 0) toastTimer -= dt;
      if (hintDir !== null) hintTimer += dt;
      if (keys.wasPressed('KeyM')) toggleSound();

      if (scene === 'title') {
        if (howTo) {
          if (anyKey(CONFIRM) || keys.wasPressed('Escape') || keys.wasPressed('KeyH')) howTo = false;
        } else {
          if (anyKey(CONFIRM)) confirm();
          else if (keys.wasPressed('KeyH')) { howTo = true; pop(); }
        }
      } else if (scene === 'select') {
        const cols = 6;
        const before = cursor;
        if (anyKey(TILT_KEYS[RIGHT])) cursor = Math.min(TOTAL - 1, cursor + 1);
        if (anyKey(TILT_KEYS[LEFT])) cursor = Math.max(0, cursor - 1);
        if (anyKey(TILT_KEYS[DOWN])) cursor = Math.min(TOTAL - 1, cursor + cols);
        if (anyKey(TILT_KEYS[UP])) cursor = Math.max(0, cursor - cols);
        if (cursor !== before) sfx.tone({ freq: 660, duration: 0.04, type: 'sine', volume: 0.08 });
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
        const stamped = Math.min(clearedStars, Math.floor((sceneTime - 0.3) / 0.22) + 1);
        while (starsStamped < stamped) {
          starsStamped++;
          sfx.tone({ freq: 160 + starsStamped * 60, slideTo: 90, duration: 0.12, type: 'triangle', volume: 0.2 });
          sfx.tone({ freq: 784 + starsStamped * 200, duration: 0.1, type: 'sine', volume: 0.1, delay: 0.04 });
        }
      } else if (scene === 'won') {
        if (anyKey(CONFIRM) || keys.wasPressed('Escape')) confirm();
        if (Math.random() < 0.35) burst('conf', Math.random() * W, -10, CONFETTI[Math.floor(Math.random() * CONFETTI.length)], 1, 50);
      }

      // hover springs for every drawn button
      const list = ui();
      const hit = list.find((u) => u.hit(mouse.x, mouse.y));
      const newHover = hit && time - mouse.moved < 30 ? hit.id : null;
      if (newHover && newHover !== hoverId) sfx.tone({ freq: 900, duration: 0.03, type: 'sine', volume: 0.05 });
      hoverId = newHover;
      for (const u of list) if (!hover.has(u.id)) hover.set(u.id, { x: 0, v: 0 });
      for (const [id, s] of hover) spring(s, id === hoverId ? 1 : 0, Math.min(dt, 1 / 30));
      canvas.style.cursor = hoverId || (scene === 'select' && selectHit(mouse.x, mouse.y) !== null) ? 'pointer' : 'default';

      for (const p of particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        if (p.kind === 'conf') {
          p.vy = Math.min(p.vy + 300 * dt, 160);
          p.vx *= 0.97;
          if (p.y > H + 20) p.life = 0;
          else if (scene === 'cleared' || scene === 'won') p.life = p.max;
        } else {
          p.vy += 420 * dt;
          p.vx *= 0.99;
        }
      }
      if (particles.length) particles = particles.filter((p) => p.life > 0);
      keys.endFrame();
    },
    render() {
      const key = scene === 'title' || scene === 'select' || scene === 'won' ? scene : 'play' + levelIndex;
      if (key !== irisKey) {
        irisKey = key;
        if (!reduceMotion) irisT = 0;
      }
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 40, (Math.random() - 0.5) * shake * 40);
      ctx.drawImage(bg, 0, 0);
      if (scene === 'title') drawTitle();
      else if (scene === 'select') drawSelect();
      else if (scene === 'won') drawWon();
      else drawPlay();
      drawParticles();
      ctx.restore();
      if (toastTimer > 0) drawToast();
      if (irisT < IRIS_TIME) {
        const r = easeInOutSine(irisT / IRIS_TIME) * 520;
        ctx.save();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.arc(W / 2, H / 2, Math.max(1, r), 0, Math.PI * 2, true);
        ctx.fill();
        ctx.restore();
      }
    },
  });

  // ---------- drawing ----------
  const hv = (id: string) => hover.get(id)?.x ?? 0;
  const blinkOf = (seed: number) => ((time + seed * 1.37) % (2.4 + (seed % 4) * 0.7)) < 0.12 ? 1 : 0;
  const entrance = () => (reduceMotion ? 99 : sceneTime);

  function drawParticles() {
    for (const p of particles) {
      const k = clamp01(p.life / p.max);
      ctx.globalAlpha = p.kind === 'conf' ? 1 : Math.min(1, k * 3);
      if (p.kind === 'drop') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
      } else if (p.kind === 'star') {
        star(ctx, p.x, p.y, p.r, true);
      } else if (p.kind === 'conf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.rot * 1.7));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.strokeRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
        ctx.restore();
      } else {
        const rr = p.r * (1 + (1 - k) * 1.1);
        ctx.lineWidth = 8;
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 4;
        ctx.strokeStyle = p.color;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawToast() {
    ctx.save();
    ctx.globalAlpha = Math.min(1, toastTimer * 4);
    ctx.font = '900 18px "Arial Black", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    const w = ctx.measureText(toast).width + 40;
    const b = wobblyRect(W / 2 - w / 2, 72, w, 40, 10, 1, 4);
    ctx.fillStyle = 'rgba(30,16,48,0.3)';
    ctx.translate(4, 5);
    ctx.fill(b);
    ctx.translate(-4, -5);
    ctx.fillStyle = CREAM;
    ctx.fill(b);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = INK;
    ctx.stroke(b);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(toast, W / 2, 93);
    ctx.restore();
  }

  function heroLook(): [number, number] {
    if (time - mouse.moved < 3 && mouse.x > 0) {
      const dx = mouse.x - 400;
      const dy = mouse.y - 440;
      const d = Math.max(1, Math.hypot(dx, dy));
      return [dx / d, dy / d];
    }
    const phase = time % 7;
    return phase < 4 ? [0.9, -0.35] : phase < 5.5 ? [-0.9, 0.4] : [0, 0.2];
  }

  let logo: HTMLCanvasElement | null = null;
  let heroBody: HTMLCanvasElement | null = null;
  function drawLogo(g: CanvasRenderingContext2D, e: number) {
    letters(g, 'TINT', 372, 80, {
      size: 92, fill: [FILL[RED], FILL[YELLOW], FILL[BLUE], FILL[ORANGE]], seed: 5, tracking: -6, depth: 15, weight: 31, outline: 10,
      appear: reduceMotion || e >= 0.8 ? undefined : clamp01(e / 0.5),
    });
    letters(g, 'TILT', 428, 192, {
      size: 100, fill: [FILL[GREEN], '#ff5fa2', FILL[YELLOW], '#4fc3ff'], seed: 11, tracking: -6, depth: 16, weight: 31, outline: 10,
      appear: reduceMotion || e >= 0.8 ? undefined : clamp01((e - 0.12) / 0.5),
    });

    letters(g, '&', 566, 112, {
      size: 54, fill: CREAM, seed: 2, depth: 12, weight: 30, outline: 10, wobble: 0.25,
      appear: reduceMotion || e >= 0.8 ? undefined : clamp01((e - 0.2) / 0.3),
    });
  }

  function drawTitle() {
    const t = time;
    const e = entrance();
    sunburst(ctx, 400, 300, 520, 20, lightOf(WALL, 0.3), t * 0.15, 1);
    ctx.drawImage(bg, 0, FLOOR_Y - 16, W, H - FLOOR_Y + 16, 0, FLOOR_Y - 16, W, H - FLOOR_Y + 16);

    // sidekicks in the left third: the two primaries that make the hero
    const sb = Math.sin(t * 4.2);
    drawBlob(ctx, 52, 588, 96, RED, { lookX: 0.9, lookY: -0.2, blink: blinkOf(3), sx: 1 - sb * 0.03, sy: 1 + sb * 0.03, seed: 3 });
    const sb2 = Math.sin(t * 4.2 + 1.6);
    drawBlob(ctx, 156, 594, 84, BLUE, { lookX: 0.9, lookY: -0.4, blink: blinkOf(5), sx: 1 - sb2 * 0.03, sy: 1 + sb2 * 0.03, seed: 5, mood: 'happy' });

    // hero: the purple they make, centred in the square the portal crops
    const pop = easeOutBack(clamp01(e / 0.45), 2.2);
    const hb = Math.sin(t * 3.6);
    const [lx, ly] = heroLook();
    if (!heroBody) {
      heroBody = document.createElement('canvas');
      heroBody.width = 440;
      heroBody.height = 440;
      drawBlob(heroBody.getContext('2d')!, 220, 420, 338, PURPLE, { wide: 1.06, part: 'body' });
    }
    ctx.save();
    ctx.translate(400, 586);
    ctx.scale(pop * (1 - hb * 0.025), pop * (1 + hb * 0.025));
    ctx.drawImage(heroBody, -220, -420);
    drawBlob(ctx, 0, 0, 338, PURPLE, { wide: 1.06, lookX: lx, lookY: ly, blink: blinkOf(1), mood: 'happy', part: 'face' });
    ctx.restore();

    if (e >= 0.8) {
      if (!logo) {
        logo = document.createElement('canvas');
        logo.width = W;
        logo.height = 290;
        drawLogo(logo.getContext('2d')!, 99);
      }
      ctx.save();
      ctx.translate(420, 150);
      ctx.rotate(Math.sin(t * 1.6) * 0.012);
      ctx.translate(-420, -150 + Math.sin(t * 2.4) * 2);
      ctx.drawImage(logo, 0, 0);
      ctx.restore();
    } else drawLogo(ctx, e);

    const pe = easeOutElastic(clamp01((e - 0.3) / 0.45));
    if (pe > 0) {
      ctx.save();
      ctx.translate(PLAY.x, PLAY.y);
      const pulse = 1 + Math.sin(t * 5) * 0.03;
      ctx.scale(pe * pulse, pe * pulse);
      playButton(ctx, 0, 0, PLAY.r, '#7bd23a', hv('play'), INK);
      ctx.restore();
      ctx.save();
      ctx.translate(HELP.x, HELP.y);
      ctx.scale(pe, pe);
      coin(ctx, 0, 0, HELP.r, 'help', hv('help'), '#4fc3ff');
      ctx.restore();
    }
    coin(ctx, SOUND.x, SOUND.y, SOUND.r, sfx.isMuted ? 'mute' : 'sound', hv('sound'));
    const st = totalStars();
    if (st > 0) {
      star(ctx, 30, 34, 17, true);
      hudText(ctx, String(st), 54, 35, 20, '#ffffff', INK, 'left');
    }
    if (howTo) drawHowTo();
  }

  function drawHowTo() {
    ctx.fillStyle = 'rgba(30,16,48,0.25)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, { x: 150, y: 84, w: 500, h: 440 }, { tilt: -0.012, seed: 6 });
    letters(ctx, 'HOW TO PLAY', 400, 130, { size: 34, fill: '#ff9f1c', seed: 3, tracking: -4, depth: 10 });
    coin(ctx, 642, 112, 22, 'close', hv('close'), '#ff5fa2');
    const labelX = 352;
    // tilt
    const kx = 196;
    keyCap(ctx, kx + 36, 162, 34, 34, 'UP');
    keyCap(ctx, kx, 198, 34, 34, 'LEFT');
    keyCap(ctx, kx + 36, 198, 34, 34, 'DOWN');
    keyCap(ctx, kx + 72, 198, 34, 34, 'RIGHT');
    hudText(ctx, 'TILT THE TRAY', labelX + 32, 200, 18, '#ffffff', INK, 'left');
    // mix
    const my = 290;
    drawBlob(ctx, 190, my, 50, RED, { seed: 2, lookX: 1 });
    hudText(ctx, '+', 229, my - 20, 22, '#ffffff');
    drawBlob(ctx, 268, my, 50, BLUE, { seed: 4, lookX: -1 });
    hudText(ctx, '=', 307, my - 20, 22, '#ffffff');
    drawBlob(ctx, 346, my, 50, PURPLE, { seed: 6, mood: 'happy' });
    hudText(ctx, 'PAINT MIXES', labelX + 32, my - 20, 18, '#ffffff', INK, 'left');
    // mud
    const dy = 358;
    drawBlob(ctx, 190, dy, 50, RED, { seed: 7, lookX: 1 });
    hudText(ctx, '+', 229, dy - 20, 22, '#ffffff');
    drawBlob(ctx, 268, dy, 50, ORANGE, { seed: 8, lookX: -1, mood: 'oh' });
    hudText(ctx, '=', 307, dy - 20, 22, '#ffffff');
    drawBlob(ctx, 346, dy, 50, MUD, { seed: 9 });
    hudText(ctx, 'TOO MUCH = MUD', labelX + 32, dy - 20, 18, '#ffffff', INK, 'left');
    // rings
    const ry = 412;
    targetRing(ctx, 210, ry, 52, YELLOW);
    targetRing(ctx, 300, ry, 52, GREEN);
    drawBlob(ctx, 300, ry + 19, 44, GREEN, { seed: 10, mood: 'happy' });
    hudText(ctx, 'FILL EVERY RING', labelX + 32, ry, 18, '#ffffff', INK, 'left');
    // keys
    const keysRow: Array<[string, string]> = [['U', 'UNDO'], ['R', 'RESTART'], ['H', 'HINT'], ['M', 'SOUND']];
    ctx.font = '900 16px "Arial Black", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    const widths = keysRow.map(([, l]) => 30 + 6 + ctx.measureText(l).width);
    let x = 400 - (widths.reduce((a, b) => a + b, 0) + 16 * (keysRow.length - 1)) / 2;
    keysRow.forEach(([k, l], i) => {
      keyCap(ctx, x, 458, 30, 32, k);
      hudText(ctx, l, x + 36, 472, 16, '#ffffff', INK, 'left');
      x += widths[i] + 16;
    });
  }

  // ---------- level select ----------
  const chapterCol = (i: number) => (i < 4 ? RED : i < 14 ? PURPLE : i < 19 ? BLUE : i < 24 ? GREEN : ORANGE);
  const TILE_W = 96;
  const TILE_H = 70;
  function selectPos(i: number) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    return [W / 2 - (6 * 112 - 16) / 2 + col * 112, 98 + row * 82] as const;
  }
  function selectHit(x: number, y: number): number | null {
    for (let i = 0; i < TOTAL; i++) {
      const [bx, by] = selectPos(i);
      if (x > bx && x < bx + TILE_W && y > by && y < by + TILE_H) return i;
    }
    return null;
  }
  const tileCache = new Map<number, { key: string; c: HTMLCanvasElement }>();
  function tileSprite(i: number): HTMLCanvasElement {
    const open = i < save.unlocked;
    const stars = save.stars[i] ?? 0;
    const key = open + ':' + stars;
    const hit = tileCache.get(i);
    if (hit && hit.key === key) return hit.c;
    const c = hit?.c ?? document.createElement('canvas');
    c.width = TILE_W + 24;
    c.height = TILE_H + 24;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    const x = 12;
    const y = 12;
    const color = open ? FILL[chapterCol(i)] : '#cfc8de';
    const lip = 9;
    const base = wobblyRect(x, y + lip, TILE_W, TILE_H - lip, 16, 1, i + 1);
    g.fillStyle = 'rgba(30,16,48,0.25)';
    g.save();
    g.translate(3, 5);
    g.fill(base);
    g.restore();
    g.fillStyle = shadowOf(color, 0.45);
    g.fill(base);
    g.lineWidth = 3.5;
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.stroke(base);
    const body = wobblyRect(x, y, TILE_W, TILE_H - lip, 16, 1, i + 1);
    inked(g, body, color, { b: { x, y, w: TILE_W, h: TILE_H - lip }, ink: INK, line: 3.5, shade: 0.12, gloss: false });
    g.save();
    g.clip(body);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(x + TILE_W / 2, y + 10, TILE_W * 0.42, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    const cx = x + TILE_W / 2;
    if (open) {
      letters(g, String(i + 1), cx, y + 23, { size: 24, fill: '#ffffff', ink: INK, weight: 26, outline: 9, depth: 8, wobble: 0.06, seed: i + 3 });
      for (let k = 0; k < 3; k++) star(g, cx + (k - 1) * 21, y + 47, 8.5, k < stars);
    } else {
      const lx = cx - 12;
      const ly = y + 24;
      g.lineCap = 'round';
      g.lineWidth = 7;
      g.strokeStyle = INK;
      g.beginPath();
      g.arc(cx, ly, 8, Math.PI, 0);
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = '#8f88a6';
      g.stroke();
      const lock = wobblyRect(lx, ly, 24, 19, 4, 0, 2);
      inked(g, lock, '#ffcf2e', { b: { x: lx, y: ly, w: 24, h: 19 }, ink: INK, line: 2.5, shade: 0.2, gloss: false });
      g.fillStyle = INK;
      g.beginPath();
      g.arc(cx, ly + 8, 2.6, 0, Math.PI * 2);
      g.fill();
    }
    tileCache.set(i, { key, c });
    return c;
  }
  const tileSprings = Array.from({ length: TOTAL }, () => ({ x: 0, v: 0 }));

  function drawSelect() {
    const e = entrance();
    letters(ctx, 'PICK A LEVEL', W / 2, 46, { size: 40, fill: '#ffcf2e', seed: 9, tracking: -4, depth: 10, appear: reduceMotion ? undefined : clamp01(e / 0.4) });
    coin(ctx, BACK.x, BACK.y, BACK.r, 'back', hv('back'), '#ff9f1c');
    coin(ctx, SOUND.x, SOUND.y, SOUND.r, sfx.isMuted ? 'mute' : 'sound', hv('sound'));
    star(ctx, W - 132, 38, 15, true);
    hudText(ctx, String(totalStars()), W - 112, 39, 18, '#ffffff', INK, 'left');
    const over = selectHit(mouse.x, mouse.y);
    for (let i = 0; i < TOTAL; i++) {
      const s = tileSprings[i];
      spring(s, i === cursor || i === over ? 1 : 0, 1 / 60);
      const [x, y] = selectPos(i);
      const intro = reduceMotion ? 1 : easeOutBack(clamp01((e - (i % 6) * 0.03 - Math.floor(i / 6) * 0.04) / 0.3), 2);
      if (intro <= 0) continue;
      const sc = intro * (1 + s.x * 0.1);
      ctx.save();
      ctx.translate(x + TILE_W / 2, y + TILE_H / 2);
      ctx.rotate(s.x * (i % 2 ? 0.03 : -0.03));
      ctx.scale(sc, sc);
      if (i === cursor) {
        const f = wobblyRect(-TILE_W / 2 - 7, -TILE_H / 2 - 7, TILE_W + 14, TILE_H + 14, 20, 0.8, i + 40);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 11;
        ctx.strokeStyle = INK;
        ctx.stroke(f);
        ctx.lineWidth = 5;
        ctx.strokeStyle = 0.5 + Math.sin(time * 8) * 0.5 > 0.5 ? '#ffffff' : '#ffcf2e';
        ctx.stroke(f);
      }
      ctx.drawImage(tileSprite(i), -TILE_W / 2 - 12, -TILE_H / 2 - 12);
      ctx.restore();
    }

    woodSign(ctx, { x: 170, y: 508, w: 460, h: 66 }, 4);
    const lv = LEVELS[cursor];
    if (cursor < save.unlocked) {
      hudText(ctx, cursor + 1 + '. ' + lv.name, W / 2, 530, 20, '#ffffff', INK, 'center');
      const best = save.best[cursor];
      hudText(ctx, 'PAR ' + lv.par + (typeof best === 'number' && Number.isFinite(best) ? '    BEST ' + best : ''), W / 2, 556, 16, '#ffcf2e', INK, 'center');
    } else {
      hudText(ctx, 'Clear level ' + save.unlocked + ' to unlock', W / 2, 541, 20, '#ffffff', INK, 'center');
    }
  }

  // ---------- play ----------
  function fellInto(i: number): number {
    if (!anim) return -1;
    const m = anim.moves.find((mv) => mv.fate === 'fell' && mv.to === i);
    return m ? m.id : -1;
  }

  function wobble(id: number): number {
    const t0 = settleWobble.get(id);
    if (t0 === undefined) return 0;
    const dt = time - t0;
    if (dt > 0.5) return 0;
    return Math.sin(dt * 28) * 0.16 * Math.exp(-dt * 7);
  }

  function blobAt(x: number, y: number, scale: number, color: number, o: { sx: number; sy: number; lookX: number; lookY: number; mood: Mood; seed: number }) {
    const s = cell * 0.9 * scale;
    drawBlob(ctx, x, y + cell * 0.4 - (1 - scale) * cell * 0.3, s, color, { ...o, blink: blinkOf(o.seed) });
  }

  function drawBlobs() {
    const sad = scene === 'stuck';
    const happy = scene === 'cleared';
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
        let scale = 1;
        if (m.fate === 'fell' && m.steps - d < 1) scale = Math.max(0.2, m.steps - d);
        if (m.fate === 'fused' && m.steps - d < 0.6) scale = Math.max(0.3, (m.steps - d) / 0.6);
        const stretch = moving ? 0.14 : 0;
        const horiz = anim.dir === LEFT || anim.dir === RIGHT;
        const wob = wobble(m.id);
        const c = colorNow.get(m.id) ?? m.color;
        blobAt(x, y, scale, c, {
          sx: (horiz ? 1 + stretch : 1 - stretch) * (1 + wob),
          sy: (horiz ? 1 - stretch : 1 + stretch) * (1 - wob),
          lookX: DX[anim.dir], lookY: DY[anim.dir],
          mood: moving ? 'oh' : wob !== 0 ? 'happy' : board.target[m.to] === c ? 'happy' : 'idle',
          seed: m.id,
        });
      }
      return;
    }
    const lookDir = hintDir ?? lastDir;
    const k = hintDir !== null ? 1 : 0.5;
    for (const b of state.blobs) {
      const [x, y] = center(b.at);
      const wob = wobble(b.id);
      const onTarget = board.target[b.at] === b.color;
      const idle = Math.sin(time * 4 + b.id * 1.3) * 0.02;
      blobAt(x, y, 1, b.color, {
        sx: 1 + wob - idle, sy: 1 - wob + idle,
        lookX: DX[lookDir] * k, lookY: DY[lookDir] * k,
        mood: sad ? 'sad' : happy || onTarget || wob !== 0 ? 'happy' : 'idle',
        seed: b.id,
      });
    }
  }

  function drawPlay() {
    const lv = LEVELS[levelIndex];
    // HUD
    const badge = new Path2D();
    badge.arc(44, 40, 27, 0, Math.PI * 2);
    inked(ctx, badge, '#ffcf2e', { b: { x: 17, y: 13, w: 54, h: 54 }, ink: INK, line: 4, shade: 0.12 });
    letters(ctx, String(levelIndex + 1), 44, 41, { size: 22, fill: '#ffffff', ink: INK, weight: 26, outline: 9, depth: 8, wobble: 0.04, seed: levelIndex });
    hudText(ctx, lv.name, 84, 40, 22, '#ffffff', INK, 'left');
    hudText(ctx, 'MOVES ' + history.length, W - 228, 40, 18, '#ffffff', INK, 'right');
    hudText(ctx, 'PAR ' + lv.par, W - 132, 40, 18, '#ffcf2e', INK, 'right');
    const preview = starsFor(Math.max(history.length, 0), lv.par);
    for (let k = 0; k < 3; k++) star(ctx, W - 104 + k * 31, 38, 13, k < preview);

    // tray with a small tilt toward the last direction
    const amt = Math.sin(Math.min(1, tiltAmount) * Math.PI) * (anim ? 1 : 0.6);
    const tx = DX[lastDir] * 6 * amt;
    const ty = DY[lastDir] * 6 * amt;
    ctx.save();
    ctx.translate(W / 2 + tx, oy + (cell * board.h) / 2 + ty);
    ctx.rotate(DX[lastDir] * 0.015 * amt);
    ctx.translate(-W / 2, -(oy + (cell * board.h) / 2));
    ctx.drawImage(tray, 0, 0);
    for (const i of state.filled) {
      const filled = !(anim && !anim.before.filled.includes(i) && !anim.fx.has(fellInto(i)));
      if (filled) {
        const [cx, cy] = center(i);
        drawPlug(cx, cy);
      }
    }
    drawBlobs();
    ctx.restore();

    if (hintDir !== null && scene === 'playing') {
      const bob = Math.sin(hintTimer * 9) * 7;
      const cx = W / 2 + DX[hintDir] * (cell * board.w * 0.5 + 30 + bob);
      const cy = oy + (cell * board.h) / 2 + DY[hintDir] * (cell * board.h * 0.5 + 26 + bob);
      arrow(cx, cy, hintDir);
    }

    if (lv.tip && tipAlpha > 0 && scene === 'playing') drawTip(lv.tip);

    footer().forEach((b, i) => {
      button(ctx, { x: b.x, y: FOOT_Y, w: FOOT_W, h: FOOT_H }, b.label, { color: b.color, hover: hv(b.id), seed: i + 2, labelSize: 16, ink: INK });
      const kw = b.key.length > 1 ? 36 : 26;
      keyCap(ctx, b.x + FOOT_W - kw + 8, FOOT_Y - 14, kw, 26, b.key);
    });
    drawLegend();

    if (scene === 'stuck') drawStuck();
    if (scene === 'cleared') drawCleared();
  }

  function drawTip(tip: string) {
    ctx.save();
    ctx.globalAlpha = tipAlpha;
    ctx.font = 'bold 16px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    const words = tip.split(' ');
    const lines: string[] = [''];
    for (const w of words) {
      const next = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w;
      if (ctx.measureText(next).width > 470 && lines[lines.length - 1]) lines.push(w);
      else lines[lines.length - 1] = next;
    }
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 40;
    const h = 16 + lines.length * 21;
    const b = wobblyRect(W / 2 - w / 2, 66, w, h, 12, 1.2, 9);
    ctx.fillStyle = 'rgba(30,16,48,0.3)';
    ctx.translate(4, 5);
    ctx.fill(b);
    ctx.translate(-4, -5);
    ctx.fillStyle = CREAM;
    ctx.fill(b);
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke(b);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, 66 + 18 + i * 21));
    ctx.restore();
  }

  function drawStuck() {
    const k = reduceMotion ? 1 : easeOutBack(clamp01(sceneTime * 3.5), 2);
    const y = -90 + k * 168;
    panel(ctx, { x: 140, y: y - 58, w: 520, h: 120 }, { tilt: -0.012, seed: 8 });
    drawBlob(ctx, 205, y + 44, 78, MUD, { seed: 3, sy: 1 + Math.sin(time * 3) * 0.03 });
    letters(ctx, 'SMUDGED!', 440, y - 16, { size: 34, fill: FILL[RED], seed: 6, tracking: -4, depth: 10 });
    const row: Array<[string, string]> = [['U', 'UNDO'], ['R', 'RESTART'], ['ESC', 'LEVELS']];
    ctx.font = '900 16px "Arial Black", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    let x = 270;
    for (const [key, label] of row) {
      const kw = key.length > 1 ? 40 : 30;
      keyCap(ctx, x, y + 14, kw, 30, key);
      hudText(ctx, label, x + kw + 6, y + 27, 16, '#ffffff', INK, 'left');
      x += kw + 6 + ctx.measureText(label).width + 22;
    }
  }

  function drawCleared() {
    const t = time;
    sunburst(ctx, W / 2, CLEAR_Y, 520, 16, '#ffffff', t * 0.2, 0.32 * clamp01(sceneTime * 4));
    const k = reduceMotion ? 1 : easeOutBack(clamp01(sceneTime * 3), 1.9);
    const cy = CLEAR_Y - (1 - k) * 460;
    const lv = LEVELS[levelIndex];
    panel(ctx, { x: W / 2 - 245, y: cy - 172, w: 490, h: 344 }, { tilt: 0.01, seed: 12 });
    const heroCol = board.target.find((c) => c >= 0) ?? PURPLE;
    const hop = Math.abs(Math.sin(t * 5)) * 12;
    const land = Math.max(0, 1 - Math.abs(Math.sin(t * 5)) * 6) * 0.2;
    drawBlob(ctx, W / 2 - 196, cy - 166 - hop, 72, heroCol, { mood: 'happy', sx: 1 + land, sy: 1 - land, seed: 4, blink: blinkOf(4) });
    letters(ctx, 'LEVEL ' + (levelIndex + 1), W / 2 + 10, cy - 118, { size: 44, fill: '#9b5cff', seed: levelIndex + 2, tracking: -4, depth: 12 });
    letters(ctx, 'COMPLETE!', W / 2 + 10, cy - 62, { size: 30, fill: '#ff9f1c', seed: 4, tracking: -4, depth: 9 });
    for (let i = 0; i < 3; i++) {
      const sx = W / 2 + (i - 1) * 78;
      const sy = cy + 4 + (i === 1 ? -8 : 0);
      star(ctx, sx, sy, 30, false);
      if (i < starsStamped) {
        const a = clamp01((sceneTime - 0.3 - i * 0.22) / 0.16);
        const sc = 1.9 - 0.9 * easeOutBack(a, 2.4);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(sc, sc);
        ctx.rotate((1 - a) * 0.5);
        star(ctx, 0, 0, 30, true);
        ctx.restore();
      }
    }
    hudText(ctx, history.length + (history.length === 1 ? ' MOVE' : ' MOVES') + '     PAR ' + lv.par, W / 2, cy + 58, 20, '#ffffff', INK, 'center');
    const sticker = newBest ? ['NEW', 'BEST!'] : hintsUsed ? ['HINT', 'USED'] : null;
    if (sticker && sceneTime > 0.9) {
      const a = reduceMotion ? 1 : easeOutBack(clamp01((sceneTime - 0.9) / 0.25), 2.6);
      ctx.save();
      ctx.translate(W / 2 + 200, cy - 150);
      ctx.rotate(0.22);
      ctx.scale(a, a);
      const p = new Path2D();
      p.arc(0, 0, 40, 0, Math.PI * 2);
      inked(ctx, p, newBest ? '#ff5fa2' : '#4fc3ff', { b: { x: -40, y: -40, w: 80, h: 80 }, ink: INK, line: 4, shade: 0.12 });
      letters(ctx, sticker[0], 0, -11, { size: 15, fill: '#ffffff', seed: 2, depth: 5, weight: 26, outline: 9, tracking: -2 });
      letters(ctx, sticker[1], 0, 13, { size: 15, fill: '#ffffff', seed: 3, depth: 5, weight: 26, outline: 9, tracking: -2 });
      ctx.restore();
    }
    const off = cy - CLEAR_Y;
    clearedButtons().forEach((b, i) => {
      const h = b.id === 'next' ? Math.max(hv(b.id), 0.25 + 0.25 * Math.sin(t * 6)) : hv(b.id);
      button(ctx, { ...b.box, y: b.box.y + off }, b.label, { color: b.color, hover: h, seed: i + 7, labelSize: b.id === 'next' ? 19 : 17, ink: INK });
    });
  }

  function drawWon() {
    const t = time;
    const e = entrance();
    sunburst(ctx, W / 2, 250, 560, 20, lightOf(WALL, 0.3), t * 0.15, 1);
    ctx.drawImage(bg, 0, FLOOR_Y - 16, W, H - FLOOR_Y + 16, 0, FLOOR_Y - 16, W, H - FLOOR_Y + 16);
    letters(ctx, 'GALLERY', W / 2, 84, { size: 70, fill: '#ffcf2e', seed: 13, tracking: -5, depth: 14, appear: reduceMotion ? undefined : clamp01(e / 0.5), time: t });
    letters(ctx, 'COMPLETE!', W / 2, 180, { size: 56, fill: '#ff5fa2', seed: 15, tracking: -5, depth: 12, appear: reduceMotion ? undefined : clamp01((e - 0.15) / 0.5), time: t + 1 });
    woodSign(ctx, { x: 120, y: 372, w: 560, h: 30 }, 6);
    const cols = [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE];
    for (let i = 0; i < 6; i++) {
      const x = W / 2 + (i - 2.5) * 90;
      const ph = Math.sin(t * 5 + i * 0.9);
      const hop = Math.max(0, ph) * 26;
      const land = ph < -0.7 ? (-0.7 - ph) * 0.6 : 0;
      drawBlob(ctx, x, 374 - hop, 80, cols[i], { seed: i, mood: 'happy', sx: 1 + land - hop * 0.004, sy: 1 - land + hop * 0.006, lookX: (W / 2 - x) / 300, lookY: -0.3, blink: blinkOf(i) });
    }
    const n = totalStars();
    star(ctx, W / 2 - 78, 434, 24, true);
    hudText(ctx, n + ' / ' + TOTAL * 3, W / 2 - 46, 436, 28, '#ffffff', INK, 'left');
    button(ctx, WON_BTN, 'Levels', { color: '#7bd23a', hover: hv('wonlevels'), seed: 5, ink: INK });
  }

  function drawLegend() {
    const items: Array<[number, number, number]> = [[RED, YELLOW, ORANGE], [YELLOW, BLUE, GREEN], [RED, BLUE, PURPLE]];
    const x0 = 6;
    const y0 = 424;
    const card = wobblyRect(x0, y0, 92, 100, 10, 1.2, 14);
    ctx.save();
    ctx.fillStyle = 'rgba(30,16,48,0.25)';
    ctx.translate(3, 4);
    ctx.fill(card);
    ctx.restore();
    ctx.fillStyle = CREAM;
    ctx.fill(card);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke(card);
    ctx.font = '900 16px "Arial Black", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    items.forEach(([a, b, c], i) => {
      const y = y0 + 22 + i * 29;
      drawMarks(ctx, x0 + 15, y, 15, a);
      ctx.fillStyle = INK;
      ctx.fillText('+', x0 + 28, y);
      drawMarks(ctx, x0 + 41, y, 15, b);
      ctx.fillStyle = INK;
      ctx.fillText('=', x0 + 54, y);
      drawMarks(ctx, x0 + 74, y, 15, c);
    });
  }

  function arrow(x: number, y: number, d: Dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((d * Math.PI) / 2);
    const p = new Path2D('M0 -24 L21 2 L8 2 L8 22 L-8 22 L-8 2 L-21 2 Z');
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.stroke(p);
    inked(ctx, p, '#ffcf2e', { b: { x: -21, y: -24, w: 42, h: 46 }, ink: INK, line: 3, shade: 0.14, gloss: false });
    ctx.restore();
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
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
