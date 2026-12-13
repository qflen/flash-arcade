import { Keyboard } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import {
  COLS,
  ENEMIES,
  MAP_H,
  MAP_W,
  MAPS,
  ROWS,
  START_LIVES,
  TILE,
  TOTAL_WAVES,
  TOWER_ORDER,
  TOWERS,
  WAVES,
  type EnemyKind,
  type Targeting,
  type TowerKind,
} from './data';
import { STEP, World, type Point, type Tower } from './sim';
import { Bot, STRATEGIES } from './bot';
import {
  HALO,
  LANTERN,
  MURK,
  drawCat,
  drawEnemy,
  drawEnemyShape,
  drawGreatLantern,
  drawScarecrowHead,
  drawTower,
  drawTowerGlow,
  drawWater,
  paintBackground,
  towerGlowColor,
  type MapArt,
} from './render';
import { INK, blobPts, chain, ink, light, makeCanvas, mix, pathOf, rng } from './paint';
import {
  BRASS,
  PARCH,
  SERIF,
  bellIcon,
  bolt,
  brassCorner,
  brassDisc,
  brassFrame,
  carve,
  carvedWidth,
  chisel,
  coinPile,
  hornIcon,
  hourglass,
  inkText,
  padlock,
  parchment,
  plaque,
  scroll,
  shield,
  stamp,
  star,
  stoneSlab,
  waxSeal,
  woodBoard,
  wrapLines,
} from './ui';
import { FLAVOUR, SPOTS, drawTitleLive, paintRegionMap, paintTitle, paintTowerBook, sealMark, type TitleArt } from './screens';

const SLUG = 'lantern-watch';
const W = 960;
const H = 600;
const PX = MAP_W;
const PW = W - MAP_W;
/** Night tint: #2a2850 at about 40% multiply. */
const TINT = '#aba9c0';
const MURK_P = '#120d1e';

type Scene = 'title' | 'select' | 'towers' | 'playing' | 'paused' | 'won' | 'lost';

interface Save {
  unlocked: number;
  stars: number[];
  best: number[];
  speed: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  text?: string;
  gravity: number;
}

interface Effect {
  kind: 'prism' | 'sunstone' | 'firefly' | 'pulse' | 'splash';
  points: Point[];
  r: number;
  life: number;
  max: number;
}

interface Button {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Banner {
  text: string;
  sub: string;
  t: number;
  color: string;
}

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Lantern Watch, a tower defense game');
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;

