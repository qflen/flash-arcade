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
import { BH, BW, CREAM, INK, RAMP, WALL, WOOD, box, layer, px } from './pal';
import { ptext, ptextC, textW, wrap } from './font';
import { drawBigBlob, drawBlob, drawDrop, drawFly, drawMiniBlob, drawPebble, drawStar, type Eyes, type Frame } from './sprites';
import {
  CELL, CHAPTER_COLOR, COOL, GOLD, WARM, brushJar, buildLogo, floorCell, gateCell, hazard, note, padlock, pitCell, plank,
  pluggedCell, radiator, ringCell, shelf, spider, tin, trayFrame, wallCell, wallpaper, windowMoon, woodButton,
} from './world';

const SLUG = 'tint-and-tilt';
const W = 800;
const H = 600;
const STEP_TIME = 0.055;
const TOTAL = LEVELS.length;
const STUDIO = 'TINPOT PIXELS';

type Scene = 'title' | 'select' | 'playing' | 'stuck' | 'cleared' | 'won';
type Panel = null | 'howto' | 'credits';

interface Save {
  unlocked: number;
  stars: number[];
  best: number[];
}

const NOTE: Record<number, number> = { [RED]: 523, [YELLOW]: 659, [BLUE]: 392, [ORANGE]: 587, [GREEN]: 698, [PURPLE]: 440, [MUD]: 147, [STONE]: 196 };

const TILT_KEYS: readonly (readonly string[])[] = [
  ['ArrowUp', 'KeyW'],
  ['ArrowRight', 'KeyD'],
  ['ArrowDown', 'KeyS'],
  ['ArrowLeft', 'KeyA'],
];
const CONFIRM = ['Space', 'Enter', 'NumpadEnter'];
const MENU = ['PLAY', 'HOW TO', 'CREDITS', 'MORE GAMES'] as const;

interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }

interface Anim {
  dir: Dir;
  before: State;
  moves: Move[];
  t: number;
  maxSteps: number;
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
  canvas.style.imageRendering = 'pixelated';
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const [buf, g] = layer(BW, BH);

