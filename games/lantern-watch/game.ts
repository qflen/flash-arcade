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
  drawEnemy,
  drawEnemyShape,
  drawGlow,
  drawGreatLantern,
  drawTower,
  drawWater,
  glow,
  paintBackground,
  rng,
  towerGlowColor,
} from './render';

const SLUG = 'lantern-watch';
const W = 960;
const H = 600;
const PX = MAP_W;
const PW = W - MAP_W;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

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

  const dark = document.createElement('canvas');
  dark.width = MAP_W;
  dark.height = MAP_H;
  const dctx = dark.getContext('2d')!;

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
      sfx.tone({ freq: 660, duration: 0.04, type: 'triangle', volume: 0.06 });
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
    endTimer = 0;
    newBest = false;
    lastBest = save.best[index] ?? 0;
    setScene('playing');
    banners.push({ text: MAPS[index].name, sub: 'Build with 1-6, then press N to send the first wave', t: 3.2, color: '#ffd98a' });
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
      const c = document.createElement('canvas');
      c.width = 266;
      c.height = 210;
      const g = c.getContext('2d')!;
      g.drawImage(paintBackground(w), 0, 0, c.width, c.height);
      g.save();
      g.scale(c.width / MAP_W, c.height / MAP_H);
      drawGreatLantern(g, w.lantern.x, w.lantern.y, 0, 1, 1.4);
      g.restore();
      return c;
    });
  };

  const towerStats = (kind: TowerKind, level: number): string[] => {
    const lv = TOWERS[kind].levels[level];
    const out = [`Damage ${lv.damage}${kind === 'prism' ? ` x${lv.chains}` : ''}`, `Range ${lv.range}`, `Reload ${lv.cooldown.toFixed(2)}s`];
    if (lv.splash) out.push(`Splash ${lv.splash}`);
    if (lv.slow) out.push(`Slow ${Math.round(lv.slow * 100)}%`);
    return out;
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
    particles.push({ x, y, vx: 0, vy: -28, life: 0, max: 0.9, color, size: 12, text, gravity: 0 });
  };
  const fireworks = (x: number, y: number) => {
    const colors = ['#ffd98a', '#ff9a6b', '#c88cff', '#8fd8ff', '#c8ff6a'];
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
          burst(e.x, e.y, '#2a1640', boss ? 60 : 10, boss ? 200 : 90);
          burst(e.x, e.y, '#9a7ad8', boss ? 30 : 5, boss ? 160 : 70);
          floatText(e.x, e.y - 10, `+${e.bounty}`, '#ffd54a');
          if (boss) {
            shake = 0.5;
            banners.push({ text: `${ENEMIES[e.kind].name} dispelled!`, sub: `+${e.bounty} gold`, t: 2.2, color: '#ffd98a' });
          }
          sound.kill(boss);
          break;
        }
        case 'leak':
          shake = Math.min(0.6, shake + 0.25 + e.lives * 0.03);
          sound.leak();
          if (world) {
            burst(world.lantern.x, world.lantern.y - 10, '#2a1640', 16, 110);
            floatText(world.lantern.x, world.lantern.y - 40, `-${e.lives}`, '#ff6b6b');
          }
          break;
        case 'waveStart': {
          sound.waveStart();
          const boss = WAVES[e.wave - 1].some((g) => ENEMIES[g.kind].boss);
          banners.push({ text: `Wave ${e.wave}`, sub: boss ? 'Something big stirs in the dark...' : waveSummary(e.wave - 1), t: 2, color: boss ? '#ff8aa0' : '#ffd98a' });
          break;
        }
        case 'waveClear':
          if (e.wave < TOTAL_WAVES) {
            sound.waveClear();
            banners.push({ text: `Wave ${e.wave} cleared`, sub: `+${e.bonus} gold  ·  press N for wave ${e.wave + 1}`, t: 2.4, color: '#a8f0a0' });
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
        return setScene('select');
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
          sound.click();
          setScene('select');
        }
        break;
      case 'select':
        ensurePreviews();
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
        if (scene === 'won' && Math.random() < dt * 2.5) fireworks(80 + Math.random() * 800, 60 + Math.random() * 260);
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
    for (const b of banners) b.t -= dt;
    while (banners.length > 1 && banners[0].t < 1.6) banners.shift();
    banners = banners.filter((b) => b.t > 0);

    keys.endFrame();
  };

  // ---------- render ----------
  const text = (s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = 'bold') => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  };
  const shadowText = (s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') => {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(s, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  };
  const panelBox = (x: number, y: number, w: number, h: number, fill = 'rgba(30,22,48,0.92)', stroke = 'rgba(255,217,138,0.25)') => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };
  const button = (id: string, x: number, y: number, w: number, h: number, label: string, enabled = true, accent = '#ffd98a', size = 13) => {
    buttons.push({ id, x, y, w, h });
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, enabled ? '#4a3a6a' : '#2c2638');
    g.addColorStop(1, enabled ? '#2f2448' : '#221d2c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.strokeStyle = enabled ? accent : 'rgba(255,255,255,0.12)';
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + size * 0.36, size, enabled ? '#fff4dc' : '#7d7590', 'center');
  };

  const drawSky = (horizon: number) => {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b0820');
    sky.addColorStop(0.55, '#26184a');
    sky.addColorStop(1, '#3b2156');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const rand = rng(7);
    for (let i = 0; i < 120; i++) {
      const x = rand() * W;
      const y = rand() * horizon;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * (0.6 + rand()) + i));
      ctx.fillStyle = `rgba(255,250,230,${0.25 + 0.6 * tw * rand()})`;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 790, 96, 120, 'rgba(255,240,200,0.5)', 0.6);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#f6eed2';
    ctx.beginPath();
    ctx.arc(790, 96, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,190,160,0.5)';
    for (const [x, y, r] of [[772, 84, 8], [805, 110, 6], [800, 80, 4]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawVillage = (base: number) => {
    const rand = rng(21);
    ctx.fillStyle = '#140e26';
    let x = -20;
    const roofs: [number, number, number][] = [];
    while (x < W + 40) {
      const w = 60 + rand() * 70;
      const h = 50 + rand() * 70;
      ctx.fillRect(x, base - h, w, h + 200);
      ctx.beginPath();
      ctx.moveTo(x - 10, base - h);
      ctx.lineTo(x + w / 2, base - h - 30 - rand() * 20);
      ctx.lineTo(x + w + 10, base - h);
      ctx.closePath();
      ctx.fill();
      roofs.push([x, w, base - h]);
      x += w + 8 + rand() * 20;
    }
    for (const [rx, w, top] of roofs) {
      for (let i = 0; i < 2; i++) {
        if (rand() < 0.4) continue;
        const wx = rx + 12 + rand() * (w - 30);
        const wy = top + 14 + rand() * 30;
        ctx.fillStyle = `rgba(255,${180 + rand() * 50},100,${0.55 + 0.3 * Math.sin(time * 2 + wx)})`;
        ctx.fillRect(wx, wy, 9, 11);
      }
    }
  };

  const drawLanternString = (y0: number, phase: number) => {
    ctx.strokeStyle = 'rgba(30,20,20,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const sag = (x: number) => y0 + Math.sin((x / W) * Math.PI) * 50;
    for (let x = 0; x <= W; x += 20) {
      if (x === 0) ctx.moveTo(x, sag(x));
      else ctx.lineTo(x, sag(x));
    }
    ctx.stroke();
    const colors = ['#ff7a4d', '#ffc861', '#e49bff', '#8fd8ff', '#c8ff6a'];
    for (let i = 1; i < 12; i++) {
      const x = (i / 12) * W;
      const y = sag(x);
      const sway = Math.sin(time * 1.5 + i + phase) * 0.12;
      const color = colors[i % colors.length];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(sway);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, 0, 18, 44, 'rgba(255,190,110,0.8)', 0.5);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#2a1d12';
      ctx.fillRect(-0.75, 0, 1.5, 6);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 17, 9, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,230,0.55)';
      ctx.beginPath();
      ctx.ellipse(-2, 15, 3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a1d12';
      ctx.fillRect(-4, 5, 8, 2.5);
      ctx.fillRect(-4, 27, 8, 2.5);
      ctx.restore();
    }
  };

  const renderTitle = () => {
    drawSky(380);
    drawVillage(430);
    const ground = ctx.createLinearGradient(0, 420, 0, H);
    ground.addColorStop(0, '#1b2a33');
    ground.addColorStop(1, '#0d151c');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 420, W, H - 420);
    ctx.fillStyle = '#3d3326';
    ctx.beginPath();
    ctx.moveTo(0, 500);
    ctx.bezierCurveTo(300, 470, 600, 540, W, 495);
    ctx.lineTo(W, 545);
    ctx.bezierCurveTo(600, 590, 300, 520, 0, 550);
    ctx.closePath();
    ctx.fill();
    drawLanternString(-10, 0);

    // towers guarding the road
    drawTower(ctx, 'wick', 2, 150, 470, time, 0, 0);
    drawTower(ctx, 'bell', 1, 300, 468, time);
    drawTower(ctx, 'sunstone', 2, 660, 470, time);
    drawTower(ctx, 'prism', 1, 820, 462, time);
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, c] of [[150, 'wick'], [300, 'bell'], [660, 'sunstone'], [820, 'prism']] as [number, TowerKind][]) {
      drawGlow(ctx, x, 445, 60, towerGlowColor(c), 0.35);
    }
    ctx.globalCompositeOperation = 'source-over';
    drawGreatLantern(ctx, 480, 450, time, 1, 1.6);

    // the Murk creeping in along the road
    const kinds: EnemyKind[] = ['smudge', 'skitter', 'hulk', 'moth', 'smudge', 'blotch'];
    kinds.forEach((k, i) => {
      const x = ((time * 26 + i * 150) % (W + 200)) - 100;
      const t = x / W;
      const y = 520 + Math.sin(t * Math.PI * 2) * -8 + (k === 'moth' ? -22 : 0);
      ctx.save();
      ctx.translate(x, y);
      drawEnemyShape(ctx, k, time * 6 + i, 0);
      ctx.restore();
    });

    // title
    const ty = 196;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, W / 2, ty - 20, 300, 'rgba(255,170,80,0.55)', 0.55 + Math.sin(time * 2) * 0.05);
    ctx.restore();
    ctx.font = `900 86px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#2a1030';
    ctx.strokeText('LANTERN WATCH', W / 2, ty);
    const tg = ctx.createLinearGradient(0, ty - 70, 0, ty + 5);
    tg.addColorStop(0, '#fff6cf');
    tg.addColorStop(0.5, '#ffcf6a');
    tg.addColorStop(1, '#ff7a3d');
    ctx.fillStyle = tg;
    ctx.fillText('LANTERN WATCH', W / 2, ty);
    shadowText('Keep the lights burning until dawn', W / 2, ty + 42, 22, '#e9dcff');

    buttons.push({ id: 'start', x: 160, y: 90, w: W - 320, h: 270 });
    const pulse = 0.6 + 0.4 * Math.sin(time * 4);
    ctx.globalAlpha = pulse;
    shadowText('Press SPACE or click to begin', W / 2, 330, 24, '#ffffff');
    ctx.globalAlpha = 1;
    text('Arrows / WASD move  ·  1-6 build  ·  U upgrade  ·  X sell  ·  N next wave  ·  F speed', W / 2, 590, 13, 'rgba(233,220,255,0.75)', 'center', 'normal');
    const totalStars = save.stars.reduce((a, b) => a + b, 0);
    if (totalStars > 0) text(`★ ${totalStars} / 9`, W - 16, 26, 18, '#ffd54a', 'right');
  };

  const renderSelect = () => {
    drawSky(600);
    ctx.fillStyle = 'rgba(10,6,24,0.35)';
    ctx.fillRect(0, 0, W, H);
    shadowText('Choose a map', W / 2, 70, 40, '#ffd98a');
    text('Each map plays all 20 waves. Win one to unlock the next.', W / 2, 100, 15, '#d6c8f0', 'center', 'normal');
    MAPS.forEach((m, i) => {
      const x = 40 + i * 300;
      const y = 140;
      const w = 280;
      const h = 360;
      const locked = i >= save.unlocked;
      const active = i === mapChoice;
      buttons.push({ id: `map:${i}`, x, y, w, h });
      if (active) {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, x + w / 2, y + h / 2, 230, 'rgba(255,200,110,0.5)', 0.45);
        ctx.globalCompositeOperation = 'source-over';
      }
      panelBox(x, y, w, h, 'rgba(26,18,44,0.95)', active ? '#ffd98a' : 'rgba(255,255,255,0.15)');
      if (mapPreviews[i]) ctx.drawImage(mapPreviews[i], x + 7, y + 7);
      if (locked) {
        ctx.fillStyle = 'rgba(8,6,16,0.72)';
        ctx.fillRect(x + 7, y + 7, 266, 210);
        ctx.fillStyle = '#b8a9d6';
        ctx.fillRect(x + w / 2 - 16, y + 108, 32, 26);
        ctx.strokeStyle = '#b8a9d6';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x + w / 2, y + 108, 11, Math.PI, 0);
        ctx.stroke();
      }
      text(`${i + 1}. ${m.name}`, x + 14, y + 246, 21, locked ? '#8f84a8' : '#fff0d0');
      ctx.font = `14px ${FONT}`;
      ctx.fillStyle = '#c7b9e6';
      ctx.textAlign = 'left';
      wrap(m.subtitle, x + 14, y + 270, w - 28, 18);
      const diff = ['Gentle', 'Tricky', 'Fierce'][i];
      text(`Difficulty: ${diff}`, x + 14, y + 318, 13, ['#a8f0a0', '#ffd98a', '#ff9a8a'][i]);
      for (let s = 0; s < 3; s++) {
        text('★', x + w - 70 + s * 20, y + 320, 20, s < (save.stars[i] ?? 0) ? '#ffd54a' : 'rgba(255,255,255,0.18)', 'center');
      }
      if (save.best[i]) text(`Best ${save.best[i].toLocaleString('en-US')}`, x + 14, y + 344, 13, '#e9dcff', 'left', 'normal');
    });
    const pulse = 0.6 + 0.4 * Math.sin(time * 4);
    ctx.globalAlpha = pulse;
    shadowText(mapChoice < save.unlocked ? '← → choose  ·  SPACE to play' : 'Locked: win the previous map first', W / 2, 550, 20, '#ffffff');
    ctx.globalAlpha = 1;
    text('Esc: back', 16, 588, 12, 'rgba(233,220,255,0.6)', 'left', 'normal');
  };

  const wrap = (s: string, x: number, y: number, maxW: number, lh: number) => {
    let line = '';
    let yy = y;
    for (const word of s.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = word;
        yy += lh;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  };

  const renderLighting = (w: World) => {
    dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, MAP_W, MAP_H);
    dctx.fillStyle = 'rgba(6,4,22,0.4)';
    dctx.fillRect(0, 0, MAP_W, MAP_H);
    dctx.globalCompositeOperation = 'destination-out';
    const white = glow('rgba(255,255,255,1)');
    const hole = (x: number, y: number, r: number, a = 1) => {
      dctx.globalAlpha = a;
      dctx.drawImage(white, x - r, y - r, r * 2, r * 2);
    };
    hole(w.lantern.x, w.lantern.y, 90 + 70 * (w.lives / START_LIVES), 0.9);
    for (const t of w.towers) hole(t.x, t.y - 10, 80 + t.level * 10, 0.85);
    for (const s of w.shots) hole(s.x, s.y, 34, 0.6);
    for (const e of effects) if (e.kind === 'splash' || e.kind === 'pulse') hole(e.points[0].x, e.points[0].y, e.r * 1.4, 1 - e.life / e.max);
    dctx.globalAlpha = 1;
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
  };

  const renderMap = () => {
    const w = world!;
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 10, (Math.random() - 0.5) * shake * 10);
    ctx.drawImage(bg!, 0, 0);
    drawWater(ctx, w, time);
    renderLighting(w);

    // cursor, ghost and ranges
    const [cc, cr] = cursor;
    const showCursor = scene === 'playing' && (mouseOnMap || !hoverShop);
    const under = w.towerAt(cc, cr);
    const rangeOf = (t: Tower) => TOWERS[t.kind].levels[t.level].range;
    const ring = (x: number, y: number, r: number, fill: string, stroke: string) => {
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    };
    if (selected) ring(selected.x, selected.y, rangeOf(selected), 'rgba(255,230,160,0.08)', 'rgba(255,230,160,0.6)');
    if (showCursor) {
      const x = cc * TILE;
      const y = cr * TILE;
      if (buildKind && !under) {
        const ok = w.canBuild(cc, cr) && w.gold >= TOWERS[buildKind].levels[0].cost;
        ring(x + TILE / 2, y + TILE / 2, TOWERS[buildKind].levels[0].range, ok ? 'rgba(140,255,160,0.08)' : 'rgba(255,100,100,0.08)', ok ? 'rgba(160,255,170,0.7)' : 'rgba(255,120,120,0.7)');
      } else if (under && under !== selected) {
        ring(under.x, under.y, rangeOf(under), 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.35)');
      }
      const pulse = 0.6 + 0.4 * Math.sin(time * 6);
      ctx.strokeStyle = buildKind && !w.canBuild(cc, cr) && !under ? `rgba(255,110,110,${pulse})` : `rgba(255,236,170,${pulse})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
    }

    // world objects sorted by depth
    const items: { y: number; draw: () => void }[] = [];
    for (const t of w.towers) items.push({ y: t.y, draw: () => drawTower(ctx, t.kind, t.level, t.x, t.y, time, t.aim, t.flash) });
    items.push({ y: w.lantern.y, draw: () => drawGreatLantern(ctx, w.lantern.x, w.lantern.y, time, w.lives / START_LIVES) });
    for (const e of w.enemies) if (!ENEMIES[e.kind].flying) items.push({ y: e.y, draw: () => drawEnemy(ctx, e) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    if (showCursor && buildKind && !under && w.canBuild(cc, cr)) {
      ctx.globalAlpha = 0.55;
      drawTower(ctx, buildKind, 0, cc * TILE + TILE / 2, cr * TILE + TILE / 2, time);
      ctx.globalAlpha = 1;
    }
    for (const e of w.enemies) if (ENEMIES[e.kind].flying) drawEnemy(ctx, e);

    // tower glows
    ctx.globalCompositeOperation = 'lighter';
    for (const t of w.towers) {
      const top = t.kind === 'sunstone' ? 34 : t.kind === 'prism' ? 26 : 24;
      drawGlow(ctx, t.x, t.y - top, 22 + t.flash * 60, towerGlowColor(t.kind), 0.5 + t.flash * 2);
    }

    // shots
    for (const s of w.shots) {
      if (s.kind === 'bolt') {
        drawGlow(ctx, s.x, s.y, 14, 'rgba(255,210,120,1)', 0.9);
      } else {
        const k = s.t / s.dur;
        const lift = Math.sin(k * Math.PI) * 50;
        ctx.globalCompositeOperation = 'source-over';
        ctx.save();
        ctx.translate(s.x, s.y - lift);
        ctx.rotate(k * 6);
        ctx.fillStyle = '#ff6a3a';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, s.x, s.y - lift, 18, 'rgba(255,140,60,1)', 0.8);
      }
    }

    // beams and rings
    for (const e of effects) {
      const k = 1 - e.life / e.max;
      if (e.kind === 'pulse' || e.kind === 'splash') {
        const p = e.points[0];
        const rr = e.r * (e.kind === 'pulse' ? 0.3 + 0.7 * (1 - k) : 0.5 + 0.5 * (1 - k));
        ctx.strokeStyle = e.kind === 'pulse' ? `rgba(150,220,255,${k * 0.8})` : `rgba(255,150,80,${k})`;
        ctx.lineWidth = e.kind === 'pulse' ? 3 : 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        if (e.kind === 'splash') drawGlow(ctx, p.x, p.y, e.r * 1.3, 'rgba(255,120,50,1)', k * 0.7);
        continue;
      }
      const color = e.kind === 'prism' ? `rgba(230,160,255,${k})` : e.kind === 'sunstone' ? `rgba(255,245,180,${k})` : `rgba(210,255,120,${k})`;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      for (const [width, alpha] of e.kind === 'firefly' ? [[1.5, 1]] : [[e.kind === 'sunstone' ? 9 : 6, 0.35], [2.5, 1]]) {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = width * (e.kind === 'sunstone' ? 0.6 + k : 1);
        ctx.beginPath();
        e.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (e.kind !== 'firefly') for (const p of e.points.slice(1)) drawGlow(ctx, p.x, p.y, 16, e.kind === 'prism' ? 'rgba(230,150,255,1)' : 'rgba(255,240,170,1)', k);
    }

    // particles
    for (const p of particles) {
      const a = 1 - p.life / p.max;
      if (p.text) continue;
      ctx.globalCompositeOperation = p.color === '#2a1640' ? 'source-over' : 'lighter';
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const p of particles) {
      if (!p.text) continue;
      ctx.globalAlpha = Math.min(1, 2 * (1 - p.life / p.max));
      shadowText(p.text, p.x, p.y, p.size, p.color);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // banner
    const b = banners[0];
    if (b && scene === 'playing') {
      const a = Math.min(1, b.t * 2, (2.6 - Math.min(2.6, b.t)) * 4 + 0.2);
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.fillStyle = 'rgba(10,6,24,0.6)';
      ctx.fillRect(0, 230, MAP_W, 84);
      shadowText(b.text, MAP_W / 2, 270, 34, b.color);
      text(b.sub, MAP_W / 2, 298, 15, '#eadff8', 'center', 'normal');
      ctx.globalAlpha = 1;
    }
    if (hintTime > 0 && scene === 'playing') {
      ctx.globalAlpha = Math.min(1, hintTime * 2);
      ctx.font = `bold 15px ${FONT}`;
      const tw = ctx.measureText(hint).width + 30;
      panelBox(MAP_W / 2 - tw / 2, MAP_H - 52, tw, 32, 'rgba(40,16,30,0.9)', 'rgba(255,140,140,0.6)');
      text(hint, MAP_W / 2, MAP_H - 31, 15, '#ffd0d0', 'center');
      ctx.globalAlpha = 1;
    }
    if (autoplay) text('AUTOPLAY', 10, 20, 13, 'rgba(255,255,255,0.6)');
  };

  const statRow = (icon: () => void, label: string, value: string, y: number, color: string) => {
    icon();
    text(label, PX + 42, y + 5, 12, '#b8a9d6', 'left', 'normal');
    text(value, PX + PW - 14, y + 6, 18, color, 'right');
  };

  const renderPanel = () => {
    const w = world!;
    const bgp = ctx.createLinearGradient(PX, 0, W, 0);
    bgp.addColorStop(0, '#1c1430');
    bgp.addColorStop(1, '#251a3c');
    ctx.fillStyle = bgp;
    ctx.fillRect(PX, 0, PW, H);
    ctx.fillStyle = 'rgba(255,217,138,0.3)';
    ctx.fillRect(PX, 0, 2, H);

    text('LANTERN WATCH', PX + PW / 2, 22, 15, '#ffcf6a', 'center');
    text(`${w.map.name}  ·  ${w.score.toLocaleString('en-US')} pts`, PX + PW / 2, 40, 12, '#c7b9e6', 'center', 'normal');

    panelBox(PX + 8, 50, PW - 16, 86);
    statRow(() => {
      ctx.save();
      ctx.translate(PX + 24, 66);
      ctx.fillStyle = '#ff9a4d';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }, 'Lanterns', `${w.lives}`, 64, w.lives <= 5 ? '#ff8080' : '#ffd0a0');
    statRow(() => {
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath();
      ctx.arc(PX + 24, 92, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c99a1e';
      ctx.fillRect(PX + 22, 88, 4, 8);
    }, 'Gold', `${w.gold}`, 90, '#ffe08a');
    statRow(() => {
      ctx.strokeStyle = '#c88cff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PX + 17, 122);
      ctx.lineTo(PX + 21, 112);
      ctx.lineTo(PX + 25, 120);
      ctx.lineTo(PX + 31, 110);
      ctx.stroke();
    }, 'Wave', `${w.wave}/${TOTAL_WAVES}`, 116, '#e6c8ff');

    // shop
    TOWER_ORDER.forEach((kind, i) => {
      const def = TOWERS[kind];
      const bx = PX + 8 + (i % 2) * 94;
      const by = 144 + Math.floor(i / 2) * 70;
      const afford = w.gold >= def.levels[0].cost;
      const active = buildKind === kind;
      buttons.push({ id: `shop:${kind}`, x: bx, y: by, w: 90, h: 64 });
      panelBox(bx, by, 90, 64, active ? 'rgba(90,64,40,0.95)' : hoverShop === kind ? 'rgba(52,40,78,0.95)' : 'rgba(34,26,54,0.95)', active ? '#ffd98a' : afford ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)');
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, by, 90, 64);
      ctx.clip();
      ctx.globalAlpha = afford ? 1 : 0.4;
      drawTower(ctx, kind, 0, bx + 26, by + 40, time);
      ctx.restore();
      text(def.key, bx + 8, by + 15, 12, '#8f84a8');
      text(`${def.levels[0].cost}`, bx + 84, by + 56, 14, afford ? '#ffe08a' : '#8a6a6a', 'right');
      ctx.font = `bold 10px ${FONT}`;
      ctx.fillStyle = afford ? '#e9dcff' : '#7d7590';
      ctx.textAlign = 'right';
      ctx.fillText(def.name.split(' ')[0], bx + 84, by + 16);
      ctx.fillText(def.name.split(' ')[1] ?? '', bx + 84, by + 28);
    });

    // info box
    const iy = 356;
    panelBox(PX + 8, iy, PW - 16, 150);
    const infoKind = hoverShop ?? buildKind;
    if (infoKind) {
      const def = TOWERS[infoKind];
      text(def.name, PX + 18, iy + 22, 15, def.color);
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = '#d6c8f0';
      ctx.textAlign = 'left';
      wrap(def.blurb, PX + 18, iy + 42, PW - 36, 15);
      towerStats(infoKind, 0).forEach((s, i) => text(s, PX + 18 + (i % 2) * 88, iy + 84 + Math.floor(i / 2) * 16, 11, '#b8a9d6', 'left', 'normal'));
      text(def.hitsAir ? 'Hits fliers' : 'Ground only', PX + 18, iy + 138, 11, def.hitsAir ? '#a8f0a0' : '#ffb08a', 'left', 'normal');
      text(`${def.levels[0].cost} gold`, PX + PW - 18, iy + 138, 12, '#ffe08a', 'right');
    } else if (selected) {
      const t = selected;
      const def = TOWERS[t.kind];
      text(`${def.name}`, PX + 18, iy + 22, 15, def.color);
      text(`Lv ${t.level + 1}`, PX + PW - 18, iy + 22, 13, '#ffe08a', 'right');
      towerStats(t.kind, t.level).forEach((s, i) => text(s, PX + 18 + (i % 2) * 88, iy + 42 + Math.floor(i / 2) * 15, 11, '#d6c8f0', 'left', 'normal'));
      text(`Dispelled ${t.kills}`, PX + 18, iy + 88, 11, '#b8a9d6', 'left', 'normal');
      const cost = w.upgradeCost(t);
      button('upgrade', PX + 14, iy + 96, 112, 24, cost === null ? 'Max level' : `U  Upgrade ${cost}`, cost !== null && w.gold >= cost, '#a8f0a0', 12);
      button('sell', PX + 130, iy + 96, 54, 24, `X  ${w.sellValue(t)}`, true, '#ffb08a', 12);
      if (t.kind !== 'bell') button('target', PX + 14, iy + 124, PW - 28, 20, `T  Target: ${t.targeting === 'strong' ? 'strongest' : t.targeting}`, true, '#8fd8ff', 11);
    } else {
      const next = w.wave < TOTAL_WAVES ? w.wave : -1;
      text(next >= 0 ? `Next: wave ${next + 1}` : 'Final wave!', PX + 18, iy + 22, 14, '#ffd98a');
      if (next >= 0) {
        const counts = new Map<EnemyKind, number>();
        for (const g of WAVES[next]) counts.set(g.kind, (counts.get(g.kind) ?? 0) + g.count);
        [...counts].forEach(([k, n], i) => {
          const ex = PX + 34 + (i % 2) * 88;
          const ey = iy + 52 + Math.floor(i / 2) * 34;
          ctx.save();
          ctx.translate(ex, ey);
          const sc = ENEMIES[k].boss ? 0.6 : 1;
          ctx.scale(sc, sc);
          drawEnemyShape(ctx, k, time * 4, 0);
          ctx.restore();
          text(`×${n}`, ex + 18, ey + 5, 13, ENEMIES[k].boss ? '#ff8aa0' : '#eadff8');
        });
      }
      text('Space: select tower · Esc: pause', PX + 18, iy + 140, 10, '#8f84a8', 'left', 'normal');
    }

    // controls
    const canCall = w.canCallWave();
    const label = w.phase === 'build' ? `N  Send wave ${w.wave + 1}` : canCall ? 'N  Call early (+gold)' : w.wave >= TOTAL_WAVES ? 'Final wave' : 'Wave incoming...';
    button('wave', PX + 8, 514, PW - 16, 38, label, canCall, w.phase === 'build' ? '#ffd98a' : '#a8f0a0', 14);
    button('speed', PX + 8, 558, 60, 32, `F ${speed}x`, true, '#8fd8ff', 13);
    button('pause', PX + 72, 558, 56, 32, 'P ❚❚', true, '#c88cff', 12);
    button('mute', PX + 132, 558, 60, 32, sfx.isMuted ? 'M off' : 'M ♪', true, '#c88cff', 12);
  };

  const renderEnd = () => {
    const w = world!;
    const won = scene === 'won';
    ctx.fillStyle = won ? 'rgba(14,10,30,0.72)' : 'rgba(20,4,14,0.78)';
    ctx.fillRect(0, 0, W, H);
    for (const p of particles) {
      if (p.text) continue;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    panelBox(W / 2 - 250, 110, 500, 370, 'rgba(30,22,48,0.96)', won ? '#ffd98a' : '#ff8aa0');
    drawGreatLantern(ctx, W / 2, 190, time, won ? 1 : 0.05, 1.3);
    const final = won && w.mapIndex === MAPS.length - 1;
    shadowText(won ? (final ? 'Dawn at last!' : 'The lights held!') : 'The lantern went dark', W / 2, 262, 34, won ? '#ffd98a' : '#ff9aaa');
    text(
      won
        ? final
          ? 'All three maps are safe. The Murk sinks back into the ink.'
          : `${w.map.name} is safe until tomorrow night.`
        : `The Murk reached the lantern on wave ${w.wave}.`,
      W / 2,
      290,
      15,
      '#e1d6f5',
      'center',
      'normal',
    );
    if (won) {
      const stars = w.stars();
      for (let s = 0; s < 3; s++) {
        const pop = Math.min(1, Math.max(0, (sceneTime - 0.3 - s * 0.25) * 4));
        ctx.save();
        ctx.translate(W / 2 - 50 + s * 50, 330);
        ctx.scale(0.5 + pop * 0.5, 0.5 + pop * 0.5);
        text('★', 0, 14, 44, s < stars ? '#ffd54a' : 'rgba(255,255,255,0.15)', 'center');
        ctx.restore();
      }
    }
    text(`Score ${w.score.toLocaleString('en-US')}`, W / 2, won ? 388 : 340, 22, '#fff0d0', 'center');
    text(
      newBest ? 'New best!' : `Best ${Math.max(save.best[w.mapIndex] ?? 0, w.score).toLocaleString('en-US')}  ·  ${w.kills} Murk dispelled`,
      W / 2,
      won ? 412 : 366,
      14,
      newBest ? '#a8f0a0' : '#b8a9d6',
      'center',
      'normal',
    );
    if (sceneTime > 0.6) {
      button('retry', W / 2 - 200, 430, 190, 36, 'R  Play again', true, '#ffd98a', 14);
      button('next', W / 2 + 10, 430, 190, 36, won && !final ? 'SPACE  Next map' : 'SPACE  Map select', true, '#a8f0a0', 14);
    }
  };

  const renderPause = () => {
    ctx.fillStyle = 'rgba(10,6,24,0.7)';
    ctx.fillRect(0, 0, W, H);
    panelBox(W / 2 - 230, 120, 460, 360, 'rgba(30,22,48,0.97)', '#c88cff');
    shadowText('Paused', W / 2, 172, 36, '#e6c8ff');
    const lines = [
      ['Arrows / WASD or mouse', 'move the cursor'],
      ['1 - 6 or click shop', 'choose a tower'],
      ['Space / Enter / click', 'build or select'],
      ['U  ·  X  ·  T', 'upgrade · sell · targeting'],
      ['N', 'send the next wave'],
      ['F  ·  M', 'game speed · sound'],
      ['Esc  ·  right click', 'cancel'],
    ];
    lines.forEach(([k, v], i) => {
      text(k, W / 2 - 20, 214 + i * 26, 14, '#ffd98a', 'right');
      text(v, W / 2 + 0, 214 + i * 26, 14, '#e1d6f5', 'left', 'normal');
    });
    button('resume', W / 2 - 200, 410, 190, 40, 'P  Resume', true, '#a8f0a0', 15);
    button('quit', W / 2 + 10, 410, 190, 40, 'Q  Quit to maps', true, '#ff9aaa', 15);
  };

  const render = () => {
    const t0 = performance.now();
    buttons = [];
    ctx.textBaseline = 'alphabetic';
    if (scene === 'title') renderTitle();
    else if (scene === 'select') renderSelect();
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
      text(hint, W / 2, 580, 15, '#ffb0b0', 'center');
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
