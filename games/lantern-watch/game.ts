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
  CREAM,
  GRAPE,
  INK,
  LIME,
  PINK,
  RED,
  RES,
  SKY,
  SUN,
  TANGERINE,
  drawEffect,
  drawEnemy,
  drawEnemyShape,
  drawGreatLantern,
  drawShot,
  drawTower,
  drawWater,
  makeCanvas,
  paintBackground,
  paintBuildGrid,
  rng,
  sparkle,
  type Mood,
} from './render';
import {
  button as candyButton,
  cloud,
  coinButton,
  easeOutBack,
  easeOutElastic,
  hills,
  hudPlain,
  hudText,
  inked,
  ellipsePath,
  keycap,
  letters,
  lightOf,
  panel,
  playButton,
  shadowOf,
  sky,
  spring,
  starShape,
  sunburst,
  wobblyRect,
  type CoinGlyph,
} from './flash-art';

const SLUG = 'lantern-watch';
const W = 960;
const H = 600;
const PX = MAP_W;
const PW = W - MAP_W;

type Scene = 'title' | 'select' | 'playing' | 'paused' | 'won' | 'lost';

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
  shape?: 'dot' | 'rect' | 'star';
  rot?: number;
  vr?: number;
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
  max?: number;
}

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  canvas.width = W * RES;
  canvas.height = H * RES;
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
  let bg: HTMLCanvasElement | null = null;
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
  let mapPreviews: HTMLCanvasElement[] = [];
  let botTicks = 0;
  const repeat = { dir: '', held: 0 };
  const lastSound = new Map<string, number>();

  let gridCanvas: HTMLCanvasElement | null = null;
  let showHow = false;
  let titleFocus = 0;
  let mouseX = -1;
  let mouseY = -1;
  let pressedId = '';
  let hoverId = '';
  let leakT = 0;
  let irisT = 1;
  let boardCanvas: HTMLCanvasElement | null = null;
  let titleBg: HTMLCanvasElement | null = null;
  const springs = new Map<string, { v: number; x: number }>();
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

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
      sfx.tone({ freq: 196, duration: 0.07, type: 'triangle', volume: 0.12 });
      sfx.tone({ freq: 294, duration: 0.09, type: 'triangle', volume: 0.1, delay: 0.06 });
    },
    upgrade() {
      sfx.sequence([523, 659, 784, 1046], 0.05, { type: 'triangle', volume: 0.08 });
    },
    sell() {
      sfx.sequence([988, 659], 0.06, { type: 'square', volume: 0.05 });
    },
    error() {
      if (play('err', 0.15)) sfx.tone({ freq: 140, duration: 0.12, type: 'square', volume: 0.06 });
    },
    click() {
      sfx.tone({ freq: 520, slideTo: 880, duration: 0.06, type: 'triangle', volume: 0.07 });
    },
    tick() {
      if (play('tick', 0.06)) sfx.tone({ freq: 1200, duration: 0.025, type: 'sine', volume: 0.035 });
    },
    thunk() {
      sfx.tone({ freq: 220, slideTo: 110, duration: 0.1, type: 'triangle', volume: 0.12 });
      sfx.tone({ freq: 880, duration: 0.05, type: 'square', volume: 0.03, delay: 0.02 });
    },
    waveStart() {
      sfx.sequence([294, 392, 294, 440], 0.11, { type: 'sawtooth', volume: 0.05 });
    },
    waveClear() {
      sfx.sequence([523, 659, 784], 0.09, { type: 'triangle', volume: 0.08 });
    },
    win() {
      sfx.sequence([523, 659, 784, 1046, 0, 784, 1046, 1318], 0.12, { type: 'triangle', volume: 0.1 });
    },
    lose() {
      sfx.sequence([392, 330, 262, 196], 0.22, { type: 'sawtooth', volume: 0.07 });
    },
  };

  // ---------- helpers ----------
  const setScene = (next: Scene) => {
    if (!reduceMotion && next !== 'paused' && !(scene === 'paused' && next === 'playing')) irisT = 0;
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
    gridCanvas = paintBuildGrid(world);
    bot = autoplay ? new Bot(world, STRATEGIES.balanced) : null;
    cursor = defaultCursor(world);
    buildKind = null;
    selected = null;
    particles = [];
    effects = [];
    banners = [];
    endTimer = 0;
    newBest = false;
    lastBest = save.best[index] ?? 0;
    setScene('playing');
    banners.push({ text: MAPS[index].name, sub: 'Build towers with 1-6, then press N', t: 3.2, color: SUN });
  };

  const defaultCursor = (w: World): [number, number] => {
    for (const [c, r] of [[9, 5], [8, 5], [9, 9], [6, 5], [10, 5]] as [number, number][]) if (w.canBuild(c, r)) return [c, r];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (w.canBuild(c, r)) return [c, r];
    return [0, 0];
  };

  const ensurePreviews = () => {
    if (mapPreviews.length) return;
    mapPreviews = MAPS.map((_, i) => {
      const w = new World(i);
      const [c, g] = makeCanvas(228, 180);
      g.drawImage(paintBackground(w), 0, 0, 228, 180);
      g.save();
      g.scale(228 / MAP_W, 180 / MAP_H);
      drawGreatLantern(g, w.lantern.x, w.lantern.y + 16, 90, { time: 0, mood: 'happy' });
      g.restore();
      return c;
    });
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
    burst(t.x, t.y - 10, TOWERS[t.kind].color, 22, 110);
  };

  const trySell = (t: Tower | null) => {
    if (!world || !t) return;
    const value = world.sell(t);
    if (selected === t) selected = null;
    sound.sell();
    floatText(t.x, t.y - 20, `+${value}`, '#ffd54a');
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
      particles = [];
      confetti(reduceMotion ? 30 : 90);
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
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0, max: 0.4 + Math.random() * 0.4, color, size: 3 + Math.random() * 3, gravity: 160, shape: n >= 20 && i % 3 === 0 ? 'star' : 'dot' });
    }
  };
  const floatText = (x: number, y: number, text: string, color: string) => {
    particles.push({ x, y, vx: 0, vy: -34, life: 0, max: 0.9, color, size: 16, text, gravity: 0 });
  };
  const confetti = (n: number) => {
    const colors = [SUN, TANGERINE, PINK, SKY, LIME, GRAPE];
    for (let i = 0; i < n && particles.length < 500; i++) {
      particles.push({ x: Math.random() * W, y: -10 - Math.random() * 120, vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 80, life: 0, max: 4, color: colors[i % colors.length], size: 7 + Math.random() * 5, gravity: 20, shape: 'rect', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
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
          burst(e.x, e.y, '#4a2a9a', boss ? 40 : 6, boss ? 200 : 90);
          burst(e.x, e.y, '#a57bff', boss ? 24 : 3, boss ? 160 : 70);
          floatText(e.x, e.y - 14, `+${e.bounty}`, SUN);
          if (boss) {
            shake = 0.5;
            banners.push({ text: 'Boss down!', sub: `${ENEMIES[e.kind].name} dispelled, +${e.bounty} gold`, t: 2.2, color: SUN });
          }
          sound.kill(boss);
          break;
        }
        case 'leak':
          shake = Math.min(0.6, shake + 0.25 + e.lives * 0.03);
          leakT = 0.45;
          sound.leak();
          if (world) {
            burst(world.lantern.x, world.lantern.y - 20, '#4a2a9a', 12, 110);
            floatText(world.lantern.x, world.lantern.y - 64, `-${e.lives}`, RED);
          }
          break;
        case 'waveStart': {
          sound.waveStart();
          const boss = WAVES[e.wave - 1].some((g) => ENEMIES[g.kind].boss);
          banners.push({ text: `Wave ${e.wave}`, sub: boss ? 'Something big is coming!' : waveSummary(e.wave - 1), t: 2, color: boss ? PINK : SUN });
          break;
        }
        case 'waveClear':
          if (e.wave < TOTAL_WAVES) {
            sound.waveClear();
            banners.push({ text: 'Wave clear!', sub: `+${e.bonus} gold. Press N for wave ${e.wave + 1}`, t: 2.4, color: LIME });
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
    mouseX = x;
    mouseY = y;
    hoverShop = null;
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

  const onMouseUp = () => {
    pressedId = '';
  };

  const onMouseDown = (ev: MouseEvent) => {
    canvas.focus();
    const [x, y] = toCanvas(ev);
    mouseX = x;
    mouseY = y;
    pressedId = hitButton(x, y)?.id ?? '';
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
    if (scene === 'title' && showHow) {
      showHow = false;
      sound.click();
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
    if (id.startsWith('map:')) {
      const i = Number(id.slice(4));
      if (i < save.unlocked) {
        if (mapChoice === i) {
          sound.click();
          startMap(i);
        } else {
          mapChoice = i;
          sound.click();
        }
      } else sound.error();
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
        sound.click();
        showHow = false;
        return setScene('select');
      case 'howto':
        sound.click();
        showHow = true;
        return;
      case 'closehow':
        sound.click();
        showHow = false;
        return;
      case 'back':
        sound.click();
        return setScene('title');
      case 'go':
        if (mapChoice < save.unlocked) {
          sound.click();
          startMap(mapChoice);
        } else {
          sound.error();
          flashHint(`Win ${MAPS[mapChoice - 1].name} to unlock this map.`);
        }
        return;
    }
  };

  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  // ---------- update ----------
  const update = (dt: number) => {
    time += dt;
    sceneTime += dt;
    hintTime = Math.max(0, hintTime - dt);
    shake = Math.max(0, shake - dt);
    leakT = Math.max(0, leakT - dt);
    irisT = Math.min(1, irisT + dt / 0.45);

    switch (scene) {
      case 'title':
        if (autoplay) startMap(Math.max(0, Math.min(MAPS.length - 1, Number(autoplayParam) || 0)));
        else if (showHow) {
          if (confirm() || pressed('Escape', 'KeyH')) {
            sound.click();
            showHow = false;
          }
        } else {
          if (pressed('ArrowDown', 'ArrowUp', 'KeyS', 'KeyW', 'Tab')) {
            titleFocus = 1 - titleFocus;
            sound.tick();
          }
          if (pressed('KeyH')) titleFocus = 1;
          if (pressed('KeyM')) sfx.toggleMuted();
          if (confirm() || pressed('KeyH')) {
            sound.click();
            if (titleFocus === 1) showHow = true;
            else setScene('select');
          }
        }
        break;
      case 'select':
        ensurePreviews();
        if (pressed('ArrowLeft', 'KeyA')) mapChoice = Math.max(0, mapChoice - 1);
        if (pressed('ArrowRight', 'KeyD')) mapChoice = Math.min(MAPS.length - 1, mapChoice + 1);
        if (pressed('Escape')) setScene('title');
        if (pressed('KeyM')) sfx.toggleMuted();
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
        if (scene === 'won' && !reduceMotion && Math.random() < dt * 6) confetti(3);
        break;
    }

    for (const p of particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.985;
      if (p.vr) p.rot = (p.rot ?? 0) + p.vr * dt;
    }
    particles = particles.filter((p) => p.life < p.max);
    for (const e of effects) e.life += dt;
    effects = effects.filter((e) => e.life < e.max);
    for (const b of banners) b.t -= dt;
    while (banners.length > 1 && banners[0].t < 1.6) banners.shift();
    banners = banners.filter((b) => b.t > 0);

    stepSprings(dt);
    keys.endFrame();
  };

  // ---------- render ----------
  let focusIds = new Set<string>();
  let nextFocus = new Set<string>();
  let mouseHover = '';
  let starsStamped = 0;
  const clamp1 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
  const popIn = (delay: number, dur = 0.4) => (reduceMotion ? 1 : easeOutElastic(clamp1((sceneTime - delay) / dur)));
  const HEAVY = '900 15px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';

  /** Registers a clickable box, returns its sprung hover amount. */
  const reg = (id: string, x: number, y: number, w: number, h: number, focused = false): number => {
    buttons.push({ id, x, y, w, h });
    const over = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
    if (over) mouseHover = id;
    if (over || focused) nextFocus.add(id);
    let sp = springs.get(id);
    if (!sp) {
      sp = { v: 0, x: 0 };
      springs.set(id, sp);
    }
    return sp.x;
  };

  /** Candy button with a custom label drawn inside the same hover transform. */
  const btn = (id: string, x: number, y: number, w: number, h: number, color: string, label: string | ((cy: number) => void), o: { focused?: boolean; enabled?: boolean; size?: number; scale?: number; seed?: number } = {}) => {
    const enabled = o.enabled !== false;
    const hv = reg(id, x, y, w, h, o.focused);
    const pressedNow = pressedId === id && enabled;
    const sc = o.scale ?? 1;
    if (sc <= 0.01) return;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(sc, sc);
    ctx.translate(-(x + w / 2), -(y + h / 2));
    candyButton(ctx, { x, y, w, h }, typeof label === 'string' ? label : '', { color: enabled ? color : '#d9cdb0', hover: enabled ? hv : 0, pressed: pressedNow, seed: o.seed ?? id.length * 3 + 1, labelSize: o.size });
    if (typeof label !== 'string') {
      const lip = Math.round(h * 0.14);
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      const s = 1 + (enabled ? hv : 0) * 0.08;
      ctx.scale(s, s);
      ctx.rotate((enabled ? hv : 0) * Math.sin((o.seed ?? id.length * 3 + 1) * 3.1) * 0.03);
      label(-lip / 2 + (pressedNow ? lip * 0.7 : 0));
      ctx.restore();
    }
    ctx.restore();
  };

  const coin = (id: string, cx: number, cy: number, r: number, glyph: CoinGlyph, color = SUN, scale = 1) => {
    const hv = reg(id, cx - r, cy - r, r * 2, r * 2);
    if (scale <= 0.01) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    coinButton(ctx, 0, 0, r, glyph, { color, hover: hv, pressed: pressedId === id });
    ctx.restore();
  };

  const wrapLines = (s: string, maxW: number, size: number): string[] => {
    ctx.font = HEAVY.replace('15px', `${size}px`);
    const out: string[] = [];
    let line = '';
    for (const word of s.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    if (line) out.push(line);
    return out;
  };

  const coinIcon = (x: number, y: number, r: number) => {
    inked(ctx, ellipsePath(x, y, r, r), SUN, { b: { x: x - r, y: y - r, w: r * 2, h: r * 2 }, ink: INK, line: 2, shade: 0.16 });
    ctx.strokeStyle = shadowOf(SUN, 0.45);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  };

  const flagIcon = (x: number, y: number) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 11);
    ctx.lineTo(x - 6, y - 11);
    ctx.stroke();
    const p = new Path2D();
    p.moveTo(x - 5, y - 11);
    p.quadraticCurveTo(x + 3, y - 14, x + 11, y - 8);
    p.quadraticCurveTo(x + 3, y - 4, x - 5, y - 2);
    p.closePath();
    inked(ctx, p, RED, { b: { x: x - 5, y: y - 14, w: 16, h: 12 }, ink: INK, line: 2, shade: 0.2, gloss: false });
  };

  const statIcon = (kind: 'dmg' | 'range' | 'reload', x: number, y: number) => {
    if (kind === 'dmg') {
      sparkle(ctx, x, y, 8, RED);
    } else if (kind === 'range') {
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = SKY;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      inked(ctx, ellipsePath(x, y, 7.5, 7.5), CREAM, { b: { x: x - 7.5, y: y - 7.5, w: 15, h: 15 }, ink: INK, line: 2, shade: 0.14, gloss: false });
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 4.5);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 3.5, y + 1.5);
      ctx.stroke();
    }
  };

  const arrowCap = (x: number, y: number, dir: number) => {
    keycap(ctx, x, y, 26, 28, '');
    ctx.save();
    ctx.translate(x + 13, y + 11);
    ctx.rotate(dir);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-3.5, -5);
    ctx.lineTo(-3.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const tag = (s: string, cx: number, cy: number, size: number, color: string) => {
    ctx.font = HEAVY.replace('15px', `${size}px`);
    const tw = ctx.measureText(s).width + 32;
    const p = wobblyRect(cx - tw / 2, cy - size, tw, size * 2, 10, 1.2, s.length);
    ctx.save();
    ctx.fillStyle = 'rgba(30,16,48,0.3)';
    ctx.translate(3, 4);
    ctx.fill(p);
    ctx.restore();
    inked(ctx, p, CREAM, { b: { x: cx - tw / 2, y: cy - size, w: tw, h: size * 2 }, ink: INK, line: 3, shade: 0.12, gloss: false });
    hudPlain(ctx, s, cx, cy + 1, size, color, 'center');
  };

  const bouncingArrow = (x: number, y: number, dir: 'down' | 'right') => {
    const b = Math.abs(Math.sin(time * 6)) * 7;
    ctx.save();
    ctx.translate(x + (dir === 'right' ? -b : 0), y + (dir === 'down' ? -b : 0));
    if (dir === 'right') ctx.rotate(-Math.PI / 2);
    const p = new Path2D();
    p.moveTo(-12, -10);
    p.lineTo(12, -10);
    p.lineTo(0, 6);
    p.closePath();
    inked(ctx, p, SUN, { b: { x: -12, y: -10, w: 24, h: 16 }, ink: INK, line: 3, shade: 0.16, gloss: false });
    ctx.restore();
  };

  /* ---- static layers ---- */
  let skyLayer: HTMLCanvasElement | null = null;
  const paintSky = () => {
    const [c, g] = makeCanvas(W, H);
    sky(g, W, H, '#6b50e0', '#ffb98f');
    // the big cartoon moon
    const mx = 92;
    const my = 92;
    inked(g, ellipsePath(mx, my, 54, 54), CREAM, { b: { x: mx - 54, y: my - 54, w: 108, h: 108 }, ink: INK, line: 5, shade: 0.12, gloss: false });
    g.fillStyle = shadowOf(CREAM, 0.2);
    g.strokeStyle = shadowOf(CREAM, 0.4);
    g.lineWidth = 2.5;
    for (const [dx, dy, r] of [[-16, -10, 11], [18, 14, 8], [10, -24, 5]]) {
      g.beginPath();
      g.arc(mx + dx, my + dy, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    return c;
  };
  const paintTitleGround = () => {
    const [c, g] = makeCanvas(W, H);
    hills(g, W, H, 430, 28, '#9d8cf2', { seed: 4, ink: shadowOf('#9d8cf2', 0.45) });
    // cottages on the back hill, windows lit by the Watch
    const house = (x: number, y: number, w: number, roof: string, seed: number) => {
      const h = w * 0.8;
      const wall = wobblyRect(x - w / 2, y - h, w, h, 4, 1.2, seed);
      inked(g, wall, '#f4dcc0', { b: { x: x - w / 2, y: y - h, w, h }, ink: INK, line: 3.5, shade: 0.18, gloss: false });
      const rp = new Path2D();
      rp.moveTo(x - w / 2 - 9, y - h + 3);
      rp.lineTo(x, y - h - w * 0.55);
      rp.lineTo(x + w / 2 + 9, y - h + 3);
      rp.closePath();
      inked(g, rp, roof, { b: { x: x - w / 2 - 9, y: y - h - w * 0.55, w: w + 18, h: w * 0.55 }, ink: INK, line: 3.5, shade: 0.16, gloss: false });
      const win = wobblyRect(x - w * 0.18, y - h * 0.68, w * 0.36, h * 0.36, 3, 0.8, seed + 1);
      inked(g, win, SUN, { b: { x: x - w * 0.18, y: y - h * 0.68, w: w * 0.36, h: h * 0.36 }, ink: INK, line: 3, shade: 0.2, gloss: false });
      g.strokeStyle = INK;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x, y - h * 0.68);
      g.lineTo(x, y - h * 0.32);
      g.stroke();
    };
    house(60, 440, 64, RED, 3);
    house(150, 452, 48, '#ff8fc8', 9);
    hills(g, W, H, 512, 16, '#5ccf84', { seed: 11, tufts: true, ink: INK });
    // the lane winding in from the left to the hero's feet
    const road = new Path2D();
    road.moveTo(-20, 548);
    road.bezierCurveTo(140, 548, 260, 600, 480, 584);
    road.bezierCurveTo(640, 572, 760, 600, 990, 590);
    g.lineCap = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 46;
    g.stroke(road);
    g.strokeStyle = shadowOf('#f3c27a', 0.3);
    g.lineWidth = 38;
    g.stroke(road);
    g.save();
    g.translate(-1, -3);
    g.strokeStyle = '#f3c27a';
    g.lineWidth = 33;
    g.stroke(road);
    g.restore();
    return c;
  };

  const ensureLayers = () => {
    if (!skyLayer) skyLayer = paintSky();
    if (!titleBg) titleBg = paintTitleGround();
  };

  const drawBackdrop = (burstX: number, burstY: number) => {
    ensureLayers();
    ctx.drawImage(skyLayer!, 0, 0, W, H);
    sunburst(ctx, burstX, burstY, 760, 20, '#fff3cf', reduceMotion ? 0.2 : time * 0.15, 0.2);
    const drift = reduceMotion ? 0 : time * 9;
    cloud(ctx, ((260 + drift) % (W + 240)) - 120, 150, 34, { fill: '#f6eaff', ink: '#8f7fe0', seed: 3 });
    cloud(ctx, ((720 + drift * 0.7) % (W + 240)) - 120, 110, 26, { fill: '#f6eaff', ink: '#8f7fe0', seed: 8 });
    ctx.drawImage(titleBg!, 0, 0, W, H);
  };

  const heroBlink = (offset = 0) => ((time + offset) % 3.3 < 0.12 ? 1 : 0);

  const controlsGrid = (x: number, y: number) => {
    const row = (cx: number, cy: number, caps: (string | number)[], label: string, labelX: number) => {
      let kx = cx;
      for (const k of caps) {
        if (typeof k === 'number') {
          arrowCap(kx, cy - 14, k);
          kx += 30;
        } else if (k === '-') {
          hudPlain(ctx, '-', kx + 4, cy - 2, 16, INK, 'center');
          kx += 10;
        } else {
          const w = k.length > 1 ? 64 : 26;
          keycap(ctx, kx, cy - 14, w, 28, k, { size: k.length > 1 ? 13 : 15 });
          kx += w + 4;
        }
      }
      hudPlain(ctx, label, cx + labelX, cy - 1, 15, INK);
    };
    const L: [(string | number)[], string][] = [
      [[Math.PI, 0, -Math.PI / 2, Math.PI / 2], 'MOVE'],
      [['1', '-', '6'], 'PICK TOWER'],
      [['SPACE'], 'BUILD'],
      [['U'], 'UPGRADE'],
      [['X'], 'SELL'],
    ];
    const R: [(string | number)[], string][] = [
      [['N'], 'NEXT WAVE'],
      [['T'], 'TARGET'],
      [['F'], 'SPEED'],
      [['P'], 'PAUSE'],
      [['M'], 'SOUND'],
    ];
    L.forEach(([caps, label], i) => row(x, y + i * 36, caps, label, 128));
    R.forEach(([caps, label], i) => row(x + 272, y + i * 36, caps, label, 38));
  };

  const tint = () => {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#3b2a8f';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  /* ---- title ---- */
  const renderTitle = () => {
    drawBackdrop(480, 330);
    // the Murk creeping along the lane on the left
    const creep = (kind: EnemyKind, x: number, y: number, scale: number, phase: number) => {
      ctx.save();
      const bob = reduceMotion ? 0 : Math.abs(Math.sin(time * 3 + phase)) * -4;
      ctx.translate(x, y + bob);
      ctx.scale(scale, scale);
      drawEnemyShape(ctx, kind, time * 5 + phase, 0, 0, heroBlink(phase), true);
      ctx.restore();
    };
    creep('moth', 118, 330, 2.4, 1);
    creep('hulk', 62, 500, 2.3, 0);
    creep('smudge', 168, 536, 2.5, 2);
    creep('skitter', 256, 556, 2.0, 3);
    ctx.save();
    ctx.translate(872, 548);
    ctx.scale(1.9, 1.9);
    drawTower(ctx, 'wick', 2, 0, 0, time, Math.PI * 0.85, 0, 3);
    ctx.restore();

    const bob = reduceMotion ? 0 : Math.sin(time * 4) * 0.025;
    drawGreatLantern(ctx, 480, 580, 255, { time, mood: 'happy', lookX: -0.7, lookY: 0.3, blink: heroBlink(), squash: bob, wave: !reduceMotion });

    const appear = reduceMotion ? undefined : clamp1(sceneTime / 0.6);
    letters(ctx, 'LANTERN', 480, 92, { size: 90, fill: SUN, seed: 11, tracking: -6, appear, time: reduceMotion ? 0 : time, depth: 14 });
    letters(ctx, 'WATCH', 480, 200, { size: 90, fill: SKY, seed: 23, tracking: -6, appear: appear === undefined ? undefined : clamp1(sceneTime / 0.6 - 0.08), time: reduceMotion ? 0 : time + 1, depth: 14 });

    // buttons in the right third
    const playHv = reg('start', 808, 228, 124, 124, titleFocus === 0 && !showHow);
    const ps = popIn(0.25);
    if (ps > 0.01) {
      ctx.save();
      ctx.translate(870, 290);
      ctx.scale(ps, ps);
      playButton(ctx, 0, 0, 60, LIME, playHv, INK);
      ctx.restore();
    }
    btn('howto', 788, 388, 164, 58, TANGERINE, 'HOW TO PLAY', { focused: titleFocus === 1 && !showHow, size: 17, scale: popIn(0.33), seed: 4 });
    if (!showHow && sceneTime > 0.7) bouncingArrow(titleFocus === 0 ? 790 : 770, titleFocus === 0 ? 290 : 414, 'right');

    coin('mute', 920, 40, 24, sfx.isMuted ? 'muted' : 'speaker', SUN, popIn(0.4));
    const totalStars = save.stars.reduce((a, b) => a + b, 0);
    if (totalStars > 0) {
      starShape(ctx, 806, 40, 17, SUN);
      hudText(ctx, `${totalStars}/9`, 828, 41, 20, '#ffffff', INK, 'left');
    }
    if (showHow) renderHowTo();
  };

  const renderHowTo = () => {
    tint();
    const x = W / 2 - 290;
    const y = 40;
    panel(ctx, { x, y, w: 580, h: 520 }, { tilt: -0.012, seed: 6 });
    letters(ctx, 'HOW TO PLAY', W / 2, 92, { size: 40, fill: SUN, seed: 5, tracking: -4, depth: 9 });
    // the idea, as a picture: the Murk walks the road, towers stop it, the lantern must stay lit
    const ry = 196;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(x + 70, ry);
    ctx.lineTo(x + 470, ry);
    ctx.stroke();
    ctx.strokeStyle = '#f3c27a';
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(x + 92, ry - 6);
    ctx.scale(1.7, 1.7);
    drawEnemyShape(ctx, 'smudge', time * 5, 0, 0, 0, true);
    ctx.restore();
    ctx.save();
    ctx.translate(x + 170, ry - 2);
    ctx.scale(1.5, 1.5);
    drawEnemyShape(ctx, 'skitter', time * 5, 0, 0, 0, true);
    ctx.restore();
    drawTower(ctx, 'wick', 1, x + 290, ry - 40, time, Math.PI * 0.8, 0, 1);
    drawTower(ctx, 'bell', 0, x + 360, ry + 48, time, Math.PI, 0, 2);
    drawGreatLantern(ctx, x + 500, ry + 26, 74, { time, mood: 'happy', lookX: -1, blink: heroBlink(1), halo: true });
    for (const [px, py] of [[x + 240, ry - 22]] as [number, number][]) sparkle(ctx, px, py, 8, SUN);
    controlsGrid(x + 52, 290);
    btn('closehow', W / 2 - 90, 478, 180, 58, LIME, 'GOT IT', { focused: true, seed: 2 });
  };

  /* ---- map select ---- */
  const renderSelect = () => {
    drawBackdrop(480, 300);
    const appear = reduceMotion ? undefined : clamp1(sceneTime / 0.45);
    letters(ctx, 'PICK A MAP', 480, 60, { size: 54, fill: SUN, seed: 9, tracking: -5, appear, time: reduceMotion ? 0 : time, depth: 11 });
    MAPS.forEach((m, i) => {
      const w = 258;
      const h = 356;
      const x = 480 + (i - 1) * 296 - w / 2;
      const yIn = reduceMotion ? 0 : (1 - easeOutBack(clamp1((sceneTime - 0.08 * i) / 0.35))) * 500;
      const y = 120 + yIn;
      const locked = i >= save.unlocked;
      const active = i === mapChoice;
      const hv = reg(`map:${i}`, x, y, w, h, active);
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(1 + hv * 0.04, 1 + hv * 0.04);
      ctx.rotate([-0.025, 0.012, -0.01][i] + hv * 0.01);
      ctx.translate(-w / 2, -h / 2);
      const frame = wobblyRect(0, 0, w, h, 16, 2, 30 + i);
      ctx.save();
      ctx.fillStyle = 'rgba(30,16,48,0.3)';
      ctx.translate(6, 8);
      ctx.fill(frame);
      ctx.restore();
      inked(ctx, frame, active ? SUN : CREAM, { b: { x: 0, y: 0, w, h }, ink: INK, line: 4, shade: 0.06, gloss: false });
      const preview = wobblyRect(15, 15, 228, 180, 8, 0, 3);
      if (mapPreviews[i]) {
        ctx.save();
        ctx.clip(preview);
        ctx.drawImage(mapPreviews[i], 15, 15, 228, 180);
        if (locked) {
          ctx.fillStyle = '#d9cdb0';
          ctx.fillRect(15, 15, 228, 180);
        }
        ctx.restore();
      }
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke(preview);
      if (locked) {
        // padlock
        const lx = w / 2;
        const ly = 84;
        ctx.lineWidth = 10;
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.arc(lx, ly, 17, Math.PI, 0);
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#b8c4e0';
        ctx.stroke();
        const body = wobblyRect(lx - 26, ly - 2, 52, 42, 8, 1, 2);
        inked(ctx, body, SUN, { b: { x: lx - 26, y: ly - 2, w: 52, h: 42 }, ink: INK, line: 4, shade: 0.16 });
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(lx, ly + 15, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(lx - 2.5, ly + 15, 5, 12);
        hudPlain(ctx, `Win ${MAPS[i - 1].name}`, w / 2, 152, 15, INK, 'center');
        hudPlain(ctx, 'to unlock', w / 2, 172, 15, INK, 'center');
      }
      hudText(ctx, m.name, 18, 222, 20, locked ? '#d9cdb0' : '#ffffff', INK, 'left');
      // difficulty: one Murk face per level of danger
      for (let d = 0; d <= i; d++) {
        ctx.save();
        ctx.translate(30 + d * 30, 266);
        ctx.scale(1.1, 1.1);
        drawEnemyShape(ctx, 'smudge', 0, 0, 0, 0);
        ctx.restore();
      }
      for (let s = 0; s < 3; s++) starShape(ctx, 158 + s * 34, 264, 14, s < (save.stars[i] ?? 0) ? SUN : '#d9cdb0');
      if (save.best[i]) hudPlain(ctx, `Best ${save.best[i].toLocaleString('en-US')}`, 18, 318, 15, INK);
      else if (!locked) hudPlain(ctx, 'Not won yet', 18, 318, 15, shadowOf(CREAM, 0.6));
      ctx.restore();
      if (active && sceneTime > 0.4) bouncingArrow(x + w / 2, y - 14, 'down');
    });
    btn('go', 480 - 105, 500, 210, 66, mapChoice < save.unlocked ? LIME : '#d9cdb0', 'PLAY', { focused: true, scale: popIn(0.3), seed: 5 });
    coin('back', 44, 44, 26, 'back', SUN, popIn(0.2));
    coin('mute', 916, 44, 24, sfx.isMuted ? 'muted' : 'speaker', SUN, popIn(0.25));
    if (hintTime > 0) tag(hint, W / 2, 586 - 6, 15, '#b8321a');
  };

  /* ---- the map ---- */
  const heroMood = (w: World): Mood => {
    if (w.phase === 'lost') return 'out';
    if (w.phase === 'won') return 'cheer';
    if (leakT > 0) return 'hit';
    if (w.lives <= 5) return 'scared';
    if (w.lives <= 12) return 'worried';
    return 'happy';
  };

  const renderMap = () => {
    const w = world!;
    ctx.save();
    if (shake > 0 && !reduceMotion) ctx.translate((Math.random() - 0.5) * shake * 10, (Math.random() - 0.5) * shake * 10);
    ctx.drawImage(bg!, 0, 0, MAP_W, MAP_H);
    drawWater(ctx, w, time);
    if (buildKind && scene === 'playing' && gridCanvas) ctx.drawImage(gridCanvas, 0, 0, MAP_W, MAP_H);

    const [cc, cr] = cursor;
    const showCursor = scene === 'playing' && (mouseOnMap || !hoverShop);
    const under = w.towerAt(cc, cr);
    const rangeOf = (t: Tower) => TOWERS[t.kind].levels[t.level].range;
    const ring = (x: number, y: number, r: number, ok: boolean) => {
      ctx.save();
      ctx.fillStyle = ok ? '#ffffff' : RED;
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 3;
      ctx.strokeStyle = ok ? '#ffffff' : RED;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * 20;
      ctx.stroke();
      ctx.restore();
    };
    if (selected) ring(selected.x, selected.y, rangeOf(selected), true);
    if (showCursor) {
      if (buildKind && !under) {
        const ok = w.canBuild(cc, cr) && w.gold >= TOWERS[buildKind].levels[0].cost;
        ring(cc * TILE + TILE / 2, cr * TILE + TILE / 2, TOWERS[buildKind].levels[0].range, ok);
      } else if (under && under !== selected) ring(under.x, under.y, rangeOf(under), true);
    }

    const items: { y: number; draw: () => void }[] = [];
    for (const t of w.towers) items.push({ y: t.y, draw: () => drawTower(ctx, t.kind, t.level, t.x, t.y, time, t.aim, t.flash, t.id) });
    let look = { x: -0.5, y: 0.2 };
    let best = Infinity;
    for (const e of w.enemies) {
      const d = Math.hypot(e.x - w.lantern.x, e.y - w.lantern.y);
      if (d < best) {
        best = d;
        look = { x: (e.x - w.lantern.x) / (d || 1), y: (e.y - w.lantern.y) / (d || 1) };
      }
    }
    items.push({
      y: w.lantern.y + 10,
      draw: () => drawGreatLantern(ctx, w.lantern.x, w.lantern.y + 18, 58, { time, strength: w.lives / START_LIVES, mood: heroMood(w), lookX: look.x, lookY: look.y, blink: heroBlink(), squash: leakT > 0 ? -0.18 * (leakT / 0.45) : Math.sin(time * 4) * 0.02 }),
    });
    for (const e of w.enemies) if (!ENEMIES[e.kind].flying) items.push({ y: e.y, draw: () => drawEnemy(ctx, e, time) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    if (showCursor && buildKind && !under && w.canBuild(cc, cr)) {
      ctx.globalAlpha = 0.6;
      drawTower(ctx, buildKind, 0, cc * TILE + TILE / 2, cr * TILE + TILE / 2, time);
      ctx.globalAlpha = 1;
    }
    for (const e of w.enemies) if (ENEMIES[e.kind].flying) drawEnemy(ctx, e, time);

    for (const s of w.shots) drawShot(ctx, s, time);
    for (const e of effects) drawEffect(ctx, e);
    drawParticles(false);
    if (showCursor) {
      const bad = buildKind && !w.canBuild(cc, cr) && !under;
      const x = cc * TILE;
      const y = cr * TILE;
      const p = 1 + Math.abs(Math.sin(time * 5)) * 2;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [lw, col] of [[7, INK], [3.5, bad ? RED : SUN]] as [number, string][]) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = col;
        ctx.beginPath();
        for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const ox = x + sx * TILE + (sx ? p : -p);
          const oy = y + sy * TILE + (sy ? p : -p);
          ctx.moveTo(ox + (sx ? -10 : 10), oy);
          ctx.lineTo(ox, oy);
          ctx.lineTo(ox, oy + (sy ? -10 : 10));
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    const b = banners[0];
    if (b && scene === 'playing') {
      if (b.max === undefined) b.max = b.t;
      const age = b.max - b.t;
      const out = clamp1(b.t / 0.3);
      ctx.save();
      ctx.translate(MAP_W / 2, 270);
      ctx.scale(out, out);
      letters(ctx, b.text, 0, 0, { size: 46, fill: b.color, seed: b.text.length * 7, tracking: -4, appear: reduceMotion ? undefined : clamp1(age / 0.45), depth: 10 });
      if (age > 0.25) hudText(ctx, b.sub, 0, 52, 18, '#ffffff', INK, 'center');
      ctx.restore();
    }
    if (hintTime > 0 && scene === 'playing') {
      ctx.save();
      const s = reduceMotion ? 1 : easeOutBack(clamp1((2.2 - hintTime) / 0.25));
      ctx.translate(MAP_W / 2, MAP_H - 40);
      ctx.scale(s, Math.min(1, hintTime * 4) * s);
      tag(hint, 0, 0, 16, '#b8321a');
      ctx.restore();
    }
    if (autoplay) hudText(ctx, 'AUTOPLAY', 12, 18, 14, '#ffffff', INK);
  };

  const drawParticles = (overlay: boolean) => {
    for (const p of particles) {
      if (p.text) continue;
      if (overlay !== (p.shape === 'rect')) continue;
      const k = 1 - p.life / p.max;
      const s = p.shape === 'rect' ? 1 : Math.min(1, k * 3);
      if (s <= 0.02) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = INK;
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.rotate(p.rot ?? 0);
        ctx.scale(1, Math.abs(Math.cos((p.rot ?? 0) * 1.7)) + 0.2);
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
        ctx.strokeRect(-p.size / 2, -p.size / 3, p.size, (p.size * 2) / 3);
      } else if (p.shape === 'star') {
        sparkle(ctx, 0, 0, p.size * s * 1.2, p.color);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, (p.size / 2) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    if (overlay) return;
    for (const p of particles) {
      if (!p.text) continue;
      const k = p.life / p.max;
      const pop = reduceMotion ? 1 : easeOutBack(clamp1(k / 0.2), 2.4);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 3 * (1 - k));
      ctx.translate(p.x, p.y);
      ctx.scale(pop, pop);
      hudText(ctx, p.text, 0, 0, p.size, p.color, INK, 'center');
      ctx.restore();
    }
  };

  /* ---- side board ---- */
  const paintBoard = () => {
    const [c, g] = makeCanvas(PW, H);
    const woodC = '#c47a3a';
    g.fillStyle = woodC;
    g.fillRect(0, 0, PW, H);
    const rand = rng(5);
    for (let y = 0; y < H; y += 60) {
      g.fillStyle = lightOf(woodC, 0.12);
      g.fillRect(0, y, PW, 5);
      g.fillStyle = shadowOf(woodC, 0.25);
      g.fillRect(0, y + 55, PW, 5);
      g.strokeStyle = shadowOf(woodC, 0.35);
      g.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const gx = rand() * PW;
        const gy = y + 15 + rand() * 30;
        g.beginPath();
        g.moveTo(gx, gy);
        g.quadraticCurveTo(gx + 20, gy - 4, gx + 40, gy);
        g.stroke();
      }
      g.strokeStyle = INK;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, y + 60);
      g.lineTo(PW, y + 60);
      g.stroke();
    }
    g.fillStyle = INK;
    g.fillRect(0, 0, 5, H);
    return c;
  };

  const renderPanel = () => {
    const w = world!;
    if (!boardCanvas) boardCanvas = paintBoard();
    ctx.drawImage(boardCanvas, PX, 0, PW, H);

    // stats card
    const card = wobblyRect(PX + 10, 8, PW - 20, 108, 12, 1.5, 4);
    ctx.save();
    ctx.fillStyle = 'rgba(30,16,48,0.3)';
    ctx.translate(4, 5);
    ctx.fill(card);
    ctx.restore();
    inked(ctx, card, CREAM, { b: { x: PX + 10, y: 8, w: PW - 20, h: 108 }, ink: INK, line: 3.5, shade: 0.06, gloss: false });
    drawGreatLantern(ctx, PX + 32, 46, 30, { time, strength: w.lives / START_LIVES, mood: heroMood(w), blink: heroBlink(0.7), halo: false });
    hudText(ctx, `${w.lives}`, PX + 54, 32, 22, w.lives <= 5 ? RED : '#ffffff', INK);
    coinIcon(PX + 31, 64, 10);
    hudText(ctx, `${w.gold}`, PX + 54, 64, 22, SUN, INK);
    flagIcon(PX + 31, 94);
    hudText(ctx, `${w.wave}/${TOTAL_WAVES}`, PX + 54, 95, 20, '#ffffff', INK);
    hudPlain(ctx, 'SCORE', PX + 182, 26, 13, shadowOf(CREAM, 0.6), 'right');
    hudPlain(ctx, w.score.toLocaleString('en-US'), PX + 182, 46, 16, INK, 'right');

    // shop
    TOWER_ORDER.forEach((kind, i) => {
      const def = TOWERS[kind];
      const bx = PX + 9 + (i % 2) * 93;
      const by = 126 + Math.floor(i / 2) * 68;
      const afford = w.gold >= def.levels[0].cost;
      const active = buildKind === kind;
      const hv = reg(`shop:${kind}`, bx, by, 88, 62, active);
      ctx.save();
      ctx.translate(bx + 44, by + 31 - (active ? 3 + Math.abs(Math.sin(time * 5)) * 2 : 0));
      ctx.scale(1 + hv * 0.06, 1 + hv * 0.06);
      ctx.rotate(hv * 0.03 * (i % 2 ? 1 : -1));
      const p = wobblyRect(-44, -31, 88, 62, 10, 1.2, 10 + i);
      ctx.save();
      ctx.fillStyle = 'rgba(30,16,48,0.3)';
      ctx.translate(3, 4);
      ctx.fill(p);
      ctx.restore();
      inked(ctx, p, active ? SUN : afford ? CREAM : '#d9cdb0', { b: { x: -44, y: -31, w: 88, h: 62 }, ink: INK, line: 3, shade: 0.08, gloss: false });
      ctx.globalAlpha = afford ? 1 : 0.5;
      drawTower(ctx, kind, 0, -16, 10, time, -Math.PI / 2, 0, i);
      ctx.globalAlpha = 1;
      keycap(ctx, 14, -26, 24, 26, def.key, { size: 15 });
      hudText(ctx, `${def.levels[0].cost}`, 40, 18, 16, afford ? SUN : '#ff9a8a', INK, 'right');
      ctx.restore();
    });

    // info card
    const iy = 330;
    const info = wobblyRect(PX + 10, iy, PW - 20, 170, 12, 1.5, 8);
    ctx.save();
    ctx.fillStyle = 'rgba(30,16,48,0.3)';
    ctx.translate(4, 5);
    ctx.fill(info);
    ctx.restore();
    inked(ctx, info, CREAM, { b: { x: PX + 10, y: iy, w: PW - 20, h: 170 }, ink: INK, line: 3.5, shade: 0.04, gloss: false });
    const L = PX + 22;
    const infoKind = hoverShop ?? buildKind;
    const statsRow = (kind: TowerKind, level: number, y: number) => {
      const lv = TOWERS[kind].levels[level];
      statIcon('dmg', L + 6, y);
      hudPlain(ctx, `${lv.damage}`, L + 17, y + 1, 14, INK);
      statIcon('range', L + 62, y);
      hudPlain(ctx, `${lv.range}`, L + 73, y + 1, 14, INK);
      statIcon('reload', L + 118, y);
      hudPlain(ctx, `${lv.cooldown}`.replace(/^0/, ''), L + 129, y + 1, 14, INK);
    };
    const extra = (kind: TowerKind, level: number) => {
      const lv = TOWERS[kind].levels[level];
      return lv.splash ? `SPLASH ${lv.splash}` : lv.slow ? `SLOW ${Math.round(lv.slow * 100)}%` : lv.chains ? `FORKS ${lv.chains}` : '';
    };
    if (infoKind) {
      const def = TOWERS[infoKind];
      hudText(ctx, def.name, L, iy + 20, 17, def.color, INK);
      wrapLines(def.blurb, PW - 44, 13).slice(0, 3).forEach((ln, i) => hudPlain(ctx, ln, L, iy + 46 + i * 17, 13, INK));
      statsRow(infoKind, 0, iy + 108);
      const ex = extra(infoKind, 0);
      if (ex) hudPlain(ctx, ex, L, iy + 132, 13, INK);
      hudPlain(ctx, def.hitsAir ? 'HITS FLIERS' : 'GROUND ONLY', L, iy + 152, 13, def.hitsAir ? '#2f7d12' : '#b8321a');
    } else if (selected) {
      const t = selected;
      const def = TOWERS[t.kind];
      hudText(ctx, def.name, L, iy + 20, 17, def.color, INK);
      for (let s = 0; s < 3; s++) starShape(ctx, L + 8 + s * 20, iy + 44, 8, s <= t.level ? SUN : '#d9cdb0', { line: 2 });
      hudPlain(ctx, `${t.kills} DISPELLED`, L + 70, iy + 45, 13, INK);
      statsRow(t.kind, t.level, iy + 70);
      const cost = w.upgradeCost(t);
      const canUp = cost !== null && w.gold >= cost;
      btn('upgrade', PX + 14, iy + 86, 98, 42, LIME, (cy) => {
        keycap(ctx, -42, cy - 12, 20, 22, 'U', { size: 13 });
        if (cost === null) hudText(ctx, 'MAX', 10, cy, 16, '#ffffff', INK, 'center');
        else {
          coinIcon(-8, cy, 7);
          hudText(ctx, `${cost}`, 2, cy, 16, '#ffffff', INK, 'left');
        }
      }, { enabled: canUp, seed: 3 });
      btn('sell', PX + 116, iy + 86, 72, 42, TANGERINE, (cy) => {
        keycap(ctx, -30, cy - 12, 20, 22, 'X', { size: 13 });
        hudText(ctx, `+${w.sellValue(t)}`, 12, cy, 15, '#ffffff', INK, 'center');
      }, { seed: 6 });
      if (t.kind !== 'bell') {
        btn('target', PX + 14, iy + 128, 174, 36, SKY, (cy) => {
          keycap(ctx, -80, cy - 11, 20, 22, 'T', { size: 13 });
          hudText(ctx, t.targeting === 'strong' ? 'STRONGEST' : t.targeting.toUpperCase(), 8, cy, 15, '#ffffff', INK, 'center');
        }, { seed: 8 });
      } else hudPlain(ctx, extra(t.kind, t.level) + ' TO ALL', L, iy + 148, 13, INK);
    } else {
      const next = w.wave < TOTAL_WAVES ? w.wave : -1;
      hudText(ctx, next >= 0 ? `NEXT: WAVE ${next + 1}` : 'FINAL WAVE!', L, iy + 20, 16, SUN, INK);
      if (next >= 0) {
        const counts = new Map<EnemyKind, number>();
        for (const g of WAVES[next]) counts.set(g.kind, (counts.get(g.kind) ?? 0) + g.count);
        [...counts].forEach(([k, n], i) => {
          const ex = L + 14 + (i % 2) * 84;
          const ey = iy + 62 + Math.floor(i / 2) * 44;
          ctx.save();
          ctx.translate(ex, ey);
          const sc = ENEMIES[k].boss ? (k === 'matron' ? 0.55 : 0.7) : 1.15;
          ctx.scale(sc, sc);
          drawEnemyShape(ctx, k, time * 4, 0, 0, heroBlink(i));
          ctx.restore();
          hudText(ctx, `x${n}`, ex + 20, ey + 4, 16, ENEMIES[k].boss ? PINK : '#ffffff', INK);
        });
      } else {
        drawGreatLantern(ctx, PX + PW / 2, iy + 140, 80, { time, strength: w.lives / START_LIVES, mood: 'worried', blink: heroBlink(0.3), halo: false });
      }
    }

    // wave and game controls
    const canCall = w.canCallWave();
    const label = w.phase === 'build' ? `SEND WAVE ${w.wave + 1}` : canCall ? 'CALL EARLY' : w.wave >= TOTAL_WAVES ? 'FINAL WAVE' : 'INCOMING';
    btn('wave', PX + 10, 510, PW - 20, 50, w.phase === 'build' ? LIME : SKY, (cy) => {
      keycap(ctx, -84, cy - 13, 22, 25, 'N', { size: 14 });
      hudText(ctx, label, 12, cy, 15, '#ffffff', INK, 'center');
    }, { enabled: canCall, focused: w.phase === 'build' && !buildKind && !selected, seed: 12 });
    coin('speed', PX + 40, 578, 17, (`speed${speed}` as CoinGlyph), SKY);
    coin('pause', PX + 100, 578, 17, 'pause', SUN);
    coin('mute', PX + 160, 578, 17, sfx.isMuted ? 'muted' : 'speaker', SUN);
  };

  /* ---- end and pause cards ---- */
  const renderEnd = () => {
    const w = world!;
    const won = scene === 'won';
    tint();
    sunburst(ctx, W / 2, 230, 700, 18, '#fff3cf', reduceMotion ? 0 : time * 0.15, won ? 0.25 : 0.1);
    const slide = reduceMotion ? 0 : (1 - easeOutBack(clamp1(sceneTime / 0.4), 1.6)) * -560;
    ctx.save();
    ctx.translate(0, slide);
    panel(ctx, { x: W / 2 - 250, y: 150, w: 500, h: 380 }, { tilt: won ? -0.015 : 0.015, seed: won ? 4 : 9 });
    const hop = won && !reduceMotion ? -Math.abs(Math.sin(time * 6)) * 14 : 0;
    const sq = won && !reduceMotion ? Math.max(0, Math.cos(time * 12)) * -0.08 : 0;
    drawGreatLantern(ctx, W / 2, 196 + hop, 130, { time, strength: won ? 1 : 0.08, mood: won ? 'cheer' : 'out', blink: heroBlink(), squash: sq });
    const final = won && w.mapIndex === MAPS.length - 1;
    letters(ctx, won ? (final ? 'DAWN AT LAST!' : 'LIGHTS HELD!') : 'LANTERN OUT!', W / 2, 252, { size: 46, fill: won ? SUN : PINK, seed: won ? 3 : 8, tracking: -4, depth: 10, appear: reduceMotion ? undefined : clamp1((sceneTime - 0.2) / 0.5) });
    hudPlain(ctx, won ? (final ? 'All three maps are safe!' : `${w.map.name} is safe tonight.`) : `The Murk got through on wave ${w.wave}.`, W / 2, 302, 16, INK, 'center');
    let y = 352;
    if (won) {
      const stars = w.stars();
      let stamped = 0;
      for (let s = 0; s < 3; s++) {
        const t = reduceMotion ? 1 : clamp1((sceneTime - 0.55 - s * 0.28) / 0.22);
        const x = W / 2 - 64 + s * 64;
        if (s >= stars || t <= 0) {
          starShape(ctx, x, y, 24, '#d9cdb0');
          continue;
        }
        stamped++;
        const sc = 2.2 - 1.2 * easeOutBack(t, 3);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        starShape(ctx, 0, 0, 24, SUN, { rot: (1 - t) * 0.6 });
        ctx.restore();
      }
      if (stamped > starsStamped) sound.thunk();
      starsStamped = stamped;
      y += 50;
    } else y += 6;
    hudText(ctx, `SCORE ${w.score.toLocaleString('en-US')}`, W / 2, y, 24, SUN, INK, 'center');
    hudPlain(ctx, newBest ? 'New best!' : `Best ${Math.max(save.best[w.mapIndex] ?? 0, w.score).toLocaleString('en-US')}`, W / 2, y + 30, 15, newBest ? '#2f7d12' : INK, 'center');
    ctx.restore();
    if (sceneTime > 0.6) {
      const by = 456;
      btn('retry', W / 2 - 220, by, 205, 60, won ? SUN : LIME, won ? 'PLAY AGAIN' : 'TRY AGAIN', { scale: popIn(0.6), size: 20, seed: 2 });
      btn('next', W / 2 + 15, by, 205, 60, won ? LIME : TANGERINE, won && !final ? 'NEXT MAP' : 'ALL MAPS', { scale: popIn(0.68), size: 20, focused: true, seed: 7 });
      if (sceneTime > 0.9) {
        keycap(ctx, W / 2 - 232, by - 14, 26, 28, 'R', { size: 15 });
        keycap(ctx, W / 2 + 3, by - 14, 64, 28, 'SPACE', { size: 13 });
      }
    }
    drawParticles(true);
  };

  const renderPause = () => {
    tint();
    panel(ctx, { x: W / 2 - 280, y: 50, w: 560, h: 500 }, { tilt: 0.01, seed: 12 });
    drawGreatLantern(ctx, W / 2 + 200, 134, 70, { time, mood: 'happy', blink: heroBlink(), lookX: -1, halo: false });
    letters(ctx, 'PAUSED', W / 2, 108, { size: 50, fill: SKY, seed: 6, tracking: -4, depth: 10, time: reduceMotion ? 0 : time });
    controlsGrid(W / 2 - 238, 196);
    btn('resume', W / 2 - 215, 452, 200, 60, LIME, 'RESUME', { focused: true, size: 22, seed: 4 });
    btn('quit', W / 2 + 15, 452, 200, 60, TANGERINE, 'ALL MAPS', { size: 22, seed: 9 });
    keycap(ctx, W / 2 - 227, 438, 26, 28, 'P', { size: 15 });
    keycap(ctx, W / 2 + 3, 438, 26, 28, 'Q', { size: 15 });
  };

  const render = () => {
    const t0 = performance.now();
    buttons = [];
    nextFocus = new Set();
    mouseHover = '';
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.textBaseline = 'middle';
    if (scene === 'title') renderTitle();
    else if (scene === 'select') {
      ensurePreviews();
      renderSelect();
    } else if (world) {
      renderMap();
      renderPanel();
      if (scene === 'paused') {
        buttons = [];
        nextFocus = new Set();
        renderPause();
      } else if (scene === 'won' || scene === 'lost') {
        buttons = [];
        nextFocus = new Set();
        renderEnd();
      }
    }
    if (irisT < 1) {
      const r = Math.pow(irisT, 1.6) * 620;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(W / 2, H / 2, Math.max(0.1, r), 0, Math.PI * 2, true);
      ctx.fill();
    }
    if (mouseHover && mouseHover !== hoverId) sound.tick();
    hoverId = mouseHover;
    focusIds = nextFocus;
    canvas.style.cursor = mouseHover ? 'pointer' : scene === 'playing' && mouseX >= 0 && mouseX < MAP_W ? 'pointer' : 'default';
    frameMs = frameMs * 0.95 + (performance.now() - t0) * 0.05;
  };

  const stepSprings = (dt: number) => {
    for (const [id, sp] of springs) spring(sp, focusIds.has(id) ? 1 : 0, dt);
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
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