  const keys = new Keyboard();
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, stars: [], best: [] });
  const save = store.load();

  let scene: Scene = 'title';
  let panel: Panel = null;
  let menuIdx = 0;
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
  let tiltAt = -10;
  const landedAt = new Map<number, number>();
  const fusedAt = new Map<number, number>();
  let particles: Particle[] = [];
  let sceneTime = 0;
  let clearedStars = 0;
  let newBest = false;
  let tipShown = 0;
  let hintDir: Dir | null = null;
  let hintTimer = 0;
  let toast = '';
  let toastTimer = 0;
  let dial = 0;
  let pressed: { label: string; until: number } | null = null;
  let stampsPlayed = 0;

  let search: { it: Generator<void, SolveResult>; key: number } | null = null;
  let analysis: SolveResult | null = null;
  let searchToken = 0;

  const totalStars = () => save.stars.reduce((a, b) => a + (b ?? 0), 0);
  const score = () => totalStars() * 100;
  const persist = () => store.save(save);

  // ---------- layout (all on the 400x300 grid) ----------
  let ox = 0;
  let oy = 0;
  const layout = () => {
    ox = Math.round((BW - CELL * board.w) / 2);
    oy = 34 + Math.round((228 - CELL * board.h) / 2);
  };
  const cellXY = (i: number) => {
    const x = i % board.w;
    return [x, (i - x) / board.w] as const;
  };

  // ---------- cached static layers ----------
  const logo = buildLogo();
  const [wallBg, wg] = layer(BW, BH);
  wallpaper(wg, BW, BH);

  const [titleBg, tg] = layer(BW, BH);
  const buildTitleBg = () => {
    tg.drawImage(wallBg, 0, 0);
    windowMoon(tg, 14, 14, 56, 44, 12 + Math.min(TOTAL, save.unlocked));
    shelf(tg, 308, 74, 86);
    tin(tg, 314, 52, 16, 22, RED);
    tin(tg, 334, 57, 14, 17, YELLOW, { lid: false });
    tin(tg, 352, 50, 18, 24, BLUE);
    tin(tg, 375, 59, 13, 15, GREEN, { lid: false, label: false });
    radiator(tg, 10, 226, 5, 0);
    plank(tg, 268, BW, 32);
    brushJar(tg, 74, 250);
    // a spilled yellow tin and its puddle on the table
    tin(tg, 222, 256, 13, 10, YELLOW, { lid: false, label: false });
    for (let i = 0; i < 26; i++) px(tg, 196 + i, 267 + (i % 5 === 0 ? 1 : 0), i < 4 ? '#e0a81e' : '#ffd84a', 1, 2 + (i > 6 && i < 18 ? 1 : 0));
    px(tg, 196, 267, INK, 1, 2);
    ptext(tg, 'V1.0', 4, 3, { tiny: true, color: '#8ac0ff', outline: false });
    ptext(tg, '(C) 2009 ' + STUDIO, 6, 287, { tiny: true, color: WOOD[0], outline: false });
  };
  buildTitleBg();

  const [selectBg, sg] = layer(BW, BH);
  {
    sg.drawImage(wallBg, 0, 0);
    for (const y of [96, 166, 236]) shelf(sg, 12, y, 376);
    plank(sg, 270, BW, 30);
  }

  const [playBg, pg] = layer(BW, BH);
  const [boardLayer, bl] = layer(BW, BH);
  let boardX = 0;
  const buildPlay = () => {
    pg.drawImage(wallBg, 0, 0);
    const gutterL = ox - 8;
    windowMoon(pg, 12, 40, Math.min(56, gutterL - 22), 38, 8 + levelIndex);
    // mixing legend note
    note(pg, 10, 100, 62, 58, RED);
    ptext(pg, 'MIXING', 22, 104, { tiny: true, outline: false, color: WOOD[0] });
    const sums: Array<[number, number, number]> = [[RED, YELLOW, ORANGE], [YELLOW, BLUE, GREEN], [RED, BLUE, PURPLE]];
    sums.forEach(([a, b, c], i) => {
      const y = 113 + i * 14;
      drawMiniBlob(pg, 13, y, a);
      ptext(pg, '+', 22, y, { tiny: true, outline: false, color: INK });
      drawMiniBlob(pg, 27, y, b);
      ptext(pg, '=', 36, y, { tiny: true, outline: false, color: INK });
      drawMiniBlob(pg, 42, y, c);
    });
    // the curdle warning, scrawled
    ptext(pg, 'X3=', 13, 152, { tiny: true, outline: false, color: '#c8323d' });
    drawMiniBlob(pg, 26, 151, MUD);
    // right gutter: the big tin with its warning label
    const rx = ox + board.w * CELL + 10;
    const rw = BW - rx - 4;
    if (rw > 50) {
      shelf(pg, rx, 84, rw);
      const tx = rx + ((rw - 36) >> 1);
      tin(pg, tx - 2, 46, 40, 38, ORANGE, { label: false });
      box(pg, tx + 1, 55, 35, 18, CREAM);
      ptext(pg, 'MIX AT', tx + 7, 57, { tiny: true, outline: false, color: INK });
      ptext(pg, 'OWN RISK', tx + 3, 64, { tiny: true, outline: false, color: '#c8323d' });
      tin(pg, tx - 13, 70, 10, 14, PURPLE, { label: false });
      tin(pg, tx + 40, 73, 8, 11, GREEN, { lid: false, label: false });
    }
    plank(pg, 268, BW, 32);
    // the board itself
    bl.clearRect(0, 0, BW, BH);
    const bw = board.w * CELL;
    const bh = board.h * CELL;
    trayFrame(bl, ox, oy, bw, bh);
    boardX = ox;
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      const [cx, cy] = cellXY(i);
      const x = ox + cx * CELL;
      const y = oy + cy * CELL;
      if (t === Tile.Void) {
        px(bl, x, y, INK, CELL, CELL);
        continue;
      }
      if (t === Tile.Wall) wallCell(bl, cx, cy, x, y);
      else floorCell(bl, board, cx, cy, x, y);
      if (t === Tile.Pit) pitCell(bl, x, y);
      if (t === Tile.Gate) gateCell(bl, x, y, board.gate[i]);
    }
  };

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
    landedAt.clear();
    fusedAt.clear();
    particles = [];
    hintDir = null;
    tipShown = 0;
    scene = 'playing';
    sceneTime = 0;
    layout();
    buildPlay();
    analyse();
  };

  const analyse = () => {
    analysis = null;
    const token = ++searchToken;
    search = { it: solveSteps(board, state, 120_000, 250), key: token };
  };

  const smudged = () => {
    scene = 'stuck';
    sceneTime = 0;
    sfx.sequence([330, 262, 196, 147], 0.1, { type: 'square', volume: 0.08 });
  };

  const runSearch = (budgetMs: number) => {
    if (!search) return;
    const t0 = performance.now();
    while (performance.now() - t0 < budgetMs) {
      const r = search.it.next();
      if (r.done) {
        if (search.key === searchToken) analysis = r.value;
        search = null;
        if (analysis && !analysis.path && !analysis.truncated && scene === 'playing' && !anim) smudged();
        return;
      }
    }
  };

  const doTilt = (dir: Dir) => {
    const r = tilt(board, state, dir);
    lastDir = dir;
    tiltAt = time;
    if (!r.changed) {
      sfx.tone({ freq: 98, duration: 0.05, type: 'square', volume: 0.06 });
      return;
    }
    history.push(state);
    const before = state;
    state = r.state;
    hintDir = null;
    const maxSteps = Math.max(1, ...r.moves.map((m) => m.steps));
    anim = { dir, before, moves: r.moves, t: 0, maxSteps, fx: new Set() };
    sfx.noise({ duration: Math.min(0.3, maxSteps * STEP_TIME + 0.04), filterFreq: 1400, filterTo: 380, volume: 0.05 });
    analyse();
  };

  const press = (label: string) => {
    pressed = { label, until: time + 0.12 };
  };

  const undo = () => {
    if (!history.length || anim) return;
    state = history.pop()!;
    if (scene === 'stuck') scene = 'playing';
    hintDir = null;
    dial++;
    press('UNDO');
    sfx.tone({ freq: 523, slideTo: 330, duration: 0.09, type: 'square', volume: 0.07 });
    analyse();
  };

  const restart = () => {
    startLevel(levelIndex);
    press('RESTART');
    sfx.sequence([262, 392], 0.05, { type: 'square', volume: 0.07 });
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
    stampsPlayed = 0;
    sfx.sequence([523, 659, 784, 1047], 0.07, { type: 'square', volume: 0.07 });
  };

  /** Eight-pixel paint splash. */
  const splash = (x: number, y: number, color: number, n = 8, speed = 70) => {
    const R = RAMP[color];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      const v = speed * (0.6 + ((i * 37) % 10) / 25);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.45 + (i % 3) * 0.08, color: R[i % 3 === 0 ? 3 : i % 2 ? 2 : 1], size: i % 3 === 0 ? 1 : 2 });
    }
  };

  const center = (i: number) => {
    const [x, y] = cellXY(i);
    return [ox + x * CELL + 12, oy + y * CELL + 12] as const;
  };

  const advanceAnim = (dt: number) => {
    if (!anim) return;
    anim.t += dt;
    const progress = anim.t / STEP_TIME;
    for (const m of anim.moves) {
      if (m.steps === 0 || anim.fx.has(m.id) || progress < m.steps) continue;
      anim.fx.add(m.id);
      const [cx, cy] = center(m.to);
      if (m.fate === 'fused') {
        splash(cx, cy + 4, m.newColor!);
        fusedAt.set(m.into!, time);
        if (m.newColor === MUD) sfx.tone({ freq: 110, slideTo: 55, duration: 0.3, type: 'sawtooth', volume: 0.1 });
        else {
          sfx.tone({ freq: NOTE[m.color], slideTo: NOTE[m.newColor!] * 1.5, duration: 0.1, type: 'square', volume: 0.07 });
          sfx.tone({ freq: NOTE[m.newColor!] * 1.5, duration: 0.12, type: 'triangle', volume: 0.12, delay: 0.08 });
        }
      } else if (m.fate === 'fell') {
        splash(cx, cy, STONE, 6, 40);
        sfx.tone({ freq: 330, slideTo: 70, duration: 0.25, type: 'square', volume: 0.07 });
      } else {
        landedAt.set(m.id, time);
        sfx.tone({ freq: (NOTE[m.color] ?? 300) / 2, duration: 0.04, type: 'triangle', volume: 0.12 });
        if (board.target[m.to] === m.color) sfx.tone({ freq: NOTE[m.color] * 2, duration: 0.12, type: 'square', volume: 0.05, delay: 0.03 });
      }
    }
    if (progress >= anim.maxSteps) {
      anim = null;
      if (isSolved(board, state)) onSolved();
      else if (analysis && !analysis.path && !analysis.truncated) smudged();
    }
  };

  // ---------- pointer (swipe / tap), in back-buffer pixels ----------
  let pointerStart: { x: number; y: number } | null = null;
  const toBuf = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * BW, y: ((e.clientY - r.top) / r.height) * BH };
  };
  const onPointerDown = (e: PointerEvent) => {
    canvas.focus();
    pointerStart = toBuf(e);
  };
  const onPointerUp = (e: PointerEvent) => {
    if (!pointerStart) return;
    const p = toBuf(e);
    const dx = p.x - pointerStart.x;
    const dy = p.y - pointerStart.y;
    pointerStart = null;
    if (Math.hypot(dx, dy) > 15 && scene === 'playing') {
      requestTilt(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? RIGHT : LEFT) : dy > 0 ? DOWN : UP);
      return;
    }
    tap(p.x, p.y);
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  const buttons = () => {
    const defs: Array<[string, string, number, () => void]> = [
      ['UNDO', 'U', RED, undo],
      ['RESTART', 'R', YELLOW, restart],
      ['HINT', 'H', BLUE, () => hint()],
      ['LEVELS', 'ESC', GREEN, () => toSelect()],
    ];
    const widths = defs.map(([l]) => textW(l) + 21);
    const gap = 22;
    let x = Math.round((BW - widths.reduce((a, b) => a + b, 0) - gap * 3) / 2);
    return defs.map(([label, key, color, act], i) => {
      const b = { label, key, color, act, x, w: widths[i] };
      x += widths[i] + gap;
      return b;
    });
  };

  const soundHit = (x: number, y: number) => x > BW - 70 && y > 280;
  const menuY = (i: number) => 150 + i * 22;

  const tap = (x: number, y: number) => {
    if (soundHit(x, y) && (scene === 'title' || scene === 'select')) return toggleSound();
    if (scene === 'title') {
      if (panel) {
        panel = null;
        return;
      }
      for (let i = 0; i < MENU.length; i++) {
        if (x > 258 && x < 400 && y > menuY(i) - 3 && y < menuY(i) + 17) {
          menuIdx = i;
          return confirm();
        }
      }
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
    if (y > 272) for (const b of buttons()) if (x > b.x && x < b.x + b.w) b.act();
  };

  const requestTilt = (d: Dir) => {
    if (anim) queued = d;
    else doTilt(d);
  };

  const hint = () => {
    if (scene !== 'playing' || anim) return;
    press('HINT');
    if (!analysis?.path?.length) {
      toast = search ? 'THINKING...' : 'NO HINT HERE';
      toastTimer = 1.2;
      return;
    }
    hintsUsed = true;
    hintDir = analysis.path[0];
    hintTimer = 0;
    sfx.sequence([880, 1175], 0.06, { type: 'square', volume: 0.06 });
  };

  const toSelect = () => {
    press('LEVELS');
    scene = 'select';
    sceneTime = 0;
    cursor = Math.min(levelIndex, save.unlocked - 1, TOTAL - 1);
    anim = null;
    search = null;
  };

  const toggleSound = () => {
    const m = sfx.toggleMuted();
    toast = m ? 'SOUND OFF' : 'SOUND ON';
    toastTimer = 1.2;
    if (!m) sfx.tone({ freq: 880, duration: 0.06, type: 'square', volume: 0.06 });
  };

  const blip = () => sfx.tone({ freq: 660, duration: 0.035, type: 'square', volume: 0.05 });

  const confirm = () => {
    if (scene === 'title') {
      if (panel) {
        panel = null;
        return;
      }
      const item = MENU[menuIdx];
      if (item === 'PLAY') {
        sfx.sequence([392, 523, 659], 0.06, { type: 'square', volume: 0.07 });
        scene = 'select';
        sceneTime = 0;
        cursor = Math.min(save.unlocked, TOTAL) - 1;
      } else if (item === 'HOW TO') {
        panel = 'howto';
        blip();
      } else if (item === 'CREDITS') {
        panel = 'credits';
        blip();
      } else {
        window.location.href = '../';
      }
    } else if (scene === 'select') {
      if (cursor < save.unlocked) startLevel(cursor);
    } else if (scene === 'cleared') {
      if (sceneTime < 0.35) return;
      if (levelIndex === TOTAL - 1) {
        scene = 'won';
        sceneTime = 0;
        sfx.sequence([523, 659, 784, 1047, 784, 1047, 1319], 0.1, { type: 'square', volume: 0.07 });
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
      if (toastTimer > 0) toastTimer -= dt;
      if (hintDir !== null) hintTimer += dt;
      if (keys.wasPressed('KeyM')) toggleSound();

      if (scene === 'title') {
        if (panel) {
          if (anyKey(CONFIRM) || keys.wasPressed('Escape')) {
            panel = null;
            blip();
          }
        } else {
          if (anyKey(TILT_KEYS[DOWN])) {
            menuIdx = (menuIdx + 1) % MENU.length;
            blip();
          }
          if (anyKey(TILT_KEYS[UP])) {
            menuIdx = (menuIdx + MENU.length - 1) % MENU.length;
            blip();
          }
          if (anyKey(CONFIRM)) confirm();
        }
      } else if (scene === 'select') {
        const cols = 10;
        const prev = cursor;
        if (anyKey(TILT_KEYS[RIGHT])) cursor = Math.min(TOTAL - 1, cursor + 1);
        if (anyKey(TILT_KEYS[LEFT])) cursor = Math.max(0, cursor - 1);
        if (anyKey(TILT_KEYS[DOWN])) cursor = Math.min(TOTAL - 1, cursor + cols);
        if (anyKey(TILT_KEYS[UP])) cursor = Math.max(0, cursor - cols);
        if (cursor !== prev) blip();
        if (anyKey(CONFIRM)) {
          if (cursor < save.unlocked) confirm();
          else sfx.tone({ freq: 110, duration: 0.08, type: 'square', volume: 0.07 });
        }
        if (keys.wasPressed('Escape')) {
          scene = 'title';
          sceneTime = 0;
          buildTitleBg();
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
        if (history.length > 0) tipShown += dt;
        runSearch(4);
      } else if (scene === 'cleared') {
        const due = Math.min(clearedStars, Math.floor((sceneTime - 0.3) / (10 / 60)) + 1);
        while (stampsPlayed < due) {
          stampsPlayed++;
          sfx.tone({ freq: 90, slideTo: 60, duration: 0.08, type: 'triangle', volume: 0.2 });
          sfx.tone({ freq: 1200 + stampsPlayed * 200, duration: 0.04, type: 'square', volume: 0.04, delay: 0.02 });
        }
        if (anyKey(CONFIRM)) confirm();
        if (keys.wasPressed('KeyR')) restart();
        if (keys.wasPressed('Escape')) toSelect();
      } else if (scene === 'won') {
        if (anyKey(CONFIRM) || keys.wasPressed('Escape')) confirm();
        if (Math.random() < 0.15) splash(Math.random() * BW, -4, [RED, YELLOW, BLUE, ORANGE, GREEN, PURPLE][Math.floor(Math.random() * 6)], 2, 20);
      }

      for (const p of particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
      }
      if (particles.length) particles = particles.filter((p) => p.life > 0 && p.y < BH);
      keys.endFrame();
    },
    render() {
      if (scene === 'title') drawTitle();
      else if (scene === 'select') drawSelect();
      else if (scene === 'won') drawWon();
      else drawPlay();
      for (const p of particles) px(g, Math.round(p.x), Math.round(p.y), p.color, p.size, p.size);
      if (toastTimer > 0) {
        const w = textW(toast) + 12;
        box(g, (BW - w) >> 1, 30, w, 13, WALL[0]);
        ptextC(g, toast, BW / 2, 33, { color: CREAM });
      }
      ctx.drawImage(buf, 0, 0, W, H);
    },
  });

  // ---------- drawing ----------
  const sf = () => Math.floor(time * 12);

  function drawTitle() {
    g.drawImage(titleBg, 0, 0);
    spider(g, 340, 80, spiderDrop(), time);
    g.drawImage(logo, 200 - (logo.width >> 1) + 4, 6);
    drawTitleTray();
    // menu
    MENU.forEach((s, i) => {
      const sel = i === menuIdx && !panel;
      const y = menuY(i);
      ptext(g, s, 272 + (sel ? 1 : 0), y, { scale: 2, color: sel ? GOLD : COOL });
      if (sel) drawDrop(g, 261, y + 2, Math.floor(time * 8) % 3);
    });
    const snd = sfx.isMuted ? 'SOUND: OFF' : 'SOUND: ON';
    ptext(g, snd, BW - textW(snd) - 6, 286, { color: CREAM });
    if (panel) drawPanel(panel);
  }

  /** The enamel tray on the title, tilted 1-in-8, three blobs sliding to the low corner. */
  const TT = { x: 30, y: 98, w: 216, h: 108 };
  const [trayFlat, tf] = layer(TT.w, TT.h);
  {
    const tb = { w: 9, h: 5, tiles: [2, 2, 1, 1, 3, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], gate: [] as number[] };
    for (let i = 0; i < 45; i++) {
      const cx = i % 9;
      const cy = (i - cx) / 9;
      const x = cx * CELL;
      const y = cy * CELL - 12;
      if (tb.tiles[i] === 2) wallCell(tf, cx, cy, x, y);
      else floorCell(tf, tb, cx, cy, x, y);
      if (tb.tiles[i] === 3) pitCell(tf, x, y);
    }
    gateCell(tf, 5 * CELL, 12, BLUE);
    drawPebble(tf, 22, 104);
  }
  function drawTitleTray() {
    const { x: TX, y: TY, w: TW, h: TH } = TT;
    const cyc = time % 4;
    const shudder = cyc < 0.1 ? 1 : 0;
    const slope = (i: number) => Math.floor(i / 8) + shudder;
    for (let i = -5; i < TW + 5; i++) {
      const y0 = TY + slope(i);
      px(g, TX + i + 3, y0 + TH + 5, INK, 1, 3);
      px(g, TX + i, y0 - 5, INK, 1, TH + 10);
    }
    for (let i = -4; i < TW + 4; i++) {
      const y0 = TY + slope(i);
      px(g, TX + i, y0 - 4, WOOD[2], 1, TH + 8);
      px(g, TX + i, y0 - 4, WOOD[3], 1, 1);
      px(g, TX + i, y0 + TH + 3, WOOD[0], 1, 1);
    }
    for (let i = 0; i < TW; i += 8) g.drawImage(trayFlat, i, 0, 8, TH, TX + i, TY + slope(i), 8, TH);
    for (const [i, j] of [[-3, -3], [TW + 1, -3], [-3, TH + 1], [TW + 1, TH + 1]]) px(g, TX + i, TY + slope(Math.max(0, Math.min(TW - 1, i))) + j, '#e8eef0');
    for (const [f, c, len] of [[0.2, RED, 4], [0.55, BLUE, 6], [0.8, YELLOW, 3]] as const) {
      const i = Math.round(TW * f);
      const y0 = TY + slope(i) + TH + 3;
      px(g, TX + i, y0, RAMP[c][1], 1, len);
      px(g, TX + i + 1, y0, RAMP[c][0], 1, len - 1);
    }
    ringCell(g, TX + 184, TY + slope(196) + 76, RED, Math.floor(time * 2) % 2 === 0, false);
    const creep = Math.min(6, Math.floor(cyc * 3));
    const bob = sf() % 2;
    const blobs: Array<[number, number, number, 'open' | 'alarm' | 'happy', number]> = [
      [BLUE, 70, 64, 'happy', 1],
      [RED, 116, 100, 'alarm', 2],
      [YELLOW, 160, 100, 'open', -2],
    ];
    for (const [c, bx, by, face, look] of blobs) {
      const x = TX + bx + creep;
      const y = TY + slope(bx + creep) + by - (c === BLUE ? bob : 0);
      for (let k = 1; k <= 3; k++) px(g, x - 18 - k * 6, y - 10 + (k % 2), RAMP[c][2], 3, 1);
      drawBigBlob(g, x, y, c, face, look, c === RED ? 32 : 30, c === YELLOW ? 25 : 26);
    }
  }

  function spiderDrop() {
    const t = time % 40;
    if (t < 30) return 0;
    if (t < 33) return (t - 30) / 3;
    if (t < 36) return 1;
    if (t < 37.5) return 1 - (t - 36) / 1.5;
    return 0;
  }

  function dim(a: number) {
    g.globalAlpha = a;
    px(g, 0, 0, INK, BW, BH);
    g.globalAlpha = 1;
  }

  function drawPanel(p: Panel) {
    dim(0.6);
    const x = 70;
    const y = 40;
    const w = 260;
    const h = 210;
    note(g, x, y, w, h, p === 'howto' ? BLUE : RED);
    if (p === 'howto') {
      ptextC(g, 'HOW TO PLAY', BW / 2, y + 8, { scale: 2, color: WARM });
      const lines = [
        'ARROWS OR WASD TILT THE TRAY.',
        'EVERY BLOB SLIDES TILL IT HITS',
        'SOMETHING. FILL EVERY RING WITH',
        'ITS OWN COLOUR, ALL AT ONCE.',
        '',
        'DIFFERENT PAINTS THAT BUMP MIX:',
      ];
      lines.forEach((l, i) => ptext(g, l, x + 12, y + 30 + i * 10, { outline: false, color: INK }));
      const sums: Array<[number, number, number]> = [[RED, YELLOW, ORANGE], [YELLOW, BLUE, GREEN], [RED, BLUE, PURPLE]];
      sums.forEach(([a, b, c], i) => {
        const sx = x + 20 + i * 80;
        const sy = y + 102;
        drawBlob(g, sx, sy, a, { eyes: 'none', frame: 'idle0' });
        ptext(g, '+', sx + 9, sy - 9, { outline: false, color: INK });
        drawBlob(g, sx + 22, sy, b, { eyes: 'none' });
        ptext(g, '=', sx + 31, sy - 9, { outline: false, color: INK });
        drawBlob(g, sx + 44, sy, c, { eyes: 'happy' });
      });
      const more = [
        'MIX A COLOUR TWICE: MUD. MUD IS',
        'USELESS. STONES NEVER MIX.',
        'PITS EAT ONE THING, GATES LET',
        'ONLY THEIR OWN COLOUR THROUGH.',
        'U UNDO  R RESTART  H HINT',
      ];
      more.forEach((l, i) => ptext(g, l, x + 12, y + 114 + i * 10, { outline: false, color: i === 4 ? '#2f5fd0' : INK }));
    } else {
      ptextC(g, 'CREDITS', BW / 2, y + 8, { scale: 2, color: WARM });
      const lines = [
        ['A GAME BY', STUDIO],
        ['PIXELS', 'EVERY ONE BY HAND'],
        ['PUZZLES', 'CHECKED BY A SOLVER'],
        ['SOUNDS', 'A LITTLE SQUARE WAVE'],
        ['THANKS', 'THE JAM JAR PEBBLES'],
      ];
      lines.forEach(([a, b], i) => {
        ptextC(g, a, BW / 2, y + 34 + i * 26, { tiny: true, outline: false, color: '#6f8296' });
        ptextC(g, b, BW / 2, y + 42 + i * 26, { outline: false, color: INK });
      });
      drawBlob(g, x + 30, y + h - 10, PURPLE, { eyes: 'happy', frame: sf() % 2 ? 'idle0' : 'idle1' });
      drawBlob(g, x + w - 30, y + h - 10, GREEN, { eyes: 'open', flip: true, look: [-1, 0] });
    }
    ptextC(g, 'ENTER: BACK', BW / 2, y + h - 14, { tiny: true, outline: false, color: '#6f8296' });
  }

  function selectPos(i: number) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    return [24 + col * 36, [96, 166, 236][row] - 26] as const;
  }
  function selectHit(x: number, y: number): number | null {
    for (let i = 0; i < TOTAL; i++) {
      const [bx, by] = selectPos(i);
      if (x > bx - 4 && x < bx + 26 && y > by - 14 && y < by + 28) return i;
    }
    return null;
  }

  function drawSelect() {
    g.drawImage(selectBg, 0, 0);
    ptextC(g, 'PICK A TIN', BW / 2, 8, { scale: 2, color: WARM });
    const st = totalStars();
    drawStar(g, BW - 62, 10, true);
    ptext(g, st + '/' + TOTAL * 3, BW - 52, 10, { color: CREAM });
    for (let i = 0; i < TOTAL; i++) {
      const [x, y0] = selectPos(i);
      const open = i < save.unlocked;
      const done = (save.stars[i] ?? 0) > 0;
      const sel = i === cursor;
      const y = y0 - (sel ? 1 : 0);
      const c = CHAPTER_COLOR(i);
      tin(g, x, y, 22, 26, c, { lid: !open || done, label: false, dusty: !open });
      box(g, x + 3, y + 9, 15, 9, open ? CREAM : '#c0c0c8');
      const n = String(i + 1).padStart(2, '0');
      ptext(g, n, x + 5, y + 11, { tiny: true, outline: false, color: open ? INK : '#5a5a66' });
      if (!open) {
        padlock(g, x + 7, y + 16);
        px(g, x + 2, y - 2, '#8a8a96', 3, 1);
        px(g, x + 14, y - 2, '#8a8a96', 2, 1);
      } else if (done) {
        const s = save.stars[i] ?? 0;
        for (let k = 0; k < 3; k++) drawStar(g, x - 1 + k * 8, y - 10, k < s, true);
      } else {
        px(g, x + 1, y + 2, RAMP[c][2], 4, 1);
      }
      if (sel) drawDrop(g, x + 8, y - 22, Math.floor(time * 8) % 3, c);
    }
    const lv = LEVELS[cursor];
    const info = cursor < save.unlocked ? String(cursor + 1).padStart(2, '0') + ' ' + lv.name.toUpperCase() + '  PAR ' + lv.par : 'LOCKED: CLEAR ' + String(cursor).padStart(2, '0') + ' FIRST';
    ptext(g, info, 8, 276, { color: cursor < save.unlocked ? GOLD : '#c0c0c8' });
    ptext(g, 'ARROWS PICK  ENTER PAINT  ESC BACK', 8, 290, { tiny: true, outline: false, color: WOOD[0] });
    const snd = sfx.isMuted ? 'SOUND: OFF' : 'SOUND: ON';
    ptext(g, snd, BW - textW(snd) - 6, 288, { color: CREAM });
  }

  function trayOffset(): [number, number] {
    const f = Math.floor((time - tiltAt) * 60);
    let k = 0;
    if (anim) k = f < 4 ? 1 : 2;
    else if (f < 4) k = 1;
    else if (f < 8) k = 2;
    else if (f < 10) k = 1;
    else if (f < 12) k = -1;
    return [DX[lastDir] * k, DY[lastDir] * k];
  }

  function drawBoardDynamic(dx: number, dy: number) {
    const bright = Math.floor(time * 2) % 2 === 0;
    const occupied = new Set(state.blobs.map((b) => b.at));
    for (let i = 0; i < board.tiles.length; i++) {
      const [cx, cy] = cellXY(i);
      const x = ox + cx * CELL + dx;
      const y = oy + cy * CELL + dy;
      if (board.tiles[i] === Tile.Pit) {
        const filled = state.filled.includes(i) && !(anim && !anim.before.filled.includes(i) && !anim.fx.has(fellInto(i)));
        if (filled) pluggedCell(g, x, y);
      }
      const tg = board.target[i];
      if (tg >= 0) {
        const done = !anim && occupied.has(i) && state.blobs.some((b) => b.at === i && b.color === tg);
        ringCell(g, x, y, tg, bright, done);
      }
    }
  }

  function fellInto(i: number): number {
    if (!anim) return -1;
    const m = anim.moves.find((mv) => mv.fate === 'fell' && mv.to === i);
    return m ? m.id : -1;
  }

  /** Where a resting blob is looking: a periodic glance at its nearest neighbour, otherwise along the last tilt. */
  function lookFor(id: number, at: number): [number, number] {
    const phase = (time + id * 1.37) % 3.2;
    if (phase < 1.1) {
      const [x, y] = cellXY(at);
      let best: [number, number] | null = null;
      let bd = Infinity;
      for (const o of state.blobs) {
        if (o.id === id) continue;
        const [ox2, oy2] = cellXY(o.at);
        const d = Math.abs(ox2 - x) + Math.abs(oy2 - y);
        if (d < bd) {
          bd = d;
          best = [Math.sign(ox2 - x), Math.sign(oy2 - y)];
        }
      }
      if (best) return best;
    }
    return [DX[lastDir], DY[lastDir] > 0 ? 1 : 0];
  }

  function restingFrame(id: number): { frame: Frame; eyes: Eyes } {
    const fz = fusedAt.get(id);
    if (fz !== undefined && time - fz < 0.34) return { frame: Math.floor((time - fz) * 12) % 2 ? 'fuse1' : 'fuse0', eyes: 'blink' };
    const ld = landedAt.get(id);
    if (ld !== undefined && time - ld < 0.17) return { frame: 'squash', eyes: 'blink' };
    const tick = Math.floor((time + id * 0.41) * 2);
    const blink = (time + id * 0.83) % 3.7 < 0.12;
    return { frame: tick % 2 ? 'idle1' : 'idle0', eyes: blink ? 'blink' : 'open' };
  }

  function drawOneBlob(color: number, x: number, y: number, frame: Frame, eyes: Eyes, look: [number, number], flip: boolean, id: number) {
    if (color === STONE) {
      drawPebble(g, x, y);
      return;
    }
    const e: Eyes = color === MUD ? (eyes === 'open' ? 'sulk' : eyes) : eyes;
    drawBlob(g, x, y, color, { frame, eyes: e, look, flip });
    if (color === MUD) drawFly(g, x, y - 12, time, id);
  }

  function drawBlobs(dx: number, dy: number) {
    if (anim) {
      const progress = anim.t / STEP_TIME;
      const colorNow = new Map<number, number>();
      for (const b of anim.before.blobs) colorNow.set(b.id, b.color);
      for (const m of anim.moves) if (m.fate === 'fused' && anim.fx.has(m.id)) colorNow.set(m.into!, m.newColor!);
      const list = [...anim.moves].sort((a, b) => a.from - b.from);
      const horiz = anim.dir === LEFT || anim.dir === RIGHT;
      for (const m of list) {
        const [fx, fy] = center(m.from);
        const d = Math.min(m.steps, progress);
        const moving = d < m.steps;
        if (m.fate !== 'rest' && !moving) continue;
        const x = Math.round(fx + DX[anim.dir] * d * CELL) + dx;
        const y = Math.round(fy + DY[anim.dir] * d * CELL) + 10 + dy;
        const color = colorNow.get(m.id) ?? m.color;
        if (m.fate === 'fell' && m.steps - d < 0.5) {
          // the last half-cell: drop into the hole, only the top shows
          const sink = Math.round((0.5 - (m.steps - d)) * 24);
          g.save();
          g.beginPath();
          g.rect(x - 9, y - 16, 18, 16 - Math.min(14, sink));
          g.clip();
          drawOneBlob(color, x, y + sink, 'stretchV', 'alarm', [0, 1], false, m.id);
          g.restore();
          continue;
        }
        const frame: Frame = !moving ? (anim.fx.has(m.id) ? 'squash' : 'idle0') : horiz ? 'stretchH' : 'stretchV';
        if (moving) {
          for (let k = 1; k <= 2; k++) {
            const sx = x - DX[anim.dir] * (8 + k * 4);
            const sy = y - 6 - DY[anim.dir] * (6 + k * 4);
            px(g, sx, sy - (horiz ? k * 2 : 0), RAMP[color][2], horiz ? 3 : 1, horiz ? 1 : 3);
          }
        }
        drawOneBlob(color, x, y, frame, moving ? 'open' : 'blink', [DX[anim.dir], DY[anim.dir]], anim.dir === LEFT, m.id);
      }
      return;
    }
    const sorted = [...state.blobs].sort((a, b) => a.at - b.at);
    for (const b of sorted) {
      const [x, y] = center(b.at);
      const onRing = board.target[b.at] === b.color;
      const r = restingFrame(b.id);
      const look = lookFor(b.id, b.at);
      drawOneBlob(b.color, x + dx, y + 10 + dy, r.frame, onRing && r.eyes === 'open' ? 'happy' : r.eyes, look, look[0] < 0, b.id);
    }
  }

  function drawHud() {
    const lv = LEVELS[levelIndex];
    ptext(g, 'LEVEL ' + String(levelIndex + 1).padStart(2, '0'), 7, 5, { scale: 2, color: GOLD });
    ptext(g, lv.name.toUpperCase(), 8, 23, { color: COOL });
    const mx = BW - 128;
    ptext(g, 'MOVES ' + String(history.length).padStart(2, '0'), mx, 5, { color: CREAM });
    ptext(g, 'PAR   ' + String(lv.par).padStart(2, '0'), mx, 16, { color: '#8ac0ff' });
    const preview = starsFor(history.length, lv.par);
    for (let k = 0; k < 3; k++) drawStar(g, BW - 34 + k * 10 - 4, 8, k < preview);
    for (const b of buttons()) {
      woodButton(g, b.x, 277, b.w, b.label, b.key, b.color, pressed !== null && pressed.label === b.label && time < pressed.until);
    }
  }

  function drawTip() {
    const lv = LEVELS[levelIndex];
    if (!lv.tip || tipShown > 0.35 || scene !== 'playing') return;
    const rx = ox + board.w * CELL + 10;
    const w = BW - rx - 6;
    const narrow = w < 60;
    const nw = narrow ? 200 : w;
    const lines = wrap(lv.tip.toUpperCase(), nw - 8, { tiny: true });
    const h = lines.length * 7 + 9;
    const x = narrow ? (BW - nw) >> 1 : rx + 1;
    const y = narrow ? 268 - h - 2 : 102;
    note(g, x, y, nw, h, BLUE);
    lines.forEach((l, i) => ptext(g, l, x + 4, y + 5 + i * 7, { tiny: true, outline: false, color: INK }));
  }

  function drawPlay() {
    g.drawImage(playBg, 0, 0);
    radiator(g, 12, 212, Math.max(3, Math.min(5, Math.floor((ox - 30) / 8))), dial);
    spider(g, BW - 18, 30, spiderDrop(), time);
    const [dx, dy] = trayOffset();
    g.drawImage(boardLayer, dx, dy);
    drawBoardDynamic(dx, dy);
    drawBlobs(dx, dy);
    drawHud();
    drawTip();

    if (hintDir !== null && scene === 'playing' && Math.floor(hintTimer * 6) % 2 === 0) {
      const bw = board.w * CELL;
      const bh = board.h * CELL;
      const cx = ox + bw / 2 + DX[hintDir] * (bw / 2 + 14);
      const cy = oy + bh / 2 + DY[hintDir] * (bh / 2 + 14);
      arrow(Math.round(cx), Math.round(cy), hintDir);
    }

    if (scene === 'stuck') {
      const k = Math.min(1, sceneTime * 4);
      const ease = 1 - (1 - k) * (1 - k);
      const x = Math.round((1 - ease) * BW);
      dim(Math.min(0.5, sceneTime * 2));
      hazard(g, x, 110, BW, 8, Math.floor(time * 20));
      px(g, x, 118, INK, BW, 46);
      px(g, x, 119, WALL[0], BW, 44);
      hazard(g, x, 164, BW, 8, -Math.floor(time * 20));
      ptextC(g, 'SMUDGED!', x + BW / 2, 124, { scale: 3, color: WARM });
      ptextC(g, 'NO TILT CAN FINISH THIS CANVAS NOW', x + BW / 2, 150, { color: COOL });
      ptextC(g, 'U UNDO   R RESTART   ESC LEVELS', x + BW / 2, 180, { color: CREAM });
    }
    if (scene === 'cleared') drawCleared();
  }

  function drawCleared() {
    const lv = LEVELS[levelIndex];
    // the paint dries: a shine sweeps the tray in two-pixel steps
    const bw = board.w * CELL;
    const bh = board.h * CELL;
    const sweep = Math.floor(sceneTime * 60 / 2) * 2 * 8 - bh;
    if (sweep < bw + bh) {
      g.save();
      g.beginPath();
      g.rect(ox, oy, bw, bh);
      g.clip();
      for (let j = 0; j < bh; j++) {
        px(g, ox + sweep - j, oy + j, '#ffffff', 4, 1);
        px(g, ox + sweep - j + 7, oy + j, '#ffffff', 2, 1);
      }
      g.restore();
    }
    if (sceneTime < 0.25) return;
    dim(0.55);
    const w = 236;
    const h = 128;
    const x = (BW - w) >> 1;
    const y = 76;
    // a stretched canvas on its wooden frame
    px(g, x - 4, y - 4, INK, w + 8, h + 8);
    px(g, x - 3, y - 3, WOOD[2], w + 6, h + 6);
    px(g, x - 3, y - 3, WOOD[3], w + 6, 1);
    px(g, x - 3, y + h + 2, WOOD[0], w + 6, 1);
    px(g, x - 1, y - 1, INK, w + 2, h + 2);
    px(g, x, y, CREAM, w, h);
    px(g, x, y + h - 2, '#e8dcc0', w, 2);
    const final = levelIndex === TOTAL - 1;
    ptextC(g, final ? 'MASTERPIECE!' : 'CANVAS ' + String(levelIndex + 1).padStart(2, '0') + ' DONE', BW / 2, y + 10, { scale: 2, color: WARM });
    for (let i = 0; i < 3; i++) {
      const at = 0.3 + i * (10 / 60);
      const sx = BW / 2 - 7 + (i - 1) * 26;
      const sy = y + 34;
      const on = i < clearedStars && sceneTime >= at;
      const big = on && sceneTime < at + 2 / 60;
      bigStar(sx - (big ? 2 : 0), sy - (big ? 2 : 0), on, big ? 3 : 2);
    }
    ptextC(g, 'MOVES ' + history.length + '   PAR ' + lv.par, BW / 2, y + 60, { outline: false, color: INK });
    const tags = [hintsUsed ? 'HINT USED' : '', newBest ? 'NEW BEST!' : ''].filter(Boolean).join('  ');
    if (tags) ptextC(g, tags, BW / 2, y + 72, { outline: false, color: '#c8323d' });
    ptextC(g, (final ? 'ENTER FINALE' : 'ENTER NEXT') + '  R REPLAY  ESC LEVELS', BW / 2, y + 108, { tiny: true, outline: false, color: '#6f8296' });
    drawBlob(g, x + 18, y + h - 6, RED, { eyes: 'happy', frame: sf() % 2 ? 'idle1' : 'idle0' });
    drawBlob(g, x + w - 18, y + h - 6, BLUE, { eyes: 'happy', flip: true, frame: sf() % 2 ? 'idle0' : 'idle1' });
  }

  function bigStar(x: number, y: number, on: boolean, s: number) {
    const rows = ['...o...', '..oyo..', 'ooyyyoo', 'oyyyyyo', '.oyyyo.', '.oyoyo.', '.o.o.o.'];
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (ch === '.') return;
      px(g, x + i * s, y + j * s, ch === 'o' ? INK : on ? (j < 3 && i < 4 ? '#fff4a0' : '#ffd84a') : '#aab8c6', s, s);
    }));
  }

  function arrow(x: number, y: number, d: Dir) {
    const up = ['....o....', '...oyo...', '..oyyyo..', '.oyyyyyo.', 'oooyyyooo', '..oyyyo..', '..oyyyo..', '..ooooo..'];
    for (let j = 0; j < up.length; j++) {
      for (let i = 0; i < 9; i++) {
        const ch = up[j][i];
        if (ch === '.') continue;
        const c = ch === 'o' ? INK : '#ffd84a';
        const [ax, ay] = d === UP ? [i - 4, j - 4] : d === DOWN ? [i - 4, 3 - j] : d === LEFT ? [j - 4, i - 4] : [3 - j, i - 4];
        px(g, x + ax, y + ay, c);
      }
    }
  }

  function drawWon() {
    g.drawImage(wallBg, 0, 0);
    plank(g, 268, BW, 32);
    radiator(g, 12, 222, 5, dial);
    tin(g, 352, 246, 18, 22, PURPLE, { lid: false });
    tin(g, 330, 252, 14, 16, ORANGE);
    ptextC(g, 'GALLERY', BW / 2, 14, { scale: 3, color: COOL });
    ptextC(g, 'COMPLETE!', BW / 2, 42, { scale: 3, color: WARM });
    const cols = [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE];
    for (let i = 0; i < 6; i++) {
      const fx = 34 + i * 58;
      const fy = 78 + (i % 2) * 3;
      px(g, fx + 20, fy - 8, INK, 2, 2);
      px(g, fx + 14, fy - 6, INK, 1, 1);
      px(g, fx + 25, fy - 6, INK, 1, 1);
      px(g, fx, fy, INK, 40, 44);
      px(g, fx + 1, fy + 1, WOOD[3], 38, 42);
      px(g, fx + 3, fy + 3, WOOD[1], 34, 38);
      px(g, fx + 4, fy + 4, CREAM, 32, 36);
      for (let k = 0; k < 6; k++) {
        px(g, fx + 20 - k, fy - 6 + k, '#8a8a96');
        px(g, fx + 21 + k, fy - 6 + k, '#8a8a96');
      }
      const hop = (sf() + i) % 4 === 0 ? 1 : 0;
      drawBlob(g, fx + 20, fy + 34 - hop, cols[i], { eyes: 'happy', frame: hop ? 'idle1' : 'idle0', flip: i > 2 });
    }
    drawStar(g, BW / 2 - 40, 140, true);
    ptext(g, totalStars() + ' / ' + TOTAL * 3 + ' STARS', BW / 2 - 28, 140, { color: GOLD });
    ptextC(g, totalStars() < TOTAL * 3 ? 'BEAT PAR EVERYWHERE FOR EVERY STAR' : 'EVERY STAR. NOT ONE SMUDGE.', BW / 2, 158, { color: CREAM });
    ptextC(g, 'ENTER: BACK TO THE SHELVES', BW / 2, 282, { color: CREAM });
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
  void boardX;
  void GREEN;
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