  const keys = new Keyboard();
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, stars: [0, 0, 0], best: [0, 0, 0], speed: 1 });
  const save = store.load();
  if (!Array.isArray(save.stars) || save.stars.length !== MAPS.length) save.stars = [0, 0, 0];
  if (!Array.isArray(save.best) || save.best.length !== MAPS.length) save.best = [0, 0, 0];
  save.unlocked = Math.max(1, Math.min(MAPS.length, Math.floor(save.unlocked) || 1));
  save.speed = [1, 2, 3].includes(save.speed) ? save.speed : 1;

  const params = new URLSearchParams(location.search);
  const autoplayParam = params.get('autoplay');
  const autoplay = autoplayParam !== null;

  let scene: Scene = 'title';
  let sceneTime = 0;
  let time = 0;
  let mapChoice = Math.min(save.unlocked, MAPS.length) - 1;
  let world: World | null = null;
  let bg: MapArt | null = null;
  let bot: Bot | null = null;
  let cursor: [number, number] = [9, 5];
  let buildKind: TowerKind | null = null;
  let selected: Tower | null = null;
  let hoverShop: TowerKind | null = null;
  let mouseOnMap = false;
  let speed = save.speed;
  let particles: Particle[] = [];
  let effects: Effect[] = [];
  let banners: Banner[] = [];
  let shake = 0;
  let endTimer = 0;
  let lastBest = 0;
  let newBest = false;
  let buttons: Button[] = [];
  let hint = '';
  let hintTime = 0;
  let frameMs = 0;
  let titleArt: TitleArt | null = null;
  let titlePost: HTMLCanvasElement | null = null;
  let regionArt: HTMLCanvasElement | null = null;
  let bookArt: HTMLCanvasElement | null = null;
  let panelArt: HTMLCanvasElement | null = null;
  let hoverId = '';
  const swings = new Map<string, number>();
  let footprints: { x: number; y: number; a: number; t: number }[] = [];
  let stains: { x: number; y: number; r: number; seed: number; t: number }[] = [];
  let footTimer = 0;
  let shutter = 0;
  let scareTurn = 0;
  let botTicks = 0;
  const repeat = { dir: '', held: 0 };
  const lastSound = new Map<string, number>();

  const dark = document.createElement('canvas');
  dark.width = MAP_W;
  dark.height = MAP_H;
  const dctx = dark.getContext('2d')!;
  const whiteTex = (() => {
    const c = makeCanvas(128, 128);
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.75)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    return c;
  })();
  const stainSprites: HTMLCanvasElement[] = [];
  const stainSprite = (i: number) => {
    if (!stainSprites[i]) {
      const c = makeCanvas(64, 64);
      const g = c.getContext('2d')!;
      const r = rng(900 + i);
      g.fillStyle = MURK_P;
      g.fill(pathOf(blobPts(32, 32, 14, 11, 910 + i, 0.3, 18)));
      for (let k = 0; k < 9; k++) {
        const a = r() * Math.PI * 2;
        const d = 16 + r() * 13;
        g.beginPath();
        g.arc(32 + Math.cos(a) * d, 32 + Math.sin(a) * d * 0.8, 1.2 + r() * 2.6, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(58,47,106,0.8)';
      g.beginPath();
      g.ellipse(27, 28, 5, 2, -0.4, 0, Math.PI * 2);
      g.fill();
      stainSprites[i] = c;
    }
    return stainSprites[i];
  };

  // ---------- audio ----------
  const play = (name: string, gap = 0.05): boolean => {
    const last = lastSound.get(name) ?? -1;
    if (time - last < gap) return false;
    lastSound.set(name, time);
    return true;
  };
  const sound = {
    fire(kind: TowerKind) {
      switch (kind) {
        case 'wick':
          if (play('wick', 0.07)) sfx.tone({ freq: 880, slideTo: 620, duration: 0.06, type: 'triangle', volume: 0.05 });
          break;
        case 'firefly':
          if (play('firefly', 0.11)) sfx.tone({ freq: 1500 + Math.random() * 300, duration: 0.025, type: 'sine', volume: 0.025 });
          break;
        case 'bell':
          if (play('bell', 0.25)) {
            sfx.tone({ freq: 1046, duration: 0.6, type: 'sine', volume: 0.07, release: 0.55 });
            sfx.tone({ freq: 1568, duration: 0.4, type: 'sine', volume: 0.03, release: 0.35 });
          }
          break;
        case 'kite':
          if (play('kite', 0.12)) sfx.noise({ duration: 0.18, filterFreq: 1400, filterTo: 300, volume: 0.06 });
          break;
        case 'prism':
          if (play('prism', 0.1)) sfx.tone({ freq: 1100, slideTo: 2300, duration: 0.12, type: 'sine', volume: 0.05 });
          break;
        case 'sunstone':
          if (play('sun', 0.15)) sfx.tone({ freq: 260, slideTo: 1600, duration: 0.22, type: 'sawtooth', volume: 0.04 });
          break;
      }
    },
    splash() {
      if (play('splash', 0.08)) sfx.noise({ duration: 0.3, filterFreq: 900, filterTo: 120, volume: 0.1 });
    },
    kill(boss: boolean) {
      if (boss) {
        sfx.noise({ duration: 0.8, filterFreq: 1500, filterTo: 60, volume: 0.25 });
        sfx.sequence([392, 523, 784], 0.09, { type: 'triangle', volume: 0.1 });
      } else if (play('kill', 0.04)) {
        sfx.tone({ freq: 520, slideTo: 140, duration: 0.08, type: 'square', volume: 0.035 });
      }
    },
    leak() {
      if (play('leak', 0.12)) sfx.tone({ freq: 180, slideTo: 55, duration: 0.45, type: 'sawtooth', volume: 0.14 });
    },
    build() {
      sfx.noise({ duration: 0.09, filterFreq: 500, filterTo: 120, volume: 0.22 });
      sfx.tone({ freq: 110, slideTo: 70, duration: 0.12, type: 'triangle', volume: 0.16 });
      sfx.noise({ duration: 0.06, filterFreq: 700, filterTo: 160, volume: 0.15, delay: 0.11 });
    },
    upgrade() {
      for (let i = 0; i < 3; i++) {
        sfx.tone({ freq: 1760 + i * 220, duration: 0.18, type: 'sine', volume: 0.05, release: 0.16, delay: i * 0.09 });
        sfx.tone({ freq: 4800 + i * 300, duration: 0.05, type: 'triangle', volume: 0.02, delay: i * 0.09 });
        sfx.noise({ duration: 0.03, filterFreq: 4000, volume: 0.06, delay: i * 0.09 });
      }
    },
    sell() {
      [0, 0.05, 0.11, 0.15].forEach((d, i) => sfx.tone({ freq: 2400 + i * 330, duration: 0.07, type: 'sine', volume: 0.04, delay: d }));
    },
    error() {
      if (play('err', 0.15)) sfx.tone({ freq: 140, duration: 0.12, type: 'square', volume: 0.06 });
    },
    click() {
      sfx.noise({ duration: 0.035, filterFreq: 1800, filterTo: 600, volume: 0.12 });
      sfx.tone({ freq: 240, duration: 0.04, type: 'triangle', volume: 0.07 });
    },
    creak() {
      if (play('creak', 0.25)) sfx.tone({ freq: 150, slideTo: 210, duration: 0.18, type: 'sawtooth', volume: 0.015 });
    },
    /** A small hand bell: a few inharmonic partials with a long ring. */
    handBell() {
      const f = 880;
      for (const [m, v, d] of [[1, 0.09, 0.9], [2.76, 0.04, 0.6], [5.4, 0.02, 0.35], [8.93, 0.01, 0.2]] as [number, number, number][]) {
        sfx.tone({ freq: f * m, duration: d, type: 'sine', volume: v, release: d * 0.95 });
        sfx.tone({ freq: f * m * 1.003, duration: d, type: 'sine', volume: v * 0.6, release: d * 0.95, delay: 0.16 });
      }
    },
    clank(i: number) {
      sfx.noise({ duration: 0.05, filterFreq: 3000, filterTo: 800, volume: 0.2 });
      sfx.tone({ freq: 1320 + i * 180, duration: 0.4, type: 'sine', volume: 0.07, release: 0.38 });
      sfx.tone({ freq: (1320 + i * 180) * 2.4, duration: 0.2, type: 'sine', volume: 0.025, release: 0.18 });
    },
    waveStart() {
      sfx.tone({ freq: 147, duration: 0.5, type: 'sawtooth', volume: 0.05, attack: 0.08 });
      sfx.tone({ freq: 220, duration: 0.7, type: 'triangle', volume: 0.08, attack: 0.08, delay: 0.35 });
      sfx.tone({ freq: 221.5, duration: 0.7, type: 'sawtooth', volume: 0.025, attack: 0.1, delay: 0.35 });
    },
    waveClear() {
      sfx.sequence([659, 784, 988], 0.11, { type: 'sine', volume: 0.07 });
    },
    win() {
      sfx.sequence([523, 659, 784, 1046, 0, 784, 1046, 1318], 0.13, { type: 'triangle', volume: 0.09 });
    },
    lose() {
      for (const [m, v] of [[1, 0.12], [2.4, 0.05], [3.9, 0.025]] as [number, number][]) sfx.tone({ freq: 98 * m, duration: 2.2, type: 'sine', volume: v, release: 2.1 });
      sfx.sequence([392, 330, 262, 196], 0.32, { type: 'triangle', volume: 0.05 });
    },
  };

  // ---------- helpers ----------
  const setScene = (next: Scene) => {
    scene = next;
    sceneTime = 0;
  };

  const flashHint = (text: string) => {
    hint = text;
    hintTime = 2.2;
  };

  const startMap = (index: number) => {
    world = new World(index);
    bg = paintBackground(world);
    bot = autoplay ? new Bot(world, STRATEGIES.balanced) : null;
    cursor = defaultCursor(world);
    buildKind = null;
    selected = null;
    particles = [];
    effects = [];
    banners = [];
    footprints = [];
    stains = [];
    shutter = 0;
    scareTurn = 0;
    endTimer = 0;
    newBest = false;
    lastBest = save.best[index] ?? 0;
    setScene('playing');
    banners.push({ text: MAPS[index].name, sub: 'Build with 1-6, then blow the horn (N) for the first wave', t: 3.2, color: '#3a2414' });
  };

  const defaultCursor = (w: World): [number, number] => {
    for (const [c, r] of [[9, 5], [8, 5], [9, 9], [6, 5], [10, 5]] as [number, number][]) if (w.canBuild(c, r)) return [c, r];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (w.canBuild(c, r)) return [c, r];
    return [0, 0];
  };

  // ---------- actions ----------
  const tryBuild = () => {
    if (!world || !buildKind) return;
    const [c, r] = cursor;
    const existing = world.towerAt(c, r);
    if (existing) {
      selected = existing;
      buildKind = null;
      sound.click();
      return;
    }
    if (!world.canBuild(c, r)) {
      sound.error();
      flashHint(world.grid[r][c] === 1 ? 'The road must stay open.' : 'Cannot build there.');
      return;
    }
    const cost = TOWERS[buildKind].levels[0].cost;
    if (world.gold < cost) {
      sound.error();
      flashHint(`Need ${cost - world.gold} more gold.`);
      return;
    }
    const t = world.build(buildKind, c, r);
    if (t) {
      sound.build();
      burst(t.x, t.y + 6, '#d8c7a0', 12, 60);
      if (world.gold < cost) buildKind = null;
    }
  };

  const tryUpgrade = (t: Tower | null) => {
    if (!world || !t) return;
    const cost = world.upgradeCost(t);
    if (cost === null) {
      flashHint('Already at max level.');
      sound.error();
      return;
    }
    if (!world.upgrade(t)) {
      flashHint(`Need ${cost - world.gold} more gold.`);
      sound.error();
      return;
    }
    sound.upgrade();
    burst(t.x, t.y - 10, '#ffcf5a', 22, 110);
  };

  const trySell = (t: Tower | null) => {
    if (!world || !t) return;
    const value = world.sell(t);
    if (selected === t) selected = null;
    sound.sell();
    floatText(t.x, t.y - 20, `+${value}`, '#f6d880');
    burst(t.x, t.y, '#a89a80', 14, 80);
  };

  const cycleTargeting = (t: Tower | null) => {
    if (!t || t.kind === 'bell') return;
    const order: Targeting[] = ['first', 'strong', 'last'];
    t.targeting = order[(order.indexOf(t.targeting) + 1) % order.length];
    sound.click();
  };

  const callWave = () => {
    if (!world) return;
    if (!world.callWave()) {
      if (world.wave >= TOTAL_WAVES) flashHint('That was the last wave. Hold the line!');
      else flashHint('Wait until this wave has fully arrived.');
      sound.error();
    }
  };

  const cycleSpeed = () => {
    speed = speed >= 3 ? 1 : speed + 1;
    save.speed = speed;
    if (!autoplay) store.save(save);
    sound.click();
  };

  const chooseKind = (kind: TowerKind) => {
    if (!world) return;
    if (buildKind === kind) {
      buildKind = null;
      return;
    }
    buildKind = kind;
    selected = null;
    sound.click();
    if (world.gold < TOWERS[kind].levels[0].cost) flashHint(`${TOWERS[kind].name} costs ${TOWERS[kind].levels[0].cost} gold.`);
  };

  const finishMap = (won: boolean) => {
    if (!world) return;
    const i = world.mapIndex;
    if (won) {
      const stars = world.stars();
      newBest = world.score > lastBest;
      if (!autoplay) {
        save.stars[i] = Math.max(save.stars[i] ?? 0, stars);
        save.best[i] = Math.max(save.best[i] ?? 0, world.score);
        save.unlocked = Math.max(save.unlocked, Math.min(MAPS.length, i + 2));
        store.save(save);
      }
      mapChoice = Math.min(MAPS.length - 1, i + 1);
      sound.win();
      for (let k = 0; k < 6; k++) fireworks(120 + Math.random() * 520, 80 + Math.random() * 220);
      setScene('won');
    } else {
      if (!autoplay && world.score > (save.best[i] ?? 0)) {
        save.best[i] = world.score;
        store.save(save);
      }
      sound.lose();
      setScene('lost');
    }
  };

  // ---------- particles & effects ----------
  const burst = (x: number, y: number, color: string, n: number, speedPx: number) => {
    for (let i = 0; i < n && particles.length < 500; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speedPx * (0.3 + Math.random() * 0.7);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0, max: 0.4 + Math.random() * 0.4, color, size: 1.5 + Math.random() * 2.5, gravity: 120 });
    }
  };
  const floatText = (x: number, y: number, text: string, color: string) => {
    particles.push({ x, y, vx: 0, vy: -28, life: 0, max: 0.9, color, size: 14, text, gravity: 0 });
  };
  const fireworks = (x: number, y: number) => {
    const colors = ['#ffcf5a', '#ffe9a8', '#ff9a5a', '#fff4d0'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const v = 80 + Math.random() * 60;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1 + Math.random() * 0.6, color, size: 2 + Math.random() * 2, gravity: 50 });
    }
  };

  const consumeEvents = () => {
    if (!world) return;
    for (const e of world.events) {
      switch (e.type) {
        case 'fire':
          sound.fire(e.tower);
          break;
        case 'beam':
          effects.push({ kind: e.kind, points: e.points, r: 0, life: 0, max: e.kind === 'sunstone' ? 0.35 : e.kind === 'prism' ? 0.22 : 0.08 });
          if (e.kind === 'sunstone') burst(e.points[1].x, e.points[1].y, '#fff0a0', 10, 120);
          break;
        case 'pulse':
          effects.push({ kind: 'pulse', points: [{ x: e.x, y: e.y }], r: e.r, life: 0, max: 0.5 });
          break;
        case 'splash':
          effects.push({ kind: 'splash', points: [{ x: e.x, y: e.y }], r: e.r, life: 0, max: 0.4 });
          burst(e.x, e.y, '#ff9a5a', 14, 120);
          sound.splash();
          break;
        case 'hit':
          if (particles.length < 400) burst(e.x, e.y, e.color, 3, 50);
          break;
        case 'kill': {
          const boss = !!ENEMIES[e.kind].boss;
          burst(e.x, e.y, MURK_P, boss ? 60 : 10, boss ? 200 : 90);
          burst(e.x, e.y, '#8a7ad8', boss ? 30 : 4, boss ? 160 : 70);
          floatText(e.x, e.y - 10, `+${e.bounty}`, '#f6d880');
          if (stains.length < 80) stains.push({ x: e.x, y: e.y + 4, r: ENEMIES[e.kind].radius * (boss ? 1.6 : 1.2), seed: Math.floor(Math.random() * 6), t: 10 });
          if (boss) {
            shake = 0.5;
            banners.push({ text: `${ENEMIES[e.kind].name} dispelled!`, sub: `+${e.bounty} gold`, t: 2.2, color: '#8a1a10' });
          }
          sound.kill(boss);
          break;
        }
        case 'leak':
          shake = Math.min(0.6, shake + 0.25 + e.lives * 0.03);
          sound.leak();
          if (world) {
            burst(world.lantern.x, world.lantern.y - 10, MURK_P, 16, 110);
            floatText(world.lantern.x, world.lantern.y - 50, `-${e.lives}`, '#ff8a6a');
          }
          break;
        case 'waveStart': {
          sound.waveStart();
          const boss = WAVES[e.wave - 1].some((g) => ENEMIES[g.kind].boss);
          banners.push({ text: `Wave ${e.wave}`, sub: boss ? 'Something big stirs in the dark...' : waveSummary(e.wave - 1), t: 2, color: boss ? '#8a1a10' : '#3a2414' });
          break;
        }
        case 'waveClear':
          if (e.wave < TOTAL_WAVES) {
            sound.waveClear();
            banners.push({ text: `Wave ${e.wave} cleared`, sub: `+${e.bonus} gold  ·  blow the horn (N) for wave ${e.wave + 1}`, t: 2.4, color: '#2a5a1a' });
          }
          break;
        case 'spawn':
          break;
      }
    }
    world.events.length = 0;
  };

  const waveSummary = (index: number): string => {
    const counts = new Map<EnemyKind, number>();
    for (const g of WAVES[index]) counts.set(g.kind, (counts.get(g.kind) ?? 0) + g.count);
    return [...counts].map(([k, n]) => `${n} ${ENEMIES[k].name}${n > 1 && !ENEMIES[k].name.endsWith('s') ? 's' : ''}`).join(', ');
  };

  // ---------- input ----------
  const pressed = (...codes: string[]) => codes.some((c) => keys.wasPressed(c));
  const confirm = () => pressed('Space', 'Enter', 'NumpadEnter');

  const moveCursorFromKeys = (dt: number) => {
    const dirs: [string, string[], number, number][] = [
      ['l', ['ArrowLeft', 'KeyA'], -1, 0],
      ['r', ['ArrowRight', 'KeyD'], 1, 0],
      ['u', ['ArrowUp', 'KeyW'], 0, -1],
      ['d', ['ArrowDown', 'KeyS'], 0, 1],
    ];
    let active = '';
    for (const [name, codes, dc, dr] of dirs) {
      if (codes.some((c) => keys.wasPressed(c))) {
        cursor = [Math.max(0, Math.min(COLS - 1, cursor[0] + dc)), Math.max(0, Math.min(ROWS - 1, cursor[1] + dr))];
        repeat.dir = name;
        repeat.held = 0;
        mouseOnMap = false;
        return;
      }
      if (codes.some((c) => keys.isDown(c))) active = name;
    }
    if (active && active === repeat.dir) {
      repeat.held += dt;
      if (repeat.held > 0.28) {
        repeat.held -= 0.075;
        const d = dirs.find((x) => x[0] === active)!;
        cursor = [Math.max(0, Math.min(COLS - 1, cursor[0] + d[2])), Math.max(0, Math.min(ROWS - 1, cursor[1] + d[3]))];
      }
    } else if (!active) {
      repeat.dir = '';
    }
  };

  const playingInput = (dt: number) => {
    if (!world) return;
    moveCursorFromKeys(dt);
    TOWER_ORDER.forEach((kind, i) => {
      if (pressed(`Digit${i + 1}`, `Numpad${i + 1}`)) chooseKind(kind);
    });
    const under = world.towerAt(cursor[0], cursor[1]) ?? null;
    if (confirm()) {
      if (buildKind) tryBuild();
      else if (under) {
        selected = selected === under ? null : under;
        sound.click();
      } else if (selected) selected = null;
      else flashHint('Choose a tower with 1-6 first.');
    }
    if (pressed('KeyU')) tryUpgrade(selected ?? under);
    if (pressed('KeyX', 'Backspace', 'Delete')) trySell(selected ?? under);
    if (pressed('KeyT')) cycleTargeting(selected ?? under);
    if (pressed('KeyN')) callWave();
    if (pressed('KeyF')) cycleSpeed();
    if (pressed('KeyM')) sfx.toggleMuted();
    if (pressed('Escape')) {
      if (buildKind || selected) {
        buildKind = null;
        selected = null;
      } else setScene('paused');
    }
    if (pressed('KeyP')) setScene('paused');
  };

  const toCanvas = (ev: MouseEvent): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    return [((ev.clientX - rect.left) / rect.width) * W, ((ev.clientY - rect.top) / rect.height) * H];
  };
  const hitButton = (x: number, y: number) => buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);

  const onMouseMove = (ev: MouseEvent) => {
    const [x, y] = toCanvas(ev);
    hoverShop = null;
    const over = hitButton(x, y)?.id ?? '';
    if (over !== hoverId) {
      hoverId = over;
      if (over && (scene === 'title' || scene === 'select' || scene === 'towers' || scene === 'won' || scene === 'paused')) {
        swings.set(over, time);
        if (scene === 'title') sound.creak();
      }
    }
    if (scene === 'playing' && x < MAP_W && y >= 0 && y < MAP_H) {
      cursor = [Math.max(0, Math.min(COLS - 1, Math.floor(x / TILE))), Math.max(0, Math.min(ROWS - 1, Math.floor(y / TILE)))];
      mouseOnMap = true;
    } else {
      mouseOnMap = false;
      const b = hitButton(x, y);
      if (b?.id.startsWith('shop:')) hoverShop = b.id.slice(5) as TowerKind;
    }
    canvas.style.cursor = hitButton(x, y) || (scene === 'playing' && x < MAP_W) ? 'pointer' : 'default';
  };

  const onMouseDown = (ev: MouseEvent) => {
    canvas.focus();
    const [x, y] = toCanvas(ev);
    if (ev.button === 2) {
      buildKind = null;
      selected = null;
      return;
    }
    const b = hitButton(x, y);
    if (b) {
      handleButton(b.id);
      return;
    }
    if (scene === 'playing' && world && x < MAP_W) {
      const c = Math.floor(x / TILE);
      const r = Math.floor(y / TILE);
      cursor = [c, r];
      const under = world.towerAt(c, r);
      if (buildKind) tryBuild();
      else if (under) {
        selected = selected === under ? null : under;
        sound.click();
      } else selected = null;
    }
  };

  const onContextMenu = (ev: Event) => ev.preventDefault();

  const handleButton = (id: string) => {
    if (id.startsWith('shop:')) return chooseKind(id.slice(5) as TowerKind);
    if (scene === 'title' || scene === 'select' || scene === 'towers') swings.set(id, time);
    if (id.startsWith('map:')) {
      const i = Number(id.slice(4));
      if (mapChoice === i && i < save.unlocked) {
        sound.click();
        startMap(i);
      } else {
        mapChoice = i;
        if (i < save.unlocked) sound.click();
        else sound.error();
      }
      return;
    }
    switch (id) {
      case 'upgrade':
        return tryUpgrade(selected);
      case 'sell':
        return trySell(selected);
      case 'target':
        return cycleTargeting(selected);
      case 'wave':
        return callWave();
      case 'speed':
        return cycleSpeed();
      case 'pause':
        return setScene(scene === 'paused' ? 'playing' : 'paused');
      case 'mute':
        sfx.toggleMuted();
        return;
      case 'resume':
        return setScene('playing');
      case 'quit':
        world = null;
        return setScene('select');
      case 'retry':
        if (world) startMap(world.mapIndex);
        return;
      case 'next':
        world = null;
        return setScene('select');
      case 'start':
      case 'maps':
        sound.handBell();
        return setScene('select');
      case 'towers':
        sound.handBell();
        return setScene('towers');
      case 'back':
        sound.click();
        return setScene('title');
      case 'go':
        if (mapChoice < save.unlocked) {
          sound.handBell();
          startMap(mapChoice);
        } else sound.error();
        return;
      case 'more':
        location.href = '../';
        return;
    }
  };

  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);

  // ---------- update ----------
  const update = (dt: number) => {
    time += dt;
    sceneTime += dt;
    hintTime = Math.max(0, hintTime - dt);
    shake = Math.max(0, shake - dt);

    switch (scene) {
      case 'title':
        if (autoplay) startMap(Math.max(0, Math.min(MAPS.length - 1, Number(autoplayParam) || 0)));
        else if (confirm()) {
          sound.handBell();
          setScene('select');
        } else if (pressed('KeyT')) {
          sound.handBell();
          setScene('towers');
        } else if (pressed('KeyM')) sfx.toggleMuted();
        break;
      case 'towers':
        if (pressed('Escape', 'Space', 'Enter', 'Backspace')) {
          sound.click();
          setScene('title');
        }
        break;
      case 'select':
        if (pressed('ArrowLeft', 'KeyA')) mapChoice = Math.max(0, mapChoice - 1);
        if (pressed('ArrowRight', 'KeyD')) mapChoice = Math.min(MAPS.length - 1, mapChoice + 1);
        if (pressed('Escape')) setScene('title');
        if (confirm()) {
          if (mapChoice < save.unlocked) {
            sound.click();
            startMap(mapChoice);
          } else {
            sound.error();
            flashHint(`Win ${MAPS[mapChoice - 1].name} to unlock this map.`);
          }
        }
        break;
      case 'playing':
        if (!world) break;
        playingInput(dt);
        for (let i = 0; i < speed && world.phase !== 'won' && world.phase !== 'lost'; i++) {
          if (bot && botTicks++ % 15 === 0) bot.act();
          if (bot && world.phase === 'build') {
            bot.act();
            world.callWave();
          }
          world.step(STEP);
          consumeEvents();
        }
        if (selected && !world.towers.includes(selected)) selected = null;
        footTimer += dt * speed;
        if (footTimer > 0.14) {
          footTimer = 0;
          for (const e of world.enemies) {
            if (ENEMIES[e.kind].flying || footprints.length > 260) continue;
            const side = (Math.floor(e.wobble * 2) % 2) * 2 - 1;
            footprints.push({ x: e.x - Math.sin(e.angle) * side * 3, y: e.y + 4 + Math.cos(e.angle) * side * 2, a: e.angle, t: 1.2 });
          }
        }
        shutter = Math.max(0, Math.min(1.8, shutter + (world.phase === 'wave' ? dt : -dt)));
        scareTurn += ((world.phase === 'wave' ? -1 : 0.25) - scareTurn) * Math.min(1, dt * 3);
        if (world.phase === 'won' || world.phase === 'lost') {
          endTimer += dt;
          if (endTimer > (world.phase === 'won' ? 1.2 : 1.6)) finishMap(world.phase === 'won');
        }
        break;
      case 'paused':
        if (pressed('KeyP', 'Escape', 'Space', 'Enter')) setScene('playing');
        if (pressed('KeyQ')) {
          world = null;
          setScene('select');
        }
        if (pressed('KeyM')) sfx.toggleMuted();
        break;
      case 'won':
      case 'lost':
        if (sceneTime > 0.6) {
          if (pressed('KeyR') && world) startMap(world.mapIndex);
          else if (confirm()) {
            world = null;
            setScene('select');
          }
        }
        if (scene === 'won' && world) {
          const stars = world.stars();
          for (let k = 0; k < stars; k++) {
            const t0 = 0.5 + k * 0.45;
            if (sceneTime - dt < t0 && sceneTime >= t0) sound.clank(k);
          }
          if (Math.random() < dt * 1.5) fireworks(80 + Math.random() * 800, 40 + Math.random() * 160);
        }
        break;
    }

    for (const p of particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.985;
    }
    particles = particles.filter((p) => p.life < p.max);
    for (const e of effects) e.life += dt;
    effects = effects.filter((e) => e.life < e.max);
    for (const f of footprints) f.t -= dt;
    footprints = footprints.filter((f) => f.t > 0);
    for (const st of stains) st.t -= dt;
    stains = stains.filter((st) => st.t > 0);
    for (const b of banners) b.t -= dt;
    while (banners.length > 1 && banners[0].t < 1.6) banners.shift();
    banners = banners.filter((b) => b.t > 0);

    keys.endFrame();
  };

  // ---------- render ----------
  const spriteCache = new Map<string, HTMLCanvasElement>();
  /** Caches a static UI piece (plaques, parchment scraps, slabs) as a canvas drawn once. */
  const cached = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
    let c = spriteCache.get(key);
    if (!c) {
      c = makeCanvas(w + 24, h + 24);
      const g = c.getContext('2d')!;
      g.translate(12, 12);
      draw(g);
      spriteCache.set(key, c);
    }
    return c;
  };
  const blit = (c: HTMLCanvasElement, x: number, y: number) => ctx.drawImage(c, x - 12, y - 12);

  const isHot = (id: string) => hoverId === id;
  const swingOf = (id: string) => {
    const s = swings.get(id);
    if (s === undefined) return 0;
    const t = time - s;
    return Math.sin(t * 9) * 0.075 * Math.exp(-t * 2.4);
  };

  /** A plaque button hanging from a ring at its top centre; it swings when hovered. */
  const hangingPlaque = (id: string, x: number, y: number, w: number, h: number, label: string, o: { size?: number; hang?: number; disabled?: boolean; dark?: boolean } = {}) => {
    buttons.push({ id, x, y, w, h });
    const hot = isHot(id) && !o.disabled;
    const img = cached('plq:' + label + w + 'x' + h + (hot ? 'h' : '') + (o.disabled ? 'd' : '') + (o.dark ? 'k' : ''), w, h, (g) => plaque(g, 0, 0, w, h, label, { size: o.size, hot, disabled: o.disabled, dark: o.dark, seed: label.length * 7 + w }));
    const hang = o.hang ?? 0;
    ctx.save();
    ctx.translate(x + w / 2, y - hang);
    ctx.rotate(swingOf(id));
    if (hang > 0) {
      chain(ctx, -w * 0.28, 0, -w * 0.28 - 2, hang + 4, 7);
      chain(ctx, w * 0.28, 0, w * 0.28 + 1, hang + 4, 7);
    }
    ctx.drawImage(img, -w / 2 - 12, hang - 12);
    ctx.restore();
  };

  const discButton = (id: string, x: number, y: number, r: number, icon: () => void, disabled = false) => {
    buttons.push({ id, x: x - r, y: y - r, w: r * 2, h: r * 2 });
    brassDisc(ctx, x, y, r, isHot(id), disabled);
    icon();
  };

  // ----- title
  const renderTitle = () => {
    if (!titleArt) titleArt = paintTitle();
    drawTitleLive(ctx, titleArt, time);
    const px = 778;
    // the signpost the plaques hang from
    if (!titlePost) {
      titlePost = cached('post', 190, 420, (g) => {
        ink(g, [[160, 410], [158, 0]], { w: 12, taper: 0.01, wob: 0.6, color: INK, seed: 4 });
        ink(g, [[159, 410], [157, 0]], { w: 8, taper: 0.01, wob: 0.6, color: '#6a4426', seed: 5 });
        ink(g, [[156, 410], [154, 0]], { w: 2, taper: 0.05, color: 'rgba(255,220,170,0.3)', seed: 6 });
        for (let i = 0; i < 4; i++) {
          const yy = 12 + i * 70;
          ink(g, [[6, yy + 2], [160, yy - 2]], { w: 6, taper: 0.02, color: INK, seed: 10 + i });
          ink(g, [[8, yy + 1], [158, yy - 2]], { w: 3, taper: 0.02, color: '#4a4440', seed: 20 + i });
        }
      });
    }
    blit(titlePost, px - 4, 196);
    const items: [string, string][] = [
      ['start', 'Defend the village'],
      ['maps', 'Maps'],
      ['towers', 'Towers'],
      ['more', 'More games'],
    ];
    items.forEach(([id, label], i) => hangingPlaque(id, px - 16, 230 + i * 70, 170, 42, label, { size: i === 0 ? 15 : 18, hang: 20 }));
    stamp(ctx, 'Space to defend  ·  T for towers', px + 68, 528, 11, 'rgba(232,213,168,0.75)', 'center', 'normal', true);
    discButton('mute', 926, 34, 18, () => bellIcon(ctx, 926, 34, 0.9, sfx.isMuted));
    const totalStars = save.stars.reduce((a, b) => a + b, 0);
    if (totalStars > 0) {
      star(ctx, 846, 34, 11, true, 0.1);
      stamp(ctx, totalStars + ' / 9', 862, 40, 17);
    }
  };

  // ----- map select: the parchment region map with wax seals
  const renderSelect = () => {
    if (!regionArt) regionArt = paintRegionMap();
    ctx.drawImage(regionArt, 0, 0);
    MAPS.forEach((m, i) => {
      const [x, y] = SPOTS[i];
      const locked = i >= save.unlocked;
      const active = i === mapChoice;
      buttons.push({ id: 'map:' + i, x: x - 70, y: y - 60, w: 140, h: 130 });
      if (active) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ink(ctx, Array.from({ length: 26 }, (_, k) => {
          const a = (k / 24) * Math.PI * 2 - 0.6;
          return [x + Math.cos(a) * (58 + (k % 3)), y + 8 + Math.sin(a) * (46 + (k % 2) * 2)] as [number, number];
        }), { w: 3, taper: 0.15, wob: 1.5, seed: 33 + i, color: '#8a1a10' });
        ctx.restore();
      }
      const bob = active ? Math.sin(time * 3) * 1.5 : 0;
      waxSeal(ctx, x, y + bob, 24, !locked, 50 + i, sealMark);
      if (locked) padlock(ctx, x + 14, y + 16, 1.05);
      for (let s = 0; s < 3; s++) star(ctx, x + 38 + s * 19, y - 14 + s * 3, 8, s < (save.stars[i] ?? 0), 0.15 * s);
      void m;
    });
    // the note card for the chosen place
    const m = MAPS[mapChoice];
    const locked = mapChoice >= save.unlocked;
    const card = cached('card' + mapChoice, 340, 112, (g) => parchment(g, 0, 0, 340, 112, 90 + mapChoice, { ruff: 2.5 }));
    blit(card, 300, 470);
    inkText(ctx, m.name, 316, 498, 20, '#3a2414', 'left', 'bold');
    inkText(ctx, ['Gentle', 'Tricky', 'Fierce'][mapChoice], 624, 498, 14, ['#3a6a2a', '#8a5a10', '#8a1a10'][mapChoice], 'right', 'bold', true);
    ctx.font = 'italic 13px ' + SERIF;
    wrapLines(ctx, m.subtitle, 300).forEach((l, k) => inkText(ctx, l, 316, 520 + k * 16, 13, '#5a3a1a', 'left', 'normal', true));
    inkText(ctx, locked ? 'Sealed: hold ' + MAPS[mapChoice - 1].name + ' first.' : save.best[mapChoice] ? 'Best ' + save.best[mapChoice].toLocaleString('en-US') : 'Not yet defended.', 316, 568, 13, locked ? '#8a1a10' : '#3a2414', 'left', 'bold');
    hangingPlaque('back', 44, 520, 120, 40, 'Back', { size: 16 });
    hangingPlaque('go', 690, 512, 200, 48, locked ? 'Sealed' : 'Defend it!', { size: 19, disabled: locked });
    stamp(ctx, 'Space', 790, 578, 11, 'rgba(232,213,168,0.8)', 'center', 'normal', true);
  };

  // ----- tower book
  const renderTowers = () => {
    if (!bookArt) bookArt = paintTowerBook();
    ctx.drawImage(bookArt, 0, 0);
    hangingPlaque('back', 400, 540, 160, 42, 'Back', { size: 17 });
  };

  // ----- the map
  const lightLayer = (w: World) => {
    dctx.globalCompositeOperation = 'source-over';
    dctx.fillStyle = TINT;
    dctx.fillRect(0, 0, MAP_W, MAP_H);
    const hole = (x: number, y: number, r: number, a = 1) => {
      dctx.globalAlpha = a;
      dctx.drawImage(whiteTex, x - r, y - r, r * 2, r * 2);
    };
    hole(w.lantern.x, w.lantern.y - 20, 70 + 70 * (w.lives / START_LIVES), 1);
    for (const t of w.towers) hole(t.x, t.y - 18, 62 + t.level * 10 + t.flash * 60, 0.95);
    for (const s of w.shots) hole(s.x, s.y, 26, 0.6);
    if (bg) for (const win of bg.windows) hole(win.x + win.w / 2, win.y + win.h, 26 * (1 - shutterOf(win.delay)), 0.8);
    for (const e of effects) if (e.kind === 'splash' || e.kind === 'pulse') hole(e.points[0].x, e.points[0].y, e.r * 1.3, 1 - e.life / e.max);
    dctx.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(dark, 0, 0);
    ctx.restore();
  };

  const shutterOf = (delay: number) => Math.max(0, Math.min(1, (shutter - delay) * 3));

  const chalkRing = (x: number, y: number, r: number, color = 'rgba(240,236,220,0.75)') => {
    ctx.save();
    ctx.fillStyle = 'rgba(255,240,200,0.06)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    const n = Math.max(24, Math.floor(r / 3.2));
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + time * 0.05;
      const a1 = a0 + (Math.PI * 2) / n * 0.45;
      ctx.lineWidth = 1.6 + ((i * 7) % 3) * 0.4;
      ctx.beginPath();
      ctx.arc(x, y, r + ((i * 13) % 3) * 0.6 - 0.6, a0, a1);
      ctx.stroke();
    }
    ctx.restore();
  };

  const renderMap = () => {
    const w = world!;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, MAP_W, MAP_H);
    ctx.clip();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 10, (Math.random() - 0.5) * shake * 10);
    ctx.drawImage(bg!.canvas, 0, 0);
    drawWater(ctx, w, time);

    // ink stains and footprints on the road
    for (const f of footprints) {
      ctx.globalAlpha = Math.min(1, f.t / 0.6) * 0.55;
      ctx.fillStyle = MURK;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, 1.8, 1.2, f.a, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of stains) {
      ctx.globalAlpha = Math.min(1, s.t / 2) * 0.85;
      const img = stainSprite(s.seed % 6);
      const sz = s.r * 2.6;
      ctx.drawImage(img, s.x - sz / 2, s.y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;

    // shutters and lit windows
    for (const win of bg!.windows) {
      const k = shutterOf(win.delay);
      ctx.fillStyle = '#ffcf5a';
      ctx.fillRect(win.x, win.y, win.w, win.h);
      ctx.fillStyle = 'rgba(255,240,200,0.8)';
      ctx.fillRect(win.x + 1, win.y + 1, 2, 2);
      if (k > 0) {
        const sw = (win.w / 2) * k;
        ctx.fillStyle = '#5a3a20';
        ctx.fillRect(win.x, win.y, sw, win.h);
        ctx.fillRect(win.x + win.w - sw, win.y, sw, win.h);
        ctx.strokeStyle = '#2a1a0e';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(win.x, win.y, sw, win.h);
        ctx.strokeRect(win.x + win.w - sw, win.y, sw, win.h);
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(win.x, win.y, win.w, win.h);
    }
    for (const c of bg!.cats) drawCat(ctx, c.x, c.y, c.flip, time, c.seed);

    // cursor, ghost and ranges
    const [cc, cr] = cursor;
    const showCursor = scene === 'playing' && (mouseOnMap || !hoverShop);
    const under = w.towerAt(cc, cr);
    const rangeOf = (t: Tower) => TOWERS[t.kind].levels[t.level].range;
    if (showCursor) {
      const x = cc * TILE;
      const y = cr * TILE;
      if (buildKind && !under) {
        const ok = w.canBuild(cc, cr) && w.gold >= TOWERS[buildKind].levels[0].cost;
        chalkRing(x + TILE / 2, y + TILE / 2, TOWERS[buildKind].levels[0].range, ok ? 'rgba(240,236,220,0.8)' : 'rgba(255,140,120,0.85)');
      } else if (under && under !== selected) chalkRing(under.x, under.y, rangeOf(under), 'rgba(240,236,220,0.45)');
      const bad = buildKind && !w.canBuild(cc, cr) && !under;
      const pulse = 0.65 + 0.35 * Math.sin(time * 6);
      ctx.strokeStyle = bad ? 'rgba(255,130,110,' + pulse + ')' : 'rgba(255,233,168,' + pulse + ')';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const px = x + 3 + sx * (TILE - 6);
        const py = y + 3 + sy * (TILE - 6);
        ctx.beginPath();
        ctx.moveTo(px + (sx ? -8 : 8), py);
        ctx.lineTo(px, py);
        ctx.lineTo(px, py + (sy ? -8 : 8));
        ctx.stroke();
      }
    }
    if (selected) chalkRing(selected.x, selected.y, rangeOf(selected));

    // world objects sorted by depth
    const items: { y: number; draw: () => void }[] = [];
    for (const t of w.towers) items.push({ y: t.y, draw: () => drawTower(ctx, t.kind, t.level, t.x, t.y, time, t.aim, t.flash) });
    items.push({ y: w.lantern.y, draw: () => drawGreatLantern(ctx, w.lantern.x, w.lantern.y, time, w.lives / START_LIVES) });
    if (bg!.scarecrow) {
      const sc = bg!.scarecrow;
      items.push({ y: sc.y, draw: () => drawScarecrowHead(ctx, sc.x, sc.y, scareTurn) });
    }
    for (const e of w.enemies) if (!ENEMIES[e.kind].flying) items.push({ y: e.y, draw: () => drawEnemy(ctx, e) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    if (showCursor && buildKind && !under && w.canBuild(cc, cr)) {
      ctx.globalAlpha = 0.6;
      drawTower(ctx, buildKind, 0, cc * TILE + TILE / 2, cr * TILE + TILE / 2, time);
      ctx.globalAlpha = 1;
    }
    for (const e of w.enemies) if (ENEMIES[e.kind].flying) drawEnemy(ctx, e);

    // night falls over everything; the lights cut through it
    lightLayer(w);
    ctx.globalCompositeOperation = 'lighter';
    light(ctx, w.lantern.x, w.lantern.y - 30, 60 + 50 * (w.lives / START_LIVES) + Math.sin(time * 3) * 3, LANTERN, 0.35);
    for (const t of w.towers) {
      light(ctx, t.x, t.y - 10, 58 + t.level * 8, towerGlowColor(t.kind), 0.12);
      drawTowerGlow(ctx, t.kind, t.level, t.x, t.y, time, t.flash);
    }
    for (const win of bg!.windows) light(ctx, win.x + win.w / 2, win.y + win.h / 2, 14, LANTERN, 0.5 * (1 - shutterOf(win.delay)));

    // shots
    for (const s of w.shots) {
      if (s.kind === 'bolt') {
        ctx.globalCompositeOperation = 'lighter';
        const dx = s.tx - s.sx;
        const dy = s.ty - s.sy;
        const d = Math.hypot(dx, dy) || 1;
        for (let k = 0; k < 4; k++) light(ctx, s.x - (dx / d) * k * 4, s.y - (dy / d) * k * 4, 9 - k * 1.6, LANTERN, 0.9 - k * 0.18);
        ctx.fillStyle = HALO;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const k = s.t / s.dur;
        const lift = Math.sin(k * Math.PI) * 50;
        ctx.globalCompositeOperation = 'source-over';
        ctx.save();
        ctx.translate(s.x, s.y - lift);
        ctx.rotate(k * 6);
        ctx.fillStyle = '#e8603c';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
        light(ctx, s.x, s.y - lift, 16, '#ff8a3a', 0.8);
      }
    }

    // beams and rings
    for (const e of effects) {
      const k = 1 - e.life / e.max;
      if (e.kind === 'pulse' || e.kind === 'splash') {
        const p = e.points[0];
        if (e.kind === 'pulse') {
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = 'rgba(240,236,220,' + k * 0.7 + ')';
          ctx.lineWidth = 1.5;
          for (const f of [0.35, 0.65, 1]) {
            const rr = e.r * f * (0.4 + 0.6 * (1 - k));
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rr, rr * 0.7, 0, Math.PI * 0.05, Math.PI * 0.95);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, rr, rr * 0.7, 0, Math.PI * 1.05, Math.PI * 1.95);
            ctx.stroke();
          }
        } else {
          ctx.globalCompositeOperation = 'lighter';
          light(ctx, p.x, p.y, e.r * 1.3, '#ff7a3a', k * 0.8);
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = 'rgba(40,30,40,' + (1 - k) * 0.35 + ')';
          for (let i = 0; i < 5; i++) {
            const a = i * 1.26;
            ctx.beginPath();
            ctx.arc(p.x + Math.cos(a) * e.r * 0.4 * (1 - k * 0.5), p.y + Math.sin(a) * e.r * 0.3 - (1 - k) * 12, 5 + (1 - k) * 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        continue;
      }
      ctx.globalCompositeOperation = 'lighter';
      const color = e.kind === 'prism' ? '#f4ecff' : e.kind === 'sunstone' ? '#ffe070' : '#e8ff8a';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const passes: [number, number][] = e.kind === 'firefly' ? [[1.4, 1]] : e.kind === 'sunstone' ? [[12 * (0.4 + k), 0.25], [5 * (0.4 + k), 0.6], [2, 1]] : [[6, 0.3], [2, 1]];
      for (const [width, alpha] of passes) {
        ctx.globalAlpha = alpha * k;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        e.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      }
      if (e.kind === 'prism') {
        const hues = ['#ff7a7a', '#ffe07a', '#7aff9a', '#7ad8ff'];
        ctx.lineWidth = 1;
        hues.forEach((h, j) => {
          ctx.globalAlpha = 0.5 * k;
          ctx.strokeStyle = h;
          ctx.beginPath();
          e.points.forEach((p, i) => (i ? ctx.lineTo(p.x + j - 1.5, p.y + j - 1.5) : ctx.moveTo(p.x, p.y)));
          ctx.stroke();
        });
      }
      ctx.globalAlpha = 1;
      if (e.kind !== 'firefly') for (const p of e.points.slice(1)) light(ctx, p.x, p.y, 16, color, k);
    }

    // particles
    for (const p of particles) {
      if (p.text) continue;
      const a = 1 - p.life / p.max;
      const inky = p.color === MURK_P;
      ctx.globalCompositeOperation = inky ? 'source-over' : 'lighter';
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (inky) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // moths fluttering round every tower light
    for (const t of w.towers) {
      for (let i = 0; i < 2; i++) {
        const a = time * (2.2 + i * 0.7) + t.id * 1.7 + i * 3;
        const mx = t.x + Math.cos(a) * (12 + i * 5);
        const my = t.y - 30 + Math.sin(a * 1.3) * 7;
        const f = Math.abs(Math.sin(time * 22 + i + t.id));
        ctx.fillStyle = 'rgba(240,230,210,0.85)';
        ctx.beginPath();
        ctx.ellipse(mx - 1.4, my, 1.6 * f + 0.3, 1.2, 0, 0, Math.PI * 2);
        ctx.ellipse(mx + 1.4, my, 1.6 * f + 0.3, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const p of particles) {
      if (!p.text) continue;
      ctx.globalAlpha = Math.min(1, 2 * (1 - p.life / p.max));
      stamp(ctx, p.text, p.x, p.y, p.size, p.color, 'center');
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // selected tower: a ring of brass buttons around it
    if (selected && scene === 'playing') radialMenu(selected);

    // banner: a parchment ribbon pinned across the top of the map
    const b = banners[0];
    if (b && scene === 'playing') {
      const a = Math.max(0, Math.min(1, b.t * 2, (2.6 - Math.min(2.6, b.t)) * 4 + 0.2));
      const drop = (1 - Math.min(1, (2.6 - Math.min(2.6, b.t)) * 5)) * -30;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, drop);
      const rib = cached('ribbon', 440, 70, (g) => {
        const r: [number, number][] = [[0, 10], [26, 4], [26, 62], [0, 66], [12, 36]];
        g.fillStyle = '#9a7a48';
        g.fill(pathFromPts(r));
        g.fill(pathFromPts(r.map(([x, y]) => [440 - x, y] as [number, number])));
        parchment(g, 18, 0, 404, 62, 61, { ruff: 2 });
      });
      blit(rib, MAP_W / 2 - 220, 14);
      inkText(ctx, b.text, MAP_W / 2, 46, 26, b.color, 'center', 'bold');
      inkText(ctx, b.sub, MAP_W / 2, 66, 13, '#5a3a1a', 'center', 'normal', true);
      ctx.restore();
    }
    if (hintTime > 0 && scene === 'playing') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, hintTime * 2);
      ctx.font = 'italic bold 15px ' + SERIF;
      const tw = Math.max(200, ctx.measureText(hint).width + 40);
      const scrap = cached('hint' + Math.round(tw), tw, 34, (g) => parchment(g, 0, 0, tw, 34, 63, { ruff: 2 }));
      blit(scrap, MAP_W / 2 - tw / 2, MAP_H - 54);
      inkText(ctx, hint, MAP_W / 2, MAP_H - 32, 15, '#7a1a10', 'center', 'bold', true);
      ctx.restore();
    }
    if (autoplay) stamp(ctx, 'AUTOPLAY', 10, 20, 12);
  };

  const pathFromPts = (pts: [number, number][]) => {
    const p = new Path2D();
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    return p;
  };

  const radialMenu = (t: Tower) => {
    const w = world!;
    const cost = w.upgradeCost(t);
    const cx = Math.max(52, Math.min(MAP_W - 52, t.x));
    const cy = Math.max(64, Math.min(MAP_H - 40, t.y - 6));
    ctx.save();
    ctx.strokeStyle = 'rgba(30,20,12,0.55)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    const up: [number, number] = [cx, cy - 40];
    discButton('upgrade', up[0], up[1], 15, () => {
      ctx.fillStyle = cost !== null && w.gold >= cost ? '#2a5a1a' : '#4a3a2a';
      ctx.beginPath();
      ctx.moveTo(up[0], up[1] - 8);
      ctx.lineTo(up[0] + 7, up[1]);
      ctx.lineTo(up[0] + 3, up[1]);
      ctx.lineTo(up[0] + 3, up[1] + 7);
      ctx.lineTo(up[0] - 3, up[1] + 7);
      ctx.lineTo(up[0] - 3, up[1]);
      ctx.lineTo(up[0] - 7, up[1]);
      ctx.closePath();
      ctx.fill();
    }, cost === null || w.gold < cost);
    priceTag(up[0], 15, up[1] - 8, cost === null ? 'max' : String(cost), cost !== null && w.gold >= cost);
    const sl: [number, number] = [cx + 36, cy + 18];
    discButton('sell', sl[0], sl[1], 13, () => coinPile(ctx, sl[0], sl[1] + 2, 0.55));
    priceTag(sl[0], 13, sl[1] + 4, '+' + w.sellValue(t), true);
    if (t.kind !== 'bell') {
      const tg: [number, number] = [cx - 36, cy + 18];
      discButton('target', tg[0], tg[1], 13, () => {
        ctx.strokeStyle = '#3a2412';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(tg[0], tg[1], 7, 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#3a2412';
        ctx.beginPath();
        ctx.arc(tg[0], tg[1], 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
      inkTag(tg[0], tg[1] + 22, { first: 'first', strong: 'strongest', last: 'last' }[t.targeting]);
    }
  };

  /** A parchment price tag tied to a radial button; it hangs inward when it would slide under the HUD. */
  const priceTag = (discX: number, discR: number, y: number, label: string, ok: boolean) => {
    ctx.font = 'bold 12px ' + SERIF;
    const tw = ctx.measureText(label).width + 12;
    const dir = discX + discR + 2 + tw + 4 > MAP_W ? -1 : 1;
    ctx.save();
    ctx.translate(discX + dir * (discR + 2), y);
    ctx.rotate(0.08 * dir);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-4 * dir, -4);
    ctx.lineTo(2 * dir, 0);
    ctx.stroke();
    const p = pathFromPts([[2 * dir, -7], [tw * dir, -8], [(tw + 1) * dir, 7], [2 * dir, 8], [-3 * dir, 0]]);
    ctx.fillStyle = PARCH;
    ctx.fill(p);
    ctx.strokeStyle = 'rgba(60,36,16,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke(p);
    inkText(ctx, label, dir * (2 + tw / 2), 4.5, 12, ok ? '#3a2414' : '#8a1a10', 'center', 'bold');
    ctx.restore();
  };
  const inkTag = (x: number, y: number, label: string) => {
    ctx.font = 'italic bold 11px ' + SERIF;
    const tw = ctx.measureText(label).width + 10;
    ctx.fillStyle = PARCH;
    ctx.fillRect(x - tw / 2, y - 9, tw, 13);
    ctx.strokeStyle = 'rgba(60,36,16,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - tw / 2, y - 9, tw, 13);
    inkText(ctx, label, x, y + 1, 11, '#3a2414', 'center', 'bold', true);
  };

  // ----- the right-hand column: dark wood with brass corners
  const TILE_BACK: Record<TowerKind, string> = {
    wick: '#7a5a2a',
    firefly: '#4a5a2a',
    bell: '#3a4a5a',
    kite: '#6a3422',
    prism: '#4a3a5a',
    sunstone: '#6a5a36',
  };

  const renderPanel = () => {
    const w = world!;
    if (!panelArt) {
      panelArt = makeCanvas(PW, H);
      const g = panelArt.getContext('2d')!;
      woodBoard(g, 0, 0, PW, H, { dark: true, seed: 8, planks: 4, vertical: true, ruff: 0, line: 0 });
      g.fillStyle = INK;
      g.fillRect(0, 0, 4, H);
      g.fillStyle = 'rgba(255,220,170,0.25)';
      g.fillRect(5, 0, 1.5, H);
      brassCorner(g, 6, 2, 1, 1, 26);
      brassCorner(g, PW - 2, 2, -1, 1, 26);
      brassCorner(g, 6, H - 2, 1, -1, 26);
      brassCorner(g, PW - 2, H - 2, -1, -1, 26);
      // recessed wells for lives and gold
      for (const x of [12, 104]) {
        g.fillStyle = 'rgba(10,4,0,0.55)';
        g.beginPath();
        g.roundRect(x, 52, 84, 50, 5);
        g.fill();
        g.strokeStyle = 'rgba(255,220,170,0.22)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x + 2, 102);
        g.lineTo(x + 84, 102);
        g.lineTo(x + 84, 54);
        g.stroke();
        g.strokeStyle = INK;
        g.lineWidth = 1.5;
        g.beginPath();
        g.roundRect(x, 52, 84, 50, 5);
        g.stroke();
      }
      scroll(g, 10, 10, PW - 20, 34, 3);
    }
    ctx.drawImage(panelArt, PX, 0);
    inkText(ctx, w.wave === 0 ? TOTAL_WAVES + ' waves till dawn' : 'Wave ' + w.wave + ' of ' + TOTAL_WAVES, PX + PW / 2, 32, w.wave === 0 ? 13 : 17, '#3a2414', 'center', 'bold', true);

    // lives: the Great Lantern's flame; gold: a coin pile
    ctx.save();
    ctx.beginPath();
    ctx.rect(PX + 12, 52, 84, 50);
    ctx.clip();
    const k = w.lives / START_LIVES;
    ctx.globalCompositeOperation = 'lighter';
    light(ctx, PX + 32, 70, 22 + 14 * k, LANTERN, 0.2 + 0.5 * k);
    ctx.globalCompositeOperation = 'source-over';
    drawGreatLantern(ctx, PX + 32, 112, time, k, 0.62);
    ctx.restore();
    stamp(ctx, String(w.lives), PX + 88, 86, 22, w.lives <= 5 ? '#ff9a7a' : PARCH, 'right');
    coinPile(ctx, PX + 126, 82, 1.05);
    stamp(ctx, String(w.gold), PX + 182, 86, 22, '#f6d880', 'right');
    stamp(ctx, w.map.name, PX + 14, 120, 12, 'rgba(232,213,168,0.8)', 'left', 'normal', true);
    stamp(ctx, w.score.toLocaleString('en-US'), PX + PW - 14, 120, 13, PARCH, 'right');

    // the six tower tiles
    TOWER_ORDER.forEach((kind, i) => {
      const def = TOWERS[kind];
      const bx = PX + 12 + (i % 2) * 92;
      const by = 128 + Math.floor(i / 2) * 80;
      const afford = w.gold >= def.levels[0].cost;
      const active = buildKind === kind;
      buttons.push({ id: 'shop:' + kind, x: bx, y: by, w: 84, h: 74 });
      const tile = cached('tile:' + kind, 84, 74, (g) => {
        const back = g.createRadialGradient(42, 30, 6, 42, 37, 52);
        back.addColorStop(0, mix(TILE_BACK[kind], '#ffffff', 0.25));
        back.addColorStop(1, mix(TILE_BACK[kind], '#000000', 0.45));
        g.fillStyle = back;
        g.fillRect(0, 0, 84, 74);
        g.strokeStyle = 'rgba(255,255,255,0.08)';
        g.lineWidth = 1;
        for (let k2 = -74; k2 < 84; k2 += 7) {
          g.beginPath();
          g.moveTo(k2, 74);
          g.lineTo(k2 + 74, 0);
          g.stroke();
        }
        g.save();
        g.translate(38, 60);
        g.scale(0.82, 0.82);
        drawTower(g, kind, 0, 0, 0, 0);
        g.restore();
        brassFrame(g, 0, 0, 84, 74, 4);
        bolt(g, 4, 4, 2.2, i);
        bolt(g, 80, 4, 2.2, i + 3);
        bolt(g, 4, 70, 2.2, i + 5);
        bolt(g, 80, 70, 2.2, i + 7);
      });
      ctx.save();
      if (active) {
        ctx.globalCompositeOperation = 'lighter';
        light(ctx, bx + 42, by + 37, 70, LANTERN, 0.35 + 0.1 * Math.sin(time * 6));
        ctx.globalCompositeOperation = 'source-over';
      }
      blit(tile, bx, by);
      if (hoverShop === kind && !active) {
        ctx.fillStyle = 'rgba(255,233,168,0.12)';
        ctx.fillRect(bx + 4, by + 4, 76, 66);
      }
      if (!afford) {
        ctx.fillStyle = 'rgba(20,14,24,0.55)';
        ctx.fillRect(bx + 4, by + 4, 76, 66);
      }
      if (active) {
        ctx.strokeStyle = '#ffe9a8';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bx + 1, by + 1, 82, 72);
      }
      stamp(ctx, def.key, bx + 10, by + 21, 13, afford ? PARCH : 'rgba(232,213,168,0.5)');
      ctx.restore();
      // price tag hanging off the frame
      ctx.save();
      ctx.translate(bx + 58, by + 54);
      ctx.rotate(-0.12 + 0.02 * i);
      const tag = pathFromPts([[-2, 0], [22, -1], [23, 14], [-1, 15], [-6, 7]]);
      ctx.fillStyle = PARCH;
      ctx.fill(tag);
      ctx.strokeStyle = 'rgba(50,30,14,0.9)';
      ctx.lineWidth = 1;
      ctx.stroke(tag);
      inkText(ctx, String(def.levels[0].cost), 10.5, 11.5, 12, afford ? '#3a2414' : '#8a1a10', 'center', 'bold');
      ctx.restore();
    });

    // the parchment tooltip
    const iy = 372;
    blit(cached('info', 176, 98, (g) => parchment(g, 0, 0, 176, 98, 17, { ruff: 2.2 })), PX + 12, iy);
    const infoKind = hoverShop ?? buildKind;
    const tx = PX + 22;
    if (infoKind) {
      const def = TOWERS[infoKind];
      inkText(ctx, def.name, tx, iy + 20, 15, '#3a2414', 'left', 'bold');
      ctx.font = 'italic 12px ' + SERIF;
      wrapLines(ctx, FLAVOUR[infoKind], 156).slice(0, 2).forEach((l, k) => inkText(ctx, l, tx, iy + 37 + k * 14, 12, '#6a3a1a', 'left', 'normal', true));
      const lv = def.levels[0];
      inkText(ctx, 'Dmg ' + lv.damage + (lv.chains ? ' x' + lv.chains : '') + '  ·  Range ' + lv.range, tx, iy + 74, 11, '#3a2414', 'left', 'bold');
      inkText(ctx, (def.hitsAir ? 'hits fliers' : 'ground only') + (def.piercesArmor ? ', pierces armor' : ''), tx, iy + 89, 11, def.hitsAir ? '#3a5a2a' : '#8a3a10', 'left', 'normal', true);
    } else if (selected) {
      const t = selected;
      const def = TOWERS[t.kind];
      inkText(ctx, def.name, tx, iy + 20, 15, '#3a2414', 'left', 'bold');
      for (let s = 0; s < 3; s++) star(ctx, PX + 150 + s * 12, iy + 15, 5, s <= t.level);
      const lv = def.levels[t.level];
      inkText(ctx, 'Damage ' + lv.damage + (lv.chains ? ' x' + lv.chains : '') + '  ·  Range ' + lv.range, tx, iy + 38, 12, '#3a2414');
      inkText(ctx, 'Reloads in ' + lv.cooldown.toFixed(2) + 's', tx, iy + 53, 12, '#3a2414');
      if (lv.splash || lv.slow) inkText(ctx, lv.splash ? 'Splash ' + lv.splash : 'Slows ' + Math.round((lv.slow ?? 0) * 100) + '%', tx, iy + 68, 12, '#3a2414');
      inkText(ctx, 'Dispelled ' + t.kills + (t.kind !== 'bell' ? '  ·  aims ' + (t.targeting === 'strong' ? 'strongest' : t.targeting) : ''), tx, iy + 87, 11, '#6a3a1a', 'left', 'normal', true);
    } else {
      const next = w.wave < TOTAL_WAVES ? w.wave : -1;
      inkText(ctx, next >= 0 ? 'Coming: wave ' + (next + 1) : 'The last wave!', tx, iy + 20, 14, '#3a2414', 'left', 'bold', true);
      if (next >= 0) {
        const counts = new Map<EnemyKind, number>();
        for (const gr of WAVES[next]) counts.set(gr.kind, (counts.get(gr.kind) ?? 0) + gr.count);
        [...counts].forEach(([kk, n], i) => {
          const ex = PX + 34 + (i % 2) * 84;
          const ey = iy + 44 + Math.floor(i / 2) * 28;
          ctx.save();
          ctx.translate(ex, ey);
          const sc = ENEMIES[kk].boss ? 0.5 : 0.85;
          ctx.scale(sc, sc);
          drawEnemyShape(ctx, kk, time * 4, 0);
          ctx.restore();
          inkText(ctx, '×' + n, ex + 16, ey + 5, 13, ENEMIES[kk].boss ? '#8a1a10' : '#3a2414', 'left', 'bold');
        });
      }
    }

    // the horn: send the next wave
    const canCall = w.canCallWave();
    const label = w.phase === 'build' ? 'Send wave ' + (w.wave + 1) : canCall ? 'Call early' : w.wave >= TOTAL_WAVES ? 'Last wave' : 'Incoming...';
    buttons.push({ id: 'wave', x: PX + 12, y: 478, w: 176, h: 48 });
    const hornImg = cached('horn' + label + (canCall ? 1 : 0) + (isHot('wave') ? 'h' : ''), 176, 48, (g) => {
      plaque(g, 0, 0, 176, 48, '', { hot: isHot('wave') && canCall, seed: 77 });
      hornIcon(g, 30, 25, 1.05);
      g.save();
      if (!canCall) g.globalAlpha = 0.5;
      stampOn(g, label, 104, 31, 16);
      g.restore();
    });
    blit(hornImg, PX + 12, 478);
    if (canCall && w.phase === 'build') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      light(ctx, PX + 42, 503, 30, LANTERN, 0.25 + 0.15 * Math.sin(time * 5));
      ctx.restore();
    }
    if (canCall && w.phase !== 'build') inkTagSmall(PX + 140, 476, '+gold');

    // speed, pause, sound
    discButton('speed', PX + 42, 562, 20, () => {
      for (let i = 0; i < 3; i++) hourglass(ctx, PX + 32 + i * 10, 562, 0.75, i < speed);
    });
    discButton('pause', PX + 100, 562, 20, () => {
      ctx.fillStyle = '#3a2412';
      ctx.fillRect(PX + 93, 553, 5, 18);
      ctx.fillRect(PX + 102, 553, 5, 18);
    });
    discButton('mute', PX + 158, 562, 20, () => bellIcon(ctx, PX + 158, 562, 0.95, sfx.isMuted));
    for (const [x, k] of [[42, speed + 'x  F'], [100, 'P'], [158, 'M']] as [number, string][]) stamp(ctx, k, PX + x, 595, 10, 'rgba(232,213,168,0.6)', 'center', 'normal', true);
  };

  const stampOn = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number) => {
    g.font = 'bold ' + size + 'px ' + SERIF;
    g.textAlign = 'center';
    g.fillStyle = 'rgba(15,8,4,0.9)';
    g.fillText(s, x, y);
    g.fillStyle = PARCH;
    g.fillText(s, x, y + 1);
  };
  const inkTagSmall = (x: number, y: number, s: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.1);
    ctx.fillStyle = '#a82a22';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = 'bold italic 11px ' + SERIF;
    ctx.textAlign = 'center';
    ctx.fillStyle = PARCH;
    ctx.fillText(s, 0, 4);
    ctx.restore();
  };

  // ----- victory: a wooden shield with brass stars hammered in; defeat: a grey stone slab
  const renderEnd = () => {
    const w = world!;
    const won = scene === 'won';
    const final = won && w.mapIndex === MAPS.length - 1;
    if (won) {
      const dawn = ctx.createLinearGradient(0, 0, 0, H);
      dawn.addColorStop(0, 'rgba(255,190,120,' + Math.min(0.5, sceneTime * 0.5) + ')');
      dawn.addColorStop(1, 'rgba(40,30,60,0.55)');
      ctx.fillStyle = dawn;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, sceneTime) * 0.12;
      ctx.translate(W / 2, 200);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(600, -40 - (i % 3) * 20);
        ctx.lineTo(600, 40 + (i % 2) * 20);
        ctx.fill();
      }
      ctx.restore();
      for (const p of particles) {
        if (p.text) continue;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1 - p.life / p.max;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      const drop = Math.max(0, 1 - sceneTime * 3);
      ctx.save();
      ctx.translate(0, -drop * 300);
      chain(ctx, W / 2 - 90, -10, W / 2 - 100, 66, 8);
      chain(ctx, W / 2 + 92, -10, W / 2 + 104, 64, 8);
      blit(cached('shield', 320, 300, (g) => {
        shield(g, 160, 10, 300, 290, 51);
        carve(g, 'DAWN!', 160 - carvedWidth('DAWN!', 62, 6) / 2, 52, 62, { seed: 21, tilt: 7, rim: false, wood: ['#d8a868', '#7a4e2a', '#4a2a10'] });
        for (let s = 0; s < 3; s++) {
          const sx = 160 + (s - 1) * 62;
          const sy = 176 + (s === 1 ? -10 : 0);
          g.fillStyle = 'rgba(20,10,4,0.5)';
          g.beginPath();
          g.arc(sx, sy, 23, 0, Math.PI * 2);
          g.fill();
          star(g, sx, sy, 22, false);
        }
      }), W / 2 - 160, 40);
      const stars = w.stars();
      for (let s = 0; s < 3; s++) {
        const t0 = 0.5 + s * 0.45;
        if (s >= stars || sceneTime < t0) continue;
        const k = Math.min(1, (sceneTime - t0) * 6);
        const sc = 1 + (1 - k) * 0.9;
        const sx = W / 2 + (s - 1) * 62;
        const sy = 40 + 176 + (s === 1 ? -10 : 0);
        star(ctx, sx, sy, 22 * sc, true, (1 - k) * 0.6);
        if (k < 1) {
          ctx.fillStyle = 'rgba(232,213,168,' + (1 - k) + ')';
          for (let d = 0; d < 6; d++) {
            const a = (d / 6) * Math.PI * 2;
            ctx.fillRect(sx + Math.cos(a) * 30 * (2 - k), sy + Math.sin(a) * 30 * (2 - k), 3, 3);
          }
        }
      }
      ctx.restore();
      const note = cached('wonnote', 380, 100, (g) => parchment(g, 0, 0, 380, 100, 55, { ruff: 2.5 }));
      blit(note, W / 2 - 190, 352);
      inkText(ctx, final ? 'All three maps are safe. The Murk sinks back into the ink.' : w.map.name + ' is safe until tomorrow night.', W / 2, 378, 14, '#5a3a1a', 'center', 'normal', true);
      inkText(ctx, 'Score ' + w.score.toLocaleString('en-US'), W / 2, 408, 24, '#3a2414', 'center', 'bold');
      inkText(ctx, newBest ? 'A new best!' : 'Best ' + Math.max(save.best[w.mapIndex] ?? 0, w.score).toLocaleString('en-US') + '  ·  ' + w.kills + ' Murk dispelled', W / 2, 432, 13, newBest ? '#2a6a1a' : '#6a3a1a', 'center', 'bold', true);
      if (sceneTime > 0.6) {
        hangingPlaque('retry', W / 2 - 200, 470, 190, 42, 'Play again (R)', { size: 16 });
        hangingPlaque('next', W / 2 + 10, 470, 190, 42, final ? 'The map (Space)' : 'Next map (Space)', { size: 16 });
      }
    } else {
      // GemCraft-sombre: the colour drains out of the scene, then a stone slab
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = 'rgba(128,128,128,' + Math.min(1, sceneTime * 1.5) + ')';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(10,10,14,' + Math.min(0.7, sceneTime * 0.9) + ')';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      const rise = Math.max(0, 1 - sceneTime * 2.5);
      ctx.save();
      ctx.translate(0, rise * 120);
      ctx.globalAlpha = 1 - rise;
      blit(cached('slab', 480, 280, (g) => {
        stoneSlab(g, 0, 0, 480, 280, 31);
        chisel(g, 'The lantern went out', 240, 70, 34);
        g.strokeStyle = 'rgba(20,20,26,0.6)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(90, 90);
        g.lineTo(390, 92);
        g.stroke();
      }), W / 2 - 240, 110);
      chisel(ctx, 'The Murk reached the square on wave ' + w.wave + '.', W / 2, 238, 17, 'center', true);
      chisel(ctx, 'Score ' + w.score.toLocaleString('en-US'), W / 2, 284, 26);
      chisel(ctx, 'Best ' + Math.max(save.best[w.mapIndex] ?? 0, w.score).toLocaleString('en-US') + '  ·  ' + w.kills + ' dispelled', W / 2, 316, 15, 'center', true);
      ctx.restore();
      if (sceneTime > 0.6) {
        stoneButton('retry', W / 2 - 200, 410, 190, 44, 'R  Try again');
        stoneButton('next', W / 2 + 10, 410, 190, 44, 'Space  Maps');
      }
    }
  };

  const stoneButton = (id: string, x: number, y: number, w: number, h: number, label: string) => {
    buttons.push({ id, x, y, w, h });
    const img = cached('stone' + label + (isHot(id) ? 'h' : ''), w, h, (g) => {
      stoneSlab(g, 0, 0, w, h, label.length * 5);
      chisel(g, label, w / 2, h / 2 + 6, 17);
      if (isHot(id)) {
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fillRect(4, 4, w - 8, h - 8);
      }
    });
    blit(img, x, y);
  };

  const renderPause = () => {
    ctx.fillStyle = 'rgba(14,10,24,0.62)';
    ctx.fillRect(0, 0, W, H);
    blit(cached('pauseboard', 500, 420, (g) => {
      woodBoard(g, 0, 0, 500, 420, { seed: 14, planks: 5, ruff: 2 });
      brassCorner(g, 4, 4, 1, 1, 30);
      brassCorner(g, 496, 4, -1, 1, 30);
      brassCorner(g, 4, 416, 1, -1, 30);
      brassCorner(g, 496, 416, -1, -1, 30);
      parchment(g, 40, 70, 420, 232, 88, { ruff: 3 });
      bolt(g, 52, 80, 3.4, 1);
      bolt(g, 448, 82, 3.4, 2);
      carve(g, 'PAUSED', 250 - carvedWidth('PAUSED', 40, 6) / 2, 16, 40, { seed: 5, tilt: 5 });
    }), W / 2 - 250, 80);
    const lines: [string, string][] = [
      ['Arrows / WASD, mouse', 'move the cursor'],
      ['1-6 or the tiles', 'choose a tower'],
      ['Space / Enter / click', 'build or select'],
      ['U · X · T', 'upgrade · sell · aim'],
      ['N', 'blow the horn: next wave'],
      ['F · M', 'speed · sound'],
      ['Esc · right click', 'cancel'],
    ];
    inkText(ctx, 'The Murk waits too.', W / 2, 180, 17, '#3a2414', 'center', 'bold', true);
    lines.forEach(([k, v], i) => {
      inkText(ctx, k, W / 2 - 12, 208 + i * 22, 14, '#3a2414', 'right', 'bold');
      inkText(ctx, v, W / 2 + 4, 208 + i * 22, 14, '#5a3a1a', 'left', 'normal', true);
    });
    hangingPlaque('resume', W / 2 - 220, 404, 140, 44, 'Resume (P)', { size: 16 });
    hangingPlaque('quit', W / 2 - 70, 404, 140, 44, 'Quit (Q)', { size: 16 });
    hangingPlaque('more', W / 2 + 80, 404, 140, 44, 'More games', { size: 15 });
    discButton('mute', W / 2 + 210, 108, 16, () => bellIcon(ctx, W / 2 + 210, 108, 0.8, sfx.isMuted));
  };

  const render = () => {
    const t0 = performance.now();
    buttons = [];
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (scene === 'title') renderTitle();
    else if (scene === 'select') renderSelect();
    else if (scene === 'towers') renderTowers();
    else if (world) {
      renderMap();
      renderPanel();
      if (scene === 'paused') {
        buttons = [];
        renderPause();
      } else if (scene === 'won' || scene === 'lost') {
        buttons = [];
        renderEnd();
      }
    }
    if (hintTime > 0 && scene === 'select') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, hintTime * 2);
      inkText(ctx, hint, W / 2, 452, 15, '#8a1a10', 'center', 'bold', true);
      ctx.restore();
    }
    frameMs = frameMs * 0.95 + (performance.now() - t0) * 0.05;
  };

  const loop: Loop = createLoop({ update, render });
  loop.start();
  render();

  const clearHooks = exposeTestHooks(SLUG, () => ({
    state: scene,
    score: world?.score ?? 0,
    level: (world?.mapIndex ?? mapChoice) + 1,
    wave: world?.wave ?? 0,
    lives: world?.lives ?? START_LIVES,
    gold: world?.gold ?? 0,
    phase: world?.phase ?? 'none',
    towers: world?.towers.length ?? 0,
    enemies: world?.enemies.length ?? 0,
    kills: world?.kills ?? 0,
    cursor: [cursor[0], cursor[1]],
    buildKind,
    selected: selected?.kind ?? null,
    selectedLevel: selected ? selected.level + 1 : 0,
    speed,
    unlocked: save.unlocked,
    stars: [...save.stars],
    frameMs: Math.round(frameMs * 100) / 100,
    ticks: loop.ticks,
  }));

  cleanup = () => {
    loop.stop();
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
