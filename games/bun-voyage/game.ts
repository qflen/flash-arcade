import { Keyboard, SINGLE_PLAYER } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import {
  DAYS, DISHES, UPGRADES, newOnDay, starsFor,
  type Item, type UpgradeDef, type Upgrades,
} from './data';
import { Shift, type ShiftEvent, type StationState } from './logic';
import {
  COL_W, H, INK, PAL, W, card, coin, drawBao, drawChef, drawComp, drawCustomer, drawItem, drawWheel, keycap, label,
  measure, meter, paintScenery, paintTruck, pointer, print, speakerButton, star, starPath, ticketButton, ticketPath,
} from './art';
import {
  clamp01, cloud, easeOutBack, easeOutElastic, ellipsePath, hills, inked, letters, lightOf, mix, playButton, shadowOf, sky,
  spring, sunburst, wobblyRect, type Box,
} from './flash-art';
import type { Customer } from './logic';

const SLUG = 'bun-voyage';
const TITLE = 'Bun Voyage';

type Scene = 'title' | 'intro' | 'playing' | 'paused' | 'results' | 'lost' | 'shop' | 'won';

interface Save {
  day: number;
  wallet: number;
  upgrades: Upgrades;
  stars: number[];
  career: number;
  tours: number;
}

const DEFAULT_SAVE: Save = { day: 1, wallet: 0, upgrades: {}, stars: [], career: 0, tours: 0 };

interface Particle {
  kind: 'text' | 'puff' | 'heart' | 'spark' | 'confetti' | 'smoke';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  text?: string;
}

const OUTSIDE_Y = 40;
const OUTSIDE_H = 222;
const LEDGE_Y = 248;
const WALL_Y = 276;
const COUNTER_Y = 452;
const FACE_Y = 470;
const FOOT_Y = 580;
const CHEF_Y = 392;
const PLAY_X = 846;
const PLAY_Y = 262;
const PLAY_R = 62;
const SOUND_X = 912;
const SOUND_Y = 46;
const SOUND_R = 26;
const menuBox = (i: number): Box => ({ x: PLAY_X - 84, y: i === 0 ? 346 : 430, w: 168, h: 58 });

interface Kitchen {
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  top: HTMLCanvasElement;
}

const itemKey = (i: Item) => (i.kind === 'bao' ? `bao:${[...i.comps].sort().join('+')}` : i.kind);
const spotX = (spot: number) => (spot * 2 + 1) * COL_W;
const colX = (col: number) => col * COL_W + COL_W / 2;

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', `${TITLE}: a food-truck cooking game`);
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;

  const keys = new Keyboard();
  const p1 = keys.player(SINGLE_PLAYER);
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, DEFAULT_SAVE);
  let save = store.load();

  let scene: Scene = 'title';
  let t = 0;
  let sceneT = 0;
  let menuIndex = 0;
  let confirmNew = false;
  let shopIndex = 0;
  let shift: Shift | null = null;
  let day = save.day;
  let lastStars = 0;
  let lastEarned = 0;
  let holdDir = 0;
  let holdT = 0;
  let visCol = 2;
  let hop = 0;
  let facing = 1;
  let serving = 0;
  let shake = 0;
  let toast: { text: string; t: number } | null = null;
  let scenery: HTMLCanvasElement | null = null;
  let kitchen: Kitchen | null = null;
  let titleSky: HTMLCanvasElement | null = null;
  let titleLand: HTMLCanvasElement | null = null;
  let truck: { back: HTMLCanvasElement; front: HTMLCanvasElement } | null = null;
  let shopBg: HTMLCanvasElement | null = null;
  const particles: Particle[] = [];
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const springs = [{ v: 0, x: 0 }, { v: 0, x: 0 }, { v: 0, x: 0 }];
  let mouseX = -1;
  let mouseY = -1;
  let hoverIdx = -1;
  let iris = 1;
  let stamped = 0;

  const titleMenu = (): { label: string; action: () => void }[] => {
    const items: { label: string; action: () => void }[] = [];
    const started = save.day > 1 || save.career > 0;
    if (started) {
      items.push({
        label: save.tours > 0 && save.day === 1 ? 'Encore Tour (keep upgrades)' : `Continue: Day ${save.day}`,
        action: () => openShopOrIntro(save.day),
      });
    }
    items.push({
      label: !started ? 'Start the Tour' : confirmNew ? 'Erase progress? Press again' : 'New Tour',
      action: () => {
        if (started && !confirmNew) {
          confirmNew = true;
          return;
        }
        confirmNew = false;
        save = structuredClone(DEFAULT_SAVE);
        store.save(save);
        goIntro(1);
      },
    });
    return items;
  };

  function setScene(next: Scene): void {
    const quiet = (scene === 'playing' && next === 'paused') || (scene === 'paused' && next === 'playing') || (scene === 'intro' && next === 'playing');
    if (!quiet && !reduceMotion) iris = 0;
    scene = next;
    sceneT = 0;
    stamped = 0;
    keys.reset();
  }

  function openShopOrIntro(d: number): void {
    day = d;
    if (save.wallet > 0 && shopRows(d).some((r) => r.kind === 'upgrade')) {
      shopIndex = 0;
      particles.length = 0;
      setScene('shop');
    } else goIntro(d);
  }

  function goIntro(d: number): void {
    day = d;
    shift = new Shift(d, save.upgrades, Math.floor(Math.random() * 1e9));
    visCol = shift.col;
    scenery = paintScenery(DAYS[d - 1].scenery, W, OUTSIDE_H);
    kitchen = paintKitchen(d, shift);
    particles.length = 0;
    setScene('intro');
  }

  function startDay(): void {
    setScene('playing');
    sfx.sequence([523, 659, 784, 1047], 0.09, { type: 'triangle', volume: 0.2 });
  }

  function finishDay(): void {
    if (!shift) return;
    lastEarned = shift.earned;
    lastStars = starsFor(shift.earned, shift.cfg.goal);
    save.wallet += shift.earned;
    save.career += shift.earned;
    save.stars[day - 1] = Math.max(save.stars[day - 1] ?? 0, lastStars);
    if (lastStars > 0) {
      if (day >= DAYS.length) {
        save.tours += 1;
        save.day = 1;
      } else save.day = day + 1;
    }
    store.save(save);
    if (lastStars > 0) {
      setScene('results');
      sfx.sequence([523, 659, 784, 659, 1047], 0.11, { type: 'triangle', volume: 0.22 });
      for (let i = 0; i < 60; i++) confetti(W / 2, 140);
    } else {
      setScene('lost');
      sfx.sequence([392, 330, 262], 0.16, { type: 'sawtooth', volume: 0.12 });
    }
  }

  // ------------------------------------------------------------ shop

  type ShopRow = { kind: 'upgrade'; def: UpgradeDef } | { kind: 'start' };

  function shopRows(d: number): ShopRow[] {
    const rows: ShopRow[] = UPGRADES.filter((u) => u.unlock <= d).map((def) => ({ kind: 'upgrade' as const, def }));
    rows.push({ kind: 'start' });
    return rows;
  }

  function buy(def: UpgradeDef): void {
    const lv = save.upgrades[def.id] ?? 0;
    if (lv >= def.costs.length) return say('Already maxed out!');
    const cost = def.costs[lv];
    if (save.wallet < cost) {
      sfx.tone({ freq: 150, duration: 0.15, type: 'square', volume: 0.12 });
      return say(`Need ${cost - save.wallet} more coins`);
    }
    save.wallet -= cost;
    save.upgrades = { ...save.upgrades, [def.id]: lv + 1 };
    store.save(save);
    sfx.sequence([660, 880, 1320], 0.07, { type: 'square', volume: 0.15 });
    for (let i = 0; i < 24; i++) confetti(W - 200, 120);
    say(`${def.name} installed!`);
  }

  function say(msg: string): void {
    toast = { text: msg, t: 2 };
  }

  // ------------------------------------------------------------ particles

  function confetti(x: number, y: number): void {
    particles.push({
      kind: 'confetti', x, y, vx: (Math.random() - 0.5) * 520, vy: -Math.random() * 380 - 80,
      life: 2.2, max: 2.2, size: 5 + Math.random() * 5,
      color: [PAL.tomato, PAL.sun, PAL.lime, PAL.sky, PAL.pink, PAL.tangerine][Math.floor(Math.random() * 6)],
    });
  }

  function emit(kind: Particle['kind'], x: number, y: number, n: number, opts: Partial<Particle> = {}): void {
    for (let i = 0; i < n; i++) {
      particles.push({
        kind, x, y,
        vx: (Math.random() - 0.5) * 60,
        vy: -30 - Math.random() * 40,
        life: 1, max: 1, size: 8 + Math.random() * 6, color: '#ffffff',
        ...opts,
      });
    }
    if (particles.length > 260) particles.splice(0, particles.length - 260);
  }

  function handleEvent(e: ShiftEvent): void {
    const sx = e.col !== undefined ? colX(e.col) : 0;
    switch (e.type) {
      case 'move':
        sfx.tone({ freq: 240, duration: 0.03, type: 'triangle', volume: 0.06 });
        break;
      case 'start':
        sfx.tone({ freq: 330, slideTo: 520, duration: 0.08, type: 'triangle', volume: 0.15 });
        emit('puff', sx, COUNTER_Y - 30, 3, { color: '#ffffff' });
        break;
      case 'ready':
        sfx.tone({ freq: 1175, duration: 0.12, type: 'sine', volume: 0.12 });
        emit('spark', sx, COUNTER_Y - 40, 6, { color: PAL.sun, vy: -60, vx: 0 });
        for (const q of particles.slice(-6)) q.vx = (Math.random() - 0.5) * 160;
        break;
      case 'burnt':
        sfx.noise({ duration: 0.4, filterFreq: 1200, filterTo: 300, volume: 0.12 });
        emit('smoke', sx, COUNTER_Y - 40, 8, { color: '#8f7f99' });
        if (!reduceMotion) shake = Math.max(shake, 0.15);
        say('Something burnt! Press SPACE there to scrape it off.');
        break;
      case 'take':
        sfx.tone({ freq: 520, slideTo: 780, duration: 0.07, type: 'square', volume: 0.1 });
        break;
      case 'add':
        sfx.tone({ freq: 700, slideTo: 900, duration: 0.06, type: 'square', volume: 0.1 });
        emit('spark', sx, COUNTER_Y - 30, 5, { color: PAL.lime });
        break;
      case 'scrape':
        sfx.noise({ duration: 0.15, filterFreq: 3000, volume: 0.1 });
        emit('smoke', sx, COUNTER_Y - 30, 3, { color: '#8f7f99' });
        break;
      case 'bin':
        sfx.noise({ duration: 0.18, filterFreq: 500, volume: 0.15 });
        emit('puff', sx, COUNTER_Y - 20, 4, { color: '#c9d8e8' });
        break;
      case 'serve':
      case 'complete': {
        const x = spotX(e.spot!);
        serving = 0.3;
        sfx.sequence(e.type === 'complete' ? [784, 988, 1319] : [784, 1047], 0.06, { type: 'square', volume: 0.12 });
        emit('text', x, 150, 1, { text: `+${e.amount}`, color: PAL.sun, size: 28, vx: 0, vy: -50, life: 1.3, max: 1.3 });
        if (e.type === 'complete') emit('heart', x, 160, 5, { color: PAL.pink, vy: -70 });
        else emit('spark', x, 170, 5, { color: PAL.sun });
        break;
      }
      case 'walkout':
        sfx.tone({ freq: 300, slideTo: 120, duration: 0.35, type: 'sawtooth', volume: 0.12 });
        emit('smoke', spotX(e.spot!), 150, 6, { color: '#8f7f99' });
        if (!reduceMotion) shake = 0.25;
        break;
      case 'wrong':
        sfx.tone({ freq: 140, duration: 0.14, type: 'square', volume: 0.12 });
        say("That's not what they ordered!");
        if (!reduceMotion) shake = Math.max(shake, 0.12);
        break;
      case 'busy':
        sfx.tone({ freq: 160, duration: 0.07, type: 'square', volume: 0.08 });
        break;
      case 'arrive':
        sfx.tone({ freq: 1568, duration: 0.08, type: 'sine', volume: 0.07 });
        break;
      case 'closing':
        sfx.sequence([880, 660, 880, 660], 0.12, { type: 'triangle', volume: 0.12 });
        say('Closing time! Serve the guests still waiting.');
        break;
    }
  }

  // ------------------------------------------------------------ update

  function update(dt: number): void {
    t += dt;
    sceneT += dt;
    if (keys.wasPressed('KeyM')) say(sfx.toggleMuted() ? 'Sound off' : 'Sound on');
    if (toast) {
      toast.t -= dt;
      if (toast.t <= 0) toast = null;
    }
    shake = Math.max(0, shake - dt);
    serving = Math.max(0, serving - dt);
    iris = Math.min(1, iris + dt / 0.35);
    springs.forEach((s, i) => spring(s, scene === 'title' && (i === hoverIdx || (i < 2 && i === menuIndex)) ? 1 : 0, dt));

    switch (scene) {
      case 'title': {
        const menu = titleMenu();
        menuIndex = Math.min(menuIndex, menu.length - 1);
        const before = menuIndex;
        if (p1.wasPressed('up')) menuIndex = (menuIndex + menu.length - 1) % menu.length;
        if (p1.wasPressed('down')) menuIndex = (menuIndex + 1) % menu.length;
        if (menuIndex !== before) {
          confirmNew = false;
          sfx.tone({ freq: 660, slideTo: 760, duration: 0.05, type: 'triangle', volume: 0.08 });
        }
        if (p1.wasPressed('action') && sceneT > 0.15) menu[menuIndex].action();
        break;
      }
      case 'intro':
        if (p1.wasPressed('action') && sceneT > 0.3) startDay();
        break;
      case 'playing':
        updatePlaying(dt);
        break;
      case 'paused':
        if ((p1.wasPressed('action') || keys.wasPressed('KeyP') || keys.wasPressed('Escape')) && sceneT > 0.1) setScene('playing');
        else if (keys.wasPressed('KeyQ')) {
          menuIndex = 0;
          setScene('title');
        }
        break;
      case 'results':
      case 'lost':
        if (scene === 'results') {
          const landed = [0, 1, 2].filter((i) => i < lastStars && sceneT > 0.45 + i * 0.25).length;
          if (landed > stamped) {
            stamped = landed;
            sfx.tone({ freq: 220 + landed * 110, slideTo: 110, duration: 0.12, type: 'square', volume: 0.14 });
            sfx.tone({ freq: 880 + landed * 220, duration: 0.08, type: 'triangle', volume: 0.1, delay: 0.04 });
          }
        }
        if (p1.wasPressed('action') && sceneT > 0.8) {
          if (scene === 'results' && day >= DAYS.length) setScene('won');
          else openShopOrIntro(save.day);
        }
        break;
      case 'shop': {
        const rows = shopRows(day);
        shopIndex = Math.min(shopIndex, rows.length - 1);
        const was = shopIndex;
        if (p1.wasPressed('up')) shopIndex = (shopIndex + rows.length - 1) % rows.length;
        if (p1.wasPressed('down')) shopIndex = (shopIndex + 1) % rows.length;
        if (shopIndex !== was) sfx.tone({ freq: 620, slideTo: 720, duration: 0.05, type: 'triangle', volume: 0.08 });
        if (p1.wasPressed('action') && sceneT > 0.2) {
          const row = rows[shopIndex];
          if (row.kind === 'start') goIntro(day);
          else buy(row.def);
        }
        break;
      }
      case 'won':
        if (Math.random() < 0.3) confetti(Math.random() * W, -10);
        if (p1.wasPressed('action') && sceneT > 1) {
          menuIndex = 0;
          setScene('title');
        }
        break;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'confetti') {
        p.vy += 500 * dt;
        p.vx *= 0.99;
      } else if (p.kind === 'puff' || p.kind === 'smoke') {
        p.size += (p.kind === 'puff' ? 8 : 18) * dt;
      }
    }
    keys.endFrame();
  }

  function updatePlaying(dt: number): void {
    const s = shift!;
    if (keys.wasPressed('KeyP') || keys.wasPressed('Escape')) {
      setScene('paused');
      return;
    }
    const dir = p1.wasPressed('left') ? -1 : p1.wasPressed('right') ? 1 : 0;
    if (dir !== 0) {
      s.cancelTarget();
      if (s.move(dir as -1 | 1)) facing = dir;
      holdDir = dir;
      holdT = 0.2;
    } else if (holdDir !== 0 && p1.isDown(holdDir < 0 ? 'left' : 'right')) {
      holdT -= dt;
      if (holdT <= 0) s.holdMove(holdDir as -1 | 1);
    } else holdDir = 0;
    if (p1.wasPressed('action')) {
      s.cancelTarget();
      s.use();
    }
    if (p1.wasPressed('up') || p1.wasPressed('alt')) {
      s.cancelTarget();
      s.serve();
    }
    s.update(dt);
    for (const e of s.events) {
      if (e.type === 'move' && e.col !== undefined) {
        facing = e.col > visCol ? 1 : e.col < visCol ? -1 : facing;
        hop = 1;
      }
      handleEvent(e);
    }
    s.events.length = 0;
    const speed = COL_W / Math.max(0.05, s.hopTime) / COL_W;
    visCol += Math.sign(s.col - visCol) * Math.min(Math.abs(s.col - visCol), speed * dt * 1.15);
    hop = Math.max(0, hop - dt / s.hopTime);
    if (s.done) finishDay();
  }

  // ------------------------------------------------------------ mouse

  function onPointer(ev: PointerEvent): void {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * W;
    const y = ((ev.clientY - rect.top) / rect.height) * H;
    canvas.focus();
    switch (scene) {
      case 'title': {
        if (Math.hypot(x - SOUND_X, y - SOUND_Y) < SOUND_R + 6) {
          sfx.toggleMuted();
          sfx.tone({ freq: 880, duration: 0.05, type: 'triangle', volume: 0.1 });
          break;
        }
        const menu = titleMenu();
        const i = menuHit(menu.length, x, y);
        if (i >= 0) {
          if (i !== menuIndex) confirmNew = false;
          menuIndex = i;
          menu[i].action();
        }
        break;
      }
      case 'intro':
        if (sceneT > 0.3) startDay();
        break;
      case 'playing': {
        const s = shift!;
        if (y >= COUNTER_Y - 60) s.goTo(Math.floor(x / COL_W), 'use');
        else if (y < LEDGE_Y + 28) {
          const spot = Math.min(4, Math.floor(x / (COL_W * 2)));
          const col = Shift.spotOf(s.col) === spot ? s.col : spot * 2 + (s.col > spot * 2 ? 1 : 0);
          s.goTo(col, 'serve');
        }
        break;
      }
      case 'paused':
        if (Math.hypot(x - (W / 2 + 200), y - (H / 2 - 105)) < 28) {
          say(sfx.toggleMuted() ? 'Sound off' : 'Sound on');
          break;
        }
        setScene('playing');
        break;
      case 'results':
      case 'lost':
        if (sceneT > 0.8) {
          if (scene === 'results' && day >= DAYS.length) setScene('won');
          else openShopOrIntro(save.day);
        }
        break;
      case 'shop': {
        const rows = shopRows(day);
        const i = Math.floor((y - SHOP_TOP) / SHOP_ROW);
        if (i >= 0 && i < rows.length && x > 120 && x < W - 120) {
          if (i === shopIndex) {
            const row = rows[i];
            if (row.kind === 'start') goIntro(day);
            else buy(row.def);
          } else shopIndex = i;
        }
        break;
      }
      case 'won':
        if (sceneT > 1) setScene('title');
        break;
    }
  }
  canvas.addEventListener('pointerdown', onPointer);

  const menuHit = (n: number, x: number, y: number) => {
    if (Math.hypot(x - PLAY_X, y - PLAY_Y) < PLAY_R + 8) return 0;
    for (let i = 0; i < n; i++) {
      const b = menuBox(i);
      if (x > b.x - 6 && x < b.x + b.w + 6 && y > b.y - 6 && y < b.y + b.h + 6) return i;
    }
    return -1;
  };

  function onMove(ev: PointerEvent): void {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((ev.clientX - rect.left) / rect.width) * W;
    mouseY = ((ev.clientY - rect.top) / rect.height) * H;
    hoverIdx = -1;
    if (scene === 'title') {
      if (Math.hypot(mouseX - SOUND_X, mouseY - SOUND_Y) < SOUND_R + 6) hoverIdx = 2;
      else hoverIdx = menuHit(titleMenu().length, mouseX, mouseY);
    }
    canvas.style.cursor = hoverIdx >= 0 || (scene === 'playing' && (mouseY >= COUNTER_Y - 60 || mouseY < LEDGE_Y + 28)) ? 'pointer' : 'default';
  }
  canvas.addEventListener('pointermove', onMove);

    // ------------------------------------------------------------ render: cached layers

  function layer(h = H): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = h;
    const g = c.getContext('2d')!;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    return [c, g];
  }

  const bx = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
  const inkd = (g: CanvasRenderingContext2D, p: Path2D, fill: string, b: Box, line = 3.5, gloss = false, shade = 0.14) =>
    inked(g, p, fill, { b, ink: INK, line, gloss, shade });

  function tiles(g: CanvasRenderingContext2D, y0: number, y1: number, a: string, b: string, size = 24): void {
    g.fillStyle = a;
    g.fillRect(0, y0, W, y1 - y0);
    g.fillStyle = b;
    for (let y = y0, r = 0; y < y1; y += size, r++) for (let x = (r % 2) * size; x < W; x += size * 2) g.fillRect(x, y, size, size);
  }

  function awningBand(g: CanvasRenderingContext2D, y: number, depth: number, stripe = 32): void {
    for (const pass of [0, 1]) {
      for (let i = 0; i * stripe < W + stripe; i++) {
        if (i % 2 !== pass) continue;
        const sx = i * stripe - 8;
        const p = new Path2D();
        p.moveTo(sx, y - 4);
        p.lineTo(sx + stripe, y - 4);
        p.lineTo(sx + stripe, y + depth);
        p.arc(sx + stripe / 2, y + depth, stripe / 2, 0, Math.PI);
        p.closePath();
        inkd(g, p, pass ? PAL.cream : PAL.tomato, bx(sx, y, stripe, depth + stripe / 2), 3, false, 0.12);
      }
    }
  }

  function paintKitchen(d: number, s: Shift): Kitchen {
    const [back, g] = layer();
    // serving ledge
    inkd(g, wobblyRect(-10, LEDGE_Y, W + 20, WALL_Y - LEDGE_Y, 4, 0, 2), PAL.wood, bx(0, LEDGE_Y, W, WALL_Y - LEDGE_Y), 4, false, 0.012);
    g.fillStyle = lightOf(PAL.wood, 0.35);
    g.fillRect(0, LEDGE_Y + 4, W, 6);
    // wall tiles
    tiles(g, WALL_Y, COUNTER_Y, PAL.cream, '#c9f2e4', 22);
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, WALL_Y);
    g.lineTo(W, WALL_Y);
    g.stroke();
    // chalkboard menu
    const menu = Object.keys(DAYS[d - 1].menu).map((id) => DISHES[id as keyof typeof DISHES]);
    const by = WALL_Y + 6;
    const bh = 72;
    inkd(g, wobblyRect(6, by, W - 12, bh, 10, 1, 4), PAL.wood, bx(6, by, W - 12, bh), 4, false, 0.2);
    const board = wobblyRect(16, by + 8, W - 32, bh - 16, 6, 0.5, 5);
    g.fillStyle = '#2f6b52';
    g.fill(board);
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke(board);
    const chalk = '#f4f7e8';
    const cell = (W - 32) / menu.length;
    const makerOf = (k: string) => (k === 'fries' ? 'Fryer' : k === 'fizz' ? 'Fizz Tap' : 'Blender');
    menu.forEach((dish, i) => {
      const x0 = 16 + cell * i;
      if (i > 0) {
        g.strokeStyle = 'rgba(244,247,232,0.35)';
        g.lineWidth = 2;
        g.setLineDash([4, 5]);
        g.beginPath();
        g.moveTo(x0, by + 14);
        g.lineTo(x0, by + bh - 14);
        g.stroke();
        g.setLineDash([]);
      }
      const recipe = dish.item.kind === 'bao' ? (['bun', ...dish.item.comps] as const) : null;
      if (cell >= 150) {
        drawItem(g, dish.item, x0 + 30, by + 36, 34);
        print(g, dish.name, x0 + 54, by + 26, 15, chalk, 'left', cell - 60);
        if (recipe) recipe.forEach((p, k) => drawComp(g, p, x0 + 62 + k * 18, by + 49, 15));
        else print(g, makerOf(dish.item.kind), x0 + 54, by + 48, 14, '#bfe8cf', 'left');
      } else {
        drawItem(g, dish.item, x0 + cell / 2, by + 30, 28);
        if (recipe) {
          const step = Math.min(17, (cell - 12) / recipe.length);
          recipe.forEach((p, k) => drawComp(g, p, x0 + cell / 2 + (k - (recipe.length - 1) / 2) * step, by + 54, 14));
        } else print(g, makerOf(dish.item.kind), x0 + cell / 2, by + 55, 13, '#bfe8cf', 'center');
      }
    });

    const [front, f] = layer();
    // steel counter
    inkd(f, wobblyRect(-10, COUNTER_Y, W + 20, FACE_Y - COUNTER_Y + 4, 3, 0, 3), '#dcecf6', bx(0, COUNTER_Y, W, FACE_Y - COUNTER_Y), 4, false, 0.012);
    f.fillStyle = '#ffffff';
    f.fillRect(0, COUNTER_Y + 4, W, 4);
    // cabinets
    f.fillStyle = shadowOf(PAL.teal, 0.45);
    f.fillRect(0, FACE_Y + 2, W, FOOT_Y - FACE_Y);
    for (const st of s.stations) {
      const x = st.col * COL_W;
      const cx = x + COL_W / 2;
      const door = wobblyRect(x + 5, FACE_Y + 6, COL_W - 10, FOOT_Y - FACE_Y - 10, 10, 1, st.col + 7);
      const b = bx(x + 5, FACE_Y + 6, COL_W - 10, FOOT_Y - FACE_Y - 10);
      if (st.locked) {
        inkd(f, door, '#d9a66a', b, 3.5, false, 0.12);
        f.save();
        f.clip(door);
        f.strokeStyle = shadowOf('#d9a66a', 0.3);
        f.lineWidth = 2.5;
        for (let yy = FACE_Y + 26; yy < FOOT_Y; yy += 20) {
          f.beginPath();
          f.moveTo(x, yy);
          f.lineTo(x + COL_W, yy);
          f.stroke();
        }
        f.restore();
        for (const sgn of [-1, 1]) {
          const plank = wobblyRect(-38, -7, 76, 14, 3, 0, 9 + sgn);
          f.save();
          f.translate(cx, FACE_Y + 46);
          f.rotate(sgn * 0.5);
          inkd(f, plank, '#c88a4a', bx(-38, -7, 76, 14), 3, false, 0.2);
          f.restore();
        }
        inkd(f, wobblyRect(cx - 13, FACE_Y + 42, 26, 20, 4, 0, 3), PAL.sun, bx(cx - 13, FACE_Y + 42, 26, 20), 3, true);
        f.strokeStyle = INK;
        f.lineWidth = 3.5;
        f.beginPath();
        f.arc(cx, FACE_Y + 42, 8, Math.PI, 0);
        f.stroke();
        label(f, 'Opens', cx, FACE_Y + 76, 14, PAL.cream);
        label(f, `Day ${st.def.unlock}`, cx, FACE_Y + 94, 16, PAL.sun);
        continue;
      }
      inkd(f, door, st.col % 2 ? PAL.teal : '#2bd0ba', b, 3.5, false, 0.1);
      label(f, st.def.name, cx, FACE_Y + 25, 15, '#ffffff', 'center', COL_W - 16);
      f.fillStyle = INK;
      f.beginPath();
      f.arc(x + COL_W - 16, FACE_Y + 72, 3.5, 0, Math.PI * 2);
      f.fill();
    }
    // floor
    tiles(f, FOOT_Y, H, PAL.tomato, PAL.cream, 20);
    f.strokeStyle = INK;
    f.lineWidth = 4;
    f.beginPath();
    f.moveTo(0, FOOT_Y);
    f.lineTo(W, FOOT_Y);
    f.stroke();

    const [top, tg] = layer(OUTSIDE_Y + 40);
    tg.fillStyle = shadowOf(PAL.teal, 0.2);
    tg.fillRect(0, 0, W, OUTSIDE_Y);
    tg.fillStyle = PAL.teal;
    tg.fillRect(0, 0, W, 6);
    awningBand(tg, OUTSIDE_Y - 2, 6, 32);
    tg.strokeStyle = INK;
    tg.lineWidth = 4;
    tg.beginPath();
    tg.moveTo(0, OUTSIDE_Y - 4);
    tg.lineTo(W, OUTSIDE_Y - 4);
    tg.stroke();
    return { back, front, top };
  }

  function paintTitleLayers(): void {
    const [s, g] = layer();
    sky(g, W, H, '#2fb2ff', '#d8f6ff');
    titleSky = s;
    const [l, lg] = layer();
    hills(lg, W, H, 452, 34, '#a6e36b', { seed: 4, ink: '#6fae3f' });
    hills(lg, W, H, 500, 18, '#69c93b', { seed: 11, ink: '#2f6b1a', tufts: true });
    inkd(lg, wobblyRect(-20, 530, W + 40, 100, 6, 1, 3), '#f5d08a', bx(0, 530, W, 70), 4, false, 0.012);
    const r = [0.13, 0.31, 0.47, 0.66, 0.82, 0.95];
    r.forEach((u, i) => {
      lg.fillStyle = shadowOf('#f5d08a', 0.22);
      lg.beginPath();
      lg.ellipse(u * W, 560 + (i % 3) * 12, 10 + (i % 2) * 6, 4 + (i % 2) * 2, 0, 0, Math.PI * 2);
      lg.fill();
    });
    titleLand = l;
    truck = paintTruck();
  }

  // ------------------------------------------------------------ render: stations

  function porthole(x: number, y: number, r: number): void {
    inkd(ctx, ellipsePath(x, y, r, r), PAL.cream, bx(x - r, y - r, r * 2, r * 2), 3, false, 0.1);
  }

  function ring(x: number, y: number, r: number, frac: number, color: string): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fff3cf';
    ctx.lineWidth = 4;
    ctx.stroke();
    if (frac > 0) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac));
      ctx.stroke();
    }
    ctx.restore();
  }

  function badge(x: number, y: number, kind: 'ok' | 'warn' | 'burnt'): void {
    const r = 9;
    const col = kind === 'ok' ? PAL.lime : kind === 'warn' ? PAL.sun : PAL.tomato;
    inkd(ctx, ellipsePath(x, y, r, r), col, bx(x - r, y - r, r * 2, r * 2), 2.5, true, 0.12);
    ctx.save();
    ctx.strokeStyle = kind === 'warn' ? INK : '#ffffff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (kind === 'ok') {
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x - 1, y + 3.5);
      ctx.lineTo(x + 4.5, y - 3.5);
    } else if (kind === 'warn') {
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 1);
      ctx.moveTo(x, y + 4.5);
      ctx.lineTo(x, y + 4.6);
    } else {
      ctx.moveTo(x - 4, y - 4);
      ctx.lineTo(x + 4, y + 4);
      ctx.moveTo(x + 4, y - 4);
      ctx.lineTo(x - 4, y + 4);
    }
    ctx.stroke();
    ctx.restore();
  }

  function emptyCup(x: number, y: number, s: number): void {
    const p = new Path2D();
    p.moveTo(x - s * 0.31, y - s * 0.24);
    p.lineTo(x + s * 0.31, y - s * 0.24);
    p.lineTo(x + s * 0.22, y + s * 0.42);
    p.lineTo(x - s * 0.22, y + s * 0.42);
    p.closePath();
    inkd(ctx, p, '#eef8ff', bx(x - s * 0.31, y - s * 0.24, s * 0.62, s * 0.66), 2.5, true, 0.1);
  }

  function fillingCup(kind: 'fizz' | 'shake', x: number, y: number, s: number, frac: number): void {
    emptyCup(x, y, s);
    const top = y - s * 0.5;
    const bot = y + s * 0.46;
    const level = bot - (bot - top) * clamp01(frac);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - s, level, s * 2, bot - level + 4);
    ctx.clip();
    drawItem(ctx, { kind, comps: [] }, x, y, s);
    ctx.restore();
  }

  function drawStation(st: StationState, active: boolean): void {
    const x = st.col * COL_W;
    const cx = x + COL_W / 2;
    if (st.locked) return;
    if (st.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, st.flash * 1.6);
      ctx.fillStyle = '#ffffff';
      ctx.fill(wobblyRect(x + 5, FACE_Y + 6, COL_W - 10, FOOT_Y - FACE_Y - 10, 10, 1, st.col + 7));
      ctx.restore();
    }
    const base = COUNTER_Y + 4;
    const py = FACE_Y + 72;
    switch (st.def.id) {
      case 'greens':
      case 'pickle':
      case 'chili':
      case 'choco': {
        inkd(ctx, ellipsePath(cx, base - 12, 36, 10), shadowOf('#ffffff', 0.25), bx(cx - 36, base - 22, 72, 20), 3, false, 0);
        for (let k = 0; k < 5; k++) drawComp(ctx, st.def.comp!, cx - 18 + (k % 3) * 18, base - 16 - (k > 2 ? 9 : 0), 18);
        const bowl = new Path2D();
        bowl.moveTo(cx - 38, base - 12);
        bowl.quadraticCurveTo(cx - 36, base + 4, cx, base + 4);
        bowl.quadraticCurveTo(cx + 36, base + 4, cx + 38, base - 12);
        bowl.quadraticCurveTo(cx, base - 4, cx - 38, base - 12);
        bowl.closePath();
        inkd(ctx, bowl, '#ffffff', bx(cx - 38, base - 12, 76, 16), 3, true, 0.2);
        porthole(cx, py, 25);
        drawComp(ctx, st.def.comp!, cx, py, 30);
        break;
      }
      case 'bin': {
        const can = new Path2D();
        can.moveTo(cx - 22, base - 36);
        can.lineTo(cx + 22, base - 36);
        can.lineTo(cx + 18, base);
        can.lineTo(cx - 18, base);
        can.closePath();
        inkd(ctx, can, '#6fcf3a', bx(cx - 22, base - 36, 44, 36), 3, true, 0.16);
        ctx.strokeStyle = shadowOf('#6fcf3a', 0.4);
        ctx.lineWidth = 3;
        for (const k of [-8, 0, 8]) {
          ctx.beginPath();
          ctx.moveTo(cx + k, base - 30);
          ctx.lineTo(cx + k * 0.85, base - 6);
          ctx.stroke();
        }
        const lidLift = st.flash > 0 ? -6 : 0;
        inkd(ctx, wobblyRect(cx - 26, base - 44 + lidLift, 52, 10, 4, 0, 2), '#4fb52a', bx(cx - 26, base - 44, 52, 10), 3, false, 0.1);
        porthole(cx, py, 25);
        ctx.save();
        ctx.translate(cx, py + 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-9, -12);
        ctx.lineTo(9, -12);
        ctx.moveTo(-7, -8);
        ctx.lineTo(-5, 10);
        ctx.lineTo(5, 10);
        ctx.lineTo(7, -8);
        ctx.stroke();
        ctx.restore();
        break;
      }
      default:
        drawCooker(st, cx, base, py);
    }
    if (active) {
      const bob = reduceMotion ? 0 : Math.abs(Math.sin(t * 6)) * -5;
      ctx.save();
      ctx.translate(cx, FACE_Y - 2 + bob);
      ctx.rotate(Math.PI / 2);
      pointer(ctx, 0, 0, 18);
      ctx.restore();
    }
  }

  function drawCooker(st: StationState, cx: number, base: number, py: number): void {
    const id = st.def.id;
    const n = st.slots.length;
    const gap = n === 1 ? 0 : n === 2 ? 40 : 28;
    const cook = st.def.cookTime ?? 1;
    // appliance body
    if (id === 'grill') {
      inkd(ctx, wobblyRect(cx - 44, base - 18, 88, 18, 5, 0, 2), '#5d4a63', bx(cx - 44, base - 18, 88, 18), 3, false, 0.2);
      ctx.strokeStyle = '#8c7a93';
      ctx.lineWidth = 2.5;
      for (let k = -34; k <= 34; k += 11) {
        ctx.beginPath();
        ctx.moveTo(cx + k, base - 14);
        ctx.lineTo(cx + k, base - 4);
        ctx.stroke();
      }
    } else if (id === 'fryer') {
      inkd(ctx, wobblyRect(cx - 42, base - 30, 84, 30, 7, 0, 3), '#dcecf6', bx(cx - 42, base - 30, 84, 30), 3, true, 0.18);
      ctx.fillStyle = PAL.sun;
      ctx.fillRect(cx - 34, base - 25, 68, 7);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - 34, base - 25, 68, 7);
    } else if (id === 'tap') {
      inkd(ctx, wobblyRect(cx - 38, base - 70, 76, 20, 6, 0, 4), '#dcecf6', bx(cx - 38, base - 70, 76, 20), 3, true, 0.18);
      inkd(ctx, ellipsePath(cx, base - 60, 7, 7), PAL.sun, bx(cx - 7, base - 67, 14, 14), 2.5, true);
    } else if (id === 'blender') {
      inkd(ctx, wobblyRect(cx - 42, base - 12, 84, 12, 4, 0, 5), PAL.pink, bx(cx - 42, base - 12, 84, 12), 3, true, 0.18);
    }
    const rr = n === 1 ? 23 : n === 2 ? 17 : 13;
    const icon = st.def.output!;
    st.slots.forEach((slot, i) => {
      const sx = cx + (i - (n - 1) / 2) * gap;
      const rx = cx + (i - (n - 1) / 2) * (n === 1 ? 0 : n === 2 ? 40 : 28);
      const s = n === 3 ? 22 : 26;
      const cooking = slot?.state === 'cooking';
      const k = slot && cooking ? slot.t / cook : 1;
      // on the counter
      if (id === 'steamer') {
        const bw = n === 3 ? 26 : 32;
        inkd(ctx, wobblyRect(sx - bw / 2, base - 24, bw, 24, 6, 0, i + 2), '#e8b86a', bx(sx - bw / 2, base - 24, bw, 24), 3, false, 0.2);
        ctx.strokeStyle = shadowOf('#e8b86a', 0.35);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - bw / 2 + 3, base - 12);
        ctx.lineTo(sx + bw / 2 - 3, base - 12);
        ctx.stroke();
        if (cooking) {
          const lid = new Path2D();
          lid.ellipse(sx, base - 24, bw / 2 + 2, 12, 0, Math.PI, Math.PI * 2);
          lid.closePath();
          inkd(ctx, lid, '#f0c97f', bx(sx - bw / 2, base - 36, bw, 12), 3, true, 0.2);
          if (!reduceMotion && Math.random() < 0.05) emit('puff', sx, base - 40, 1, { color: '#ffffff', size: 6, vy: -40 });
        } else if (slot) drawComp(ctx, 'bun', sx, base - 34, s);
      } else if (id === 'grill' && slot) {
        const col = slot.state === 'burnt' ? '#3d2f3a' : mix('#ff9a9a', '#a8532a', k);
        const p = ellipsePath(sx, base - 20, s * 0.5, s * 0.24);
        inkd(ctx, p, col, bx(sx - s * 0.5, base - 20 - s * 0.24, s, s * 0.48), 2.5, slot.state !== 'burnt', 0.25);
        if (slot.state === 'burnt' && (t * 3 + i) % 1 < 0.08) emit('smoke', sx, base - 30, 1, { color: '#8f7f99' });
      } else if (id === 'fryer' && slot) {
        if (slot.state === 'burnt') inkd(ctx, wobblyRect(sx - 10, base - 42, 20, 16, 5, 1, i), '#3d2f3a', bx(sx - 10, base - 42, 20, 16), 2.5);
        else if (cooking) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(sx, base - 26);
          ctx.lineTo(sx + 10, base - 46);
          ctx.stroke();
          if (!reduceMotion && Math.random() < 0.08) emit('spark', sx + (Math.random() - 0.5) * 30, base - 26, 1, { color: '#ffffff', size: 4, vy: -20 });
        } else drawItem(ctx, { kind: 'fries', comps: [] }, sx, base - 44, s * 0.95);
      } else if ((id === 'tap' || id === 'blender') && slot) {
        const kind = id === 'tap' ? 'fizz' : 'shake';
        if (id === 'blender') {
          const jar = new Path2D();
          jar.moveTo(sx - 13, base - 50);
          jar.lineTo(sx + 13, base - 50);
          jar.lineTo(sx + 10, base - 12);
          jar.lineTo(sx - 10, base - 12);
          jar.closePath();
          if (cooking) {
            inkd(ctx, jar, '#eef8ff', bx(sx - 13, base - 50, 26, 38), 2.5, true, 0.1);
            const lvl = base - 12 - 34 * k;
            ctx.save();
            ctx.clip(jar);
            ctx.fillStyle = PAL.tangerine;
            ctx.fillRect(sx - 14, lvl + Math.sin(t * 30) * 2, 28, base - lvl);
            ctx.restore();
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2.5;
            ctx.stroke(jar);
            inkd(ctx, wobblyRect(sx - 14, base - 56, 28, 7, 3, 0, 1), PAL.pink, bx(sx - 14, base - 56, 28, 7), 2.5);
          } else drawItem(ctx, { kind, comps: [] }, sx, base - 26, s);
        } else {
          if (cooking) {
            fillingCup(kind, sx, base - 22, s, k);
            ctx.fillStyle = '#ffe24a';
            ctx.fillRect(sx - 2, base - 50, 4, 20);
          } else drawItem(ctx, { kind, comps: [] }, sx, base - 22, s);
        }
      }
      // porthole on the cabinet
      porthole(rx, py, rr);
      ctx.save();
      if (!slot) ctx.globalAlpha = 0.45;
      const is = rr * 1.25;
      if (icon === 'bun' || icon === 'patty') drawComp(ctx, icon, rx, py, is);
      else drawItem(ctx, { kind: icon, comps: [] }, rx, py - 1, is * 0.95);
      ctx.restore();
      if (!slot) return;
      const bxp = rx + rr * 0.75;
      const byp = py - rr * 0.75;
      if (cooking) ring(rx, py, rr + 1, k, PAL.sun);
      else if (slot.state === 'ready') {
        const burnIn = st.def.burnAfter !== undefined ? st.def.burnAfter - slot.t : Infinity;
        const danger = burnIn < 3;
        const flash = (t * 6) % 1 < 0.5;
        ring(rx, py, rr + 1, 1, danger ? (flash ? PAL.tomato : PAL.tangerine) : PAL.lime);
        badge(bxp, byp, danger ? 'warn' : 'ok');
      } else {
        ring(rx, py, rr + 1, 1, PAL.tomato);
        badge(bxp, byp, 'burnt');
      }
    });
  }

  // ------------------------------------------------------------ render: guests

  function drawTicket(c: Customer, x: number): void {
    if (c.phase === 'out') return;
    const n = c.want.length;
    const w = Math.max(80, n * 48 + 22);
    const h = 80;
    const y = OUTSIDE_Y + 14;
    const pop = c.phase === 'in' ? easeOutBack(Math.min(1, c.t / 0.45), 2.2) : 1;
    if (pop <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(reduceMotion ? 0 : Math.sin(t * 2 + c.id) * 0.03);
    ctx.scale(pop, pop);
    const p = ticketPath(-w / 2, 0, w, h, 0, true);
    ctx.fillStyle = 'rgba(43,21,8,0.25)';
    ctx.translate(4, 5);
    ctx.fill(p);
    ctx.translate(-4, -5);
    inkd(ctx, p, '#fffdf4', bx(-w / 2, 0, w, h), 3, false, 0.06);
    ctx.strokeStyle = '#ffb3c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, 12);
    ctx.lineTo(w / 2 - 6, 12);
    ctx.stroke();
    inkd(ctx, wobblyRect(-6, -14, 12, 22, 3, 0, c.id), PAL.wood, bx(-6, -14, 12, 22), 2.5, false, 0.2);
    c.want.forEach((item, i) => drawItem(ctx, item, -((n - 1) * 46) / 2 + i * 46, 38, 34));
    const frac = Math.max(0, c.patience / c.maxPatience);
    const col = frac > 0.5 ? PAL.lime : frac > 0.25 ? PAL.sun : (t * 5) % 1 < 0.5 ? PAL.tomato : PAL.pink;
    meter(ctx, -w / 2 + 10, h - 22, w - 20, 12, frac, col);
    ctx.restore();
  }

  // ------------------------------------------------------------ render: play

  function renderPlay(): void {
    const s = shift!;
    const cfg = s.cfg;
    const k = kitchen!;
    ctx.save();
    if (shake > 0 && !reduceMotion) ctx.translate((Math.random() - 0.5) * 8 * shake * 4, (Math.random() - 0.5) * 3 * shake * 4);
    if (scenery) ctx.drawImage(scenery, 0, OUTSIDE_Y);
    if (cfg.scenery === 'snow') {
      for (let i = 0; i < 36; i++) {
        const fx = (i * 197 + Math.sin(t + i) * 20) % W;
        const fy = OUTSIDE_Y + ((i * 53 + t * (24 + (i % 5) * 6)) % OUTSIDE_H);
        inkd(ctx, ellipsePath(fx, fy, 3.5, 3.5), '#ffffff', bx(fx - 3.5, fy - 3.5, 7, 7), 1.5, false, 0);
      }
    }
    const cx = colX(visCol);
    for (const c of s.customers) if (c) drawCustomer(ctx, c, spotX(c.spot), LEDGE_Y + 14, t, cx);
    ctx.drawImage(k.back, 0, 0);
    // serving marker on the ledge
    const spot = Shift.spotOf(s.col);
    const target = s.customers[spot];
    const match = target && target.phase === 'wait' && s.hands.some((h) => target.want.some((w) => itemKey(w) === itemKey(h)));
    const mb = wobblyRect(spot * COL_W * 2 + 8, LEDGE_Y + 5, COL_W * 2 - 16, 10, 5, 0, 3);
    inkd(ctx, mb, match ? PAL.sun : lightOf(PAL.wood, 0.5), bx(spot * COL_W * 2 + 8, LEDGE_Y + 5, COL_W * 2 - 16, 10), 2.5, false, 0);
    ctx.drawImage(k.top, 0, 0);
    for (const c of s.customers) if (c) drawTicket(c, spotX(c.spot));
    if (match) {
      const b = reduceMotion ? 0 : Math.abs(Math.sin(t * 7)) * -6;
      ctx.save();
      ctx.translate(spotX(spot), LEDGE_Y + 4 + b);
      ctx.scale(0.85, 0.85);
      keycap(ctx, 0, 0, 'up');
      ctx.restore();
    }
    const tgt = s.customers[spot];
    drawChef(ctx, cx, CHEF_Y, t, {
      hop, serving, facing,
      lookX: tgt ? (spotX(spot) - cx) / 120 : facing * 0.4,
      lookY: tgt ? -0.8 : 0.3,
      mood: serving > 0 ? 'happy' : toast && toast.t > 1.6 && /not what|burnt/i.test(toast.text) ? 'oops' : 'idle',
    });
    ctx.drawImage(k.front, 0, 0);
    s.stations.forEach((st) => drawStation(st, st.col === s.col));
    s.hands.forEach((item, i) => {
      const hx = cx + (i === 0 ? 52 : -52);
      const hy = CHEF_Y - 26 + (reduceMotion ? 0 : Math.sin(t * 5 + i) * 2);
      inkd(ctx, ellipsePath(hx, hy + 14, 26, 9), '#ffffff', bx(hx - 26, hy + 5, 52, 18), 3, true, 0.25);
      drawItem(ctx, item, hx, hy, 34);
    });
    if (s.capacity > s.hands.length && s.hands.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(43,21,8,0.45)';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(cx - 52, CHEF_Y - 12, 24, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    drawHud(s);
  }

  function clockIcon(x: number, y: number, r: number): void {
    for (const sd of [-1, 1]) inkd(ctx, ellipsePath(x + sd * r * 0.7, y - r * 0.8, r * 0.38, r * 0.38), PAL.tomato, bx(x - r, y - r * 1.2, r * 2, r), 2.5);
    inkd(ctx, ellipsePath(x, y, r, r), '#ffffff', bx(x - r, y - r, r * 2, r * 2), 3, false, 0.1);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - r * 0.6);
    ctx.moveTo(x, y);
    ctx.lineTo(x + r * 0.45, y + r * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(s: Shift): void {
    const dayW = measure(ctx, `DAY ${s.day}`, 18);
    label(ctx, `DAY ${s.day}`, 14, 19, 18, PAL.sun, 'left');
    label(ctx, s.cfg.name, 26 + dayW, 19, 16, '#ffffff', 'left', W / 2 - 140 - dayW);
    const left = Math.max(0, Math.ceil(s.time));
    const txt = s.open ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Closing';
    const frac = Math.max(0, s.time / s.cfg.duration);
    clockIcon(W / 2 - 96, 20, 12);
    meter(ctx, W / 2 - 76, 9, 160, 22, s.open ? frac : 1, s.open ? (frac < 0.2 ? PAL.tomato : PAL.sun) : '#c9b8e8');
    label(ctx, txt, W / 2 + 4, 20, 16, '#ffffff');
    const g = s.cfg.goal;
    const gx = W - 252;
    coin(ctx, gx - 18, 20, 12);
    meter(ctx, gx, 9, 238, 22, Math.min(1, s.earned / (g * 1.6)), s.earned >= g ? PAL.lime : PAL.tangerine);
    for (const [k, m] of [[1, 1], [2, 1.3], [3, 1.6]] as const) {
      const sxp = gx + 238 * (m / 1.6) - (k === 3 ? 13 : 0);
      star(ctx, sxp, 20, 11, s.earned >= Math.round(g * m));
    }
    label(ctx, `${s.earned} / ${g}`, gx + 80, 20, 16, '#ffffff');
    if (toast && scene === 'playing') drawToast(W / 2, 222);
  }

  function drawToast(x: number, y: number): void {
    if (!toast) return;
    const a = Math.min(1, (2 - toast.t) * 6);
    const sc = reduceMotion ? 1 : easeOutBack(a, 2.4);
    ctx.save();
    ctx.globalAlpha = Math.min(1, toast.t * 3);
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.font = 'bold 17px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    const tw = ctx.measureText(toast.text).width + 44;
    const p = ticketPath(-tw / 2, -18, tw, 36, 8);
    ctx.fillStyle = 'rgba(43,21,8,0.3)';
    ctx.translate(3, 4);
    ctx.fill(p);
    ctx.translate(-3, -4);
    inkd(ctx, p, PAL.sun, bx(-tw / 2, -18, tw, 36), 3, false, 0.04);
    print(ctx, toast.text, 0, 0, 17, INK, 'center');
    ctx.restore();
  }

  function renderParticles(): void {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      if (p.kind === 'text') {
        const age = p.max - p.life;
        const sc = reduceMotion ? 1 : easeOutBack(Math.min(1, age / 0.25), 3);
        ctx.translate(p.x, p.y);
        ctx.scale(sc, sc);
        label(ctx, p.text!, 0, 0, p.size, p.color);
      } else if (p.kind === 'heart') {
        const s = p.size * 0.6;
        const hp = new Path2D();
        hp.moveTo(p.x, p.y + s);
        hp.bezierCurveTo(p.x - s * 2, p.y - s * 0.5, p.x - s * 0.6, p.y - s * 1.8, p.x, p.y - s * 0.6);
        hp.bezierCurveTo(p.x + s * 0.6, p.y - s * 1.8, p.x + s * 2, p.y - s * 0.5, p.x, p.y + s);
        hp.closePath();
        inkd(ctx, hp, p.color, bx(p.x - s * 1.5, p.y - s * 1.6, s * 3, s * 2.6), 2, true, 0.15);
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 8);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.kind === 'spark') {
        const r = Math.max(3, p.size * 0.45) * (0.5 + a * 0.5);
        inkd(ctx, starPath(p.x, p.y, r, p.life * 3), p.color, bx(p.x - r, p.y - r, r * 2, r * 2), 1.5, false, 0);
      } else {
        const r = p.size * 0.6;
        ctx.globalAlpha = a * (p.kind === 'puff' ? 0.85 : 0.9);
        inked(ctx, ellipsePath(p.x, p.y, r, r), p.color, {
          b: bx(p.x - r, p.y - r, r * 2, r * 2), ink: p.kind === 'puff' ? '#9cc4e8' : INK, line: 2, gloss: false, shade: 0.18,
        });
      }
      ctx.restore();
    }
  }

  // ------------------------------------------------------------ render: title

  function drawTitleScene(withJunoWave: boolean, mood: 'happy' | 'idle' = 'happy'): void {
    if (!titleSky) paintTitleLayers();
    ctx.drawImage(titleSky!, 0, 0);
    sunburst(ctx, 480, 330, 820, 20, '#ffffff', reduceMotion ? 0 : t * 0.15, 0.3);
    const drift = reduceMotion ? 0 : t * 9;
    for (const [x0, y, sz, seed] of [[80, 120, 40, 3], [690, 96, 34, 7], [330, 214, 26, 5]] as const) {
      const x = ((x0 + drift) % (W + 240)) - 120;
      cloud(ctx, x, y, sz, { seed });
    }
    ctx.drawImage(titleLand!, 0, 0);
    ctx.save();
    ctx.fillStyle = 'rgba(43,21,8,0.22)';
    ctx.beginPath();
    ctx.ellipse(460, 556, 360, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const bounce = reduceMotion ? 0 : Math.abs(Math.sin(t * 5)) * -2.5;
    ctx.save();
    ctx.translate(0, bounce);
    ctx.drawImage(truck!.back, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(294, 0, 372, 446);
    ctx.clip();
    ctx.translate(480, 392);
    ctx.scale(2.15, 2.15);
    const lookX = mouseX >= 0 ? Math.max(-1, Math.min(1, (mouseX - 480) / 260)) : 0.5;
    const lookY = mouseY >= 0 ? Math.max(-1, Math.min(1, (mouseY - 380) / 260)) : -0.1;
    drawChef(ctx, 0, 0, t, { hop: 0, serving: 0, facing: 1, wave: withJunoWave && !reduceMotion ? t * 0.9 : 0, mood, lookX, lookY });
    ctx.restore();
    ctx.drawImage(truck!.front, 0, 0);
    drawBao(ctx, ['patty', 'greens'], 366, 410, 66);
    drawItem(ctx, { kind: 'fizz', comps: [] }, 596, 404, 52);
    ctx.restore();
    drawWheel(ctx, 310, 512, 44, 0.3);
    drawWheel(ctx, 666, 512, 44, 1.1);
  }

  const titleGuest: Customer = {
    id: 41, spot: 0, want: [], total: 1, patience: 1, maxPatience: 1, phase: 'wait', t: 1, happy: true, bounce: 0,
    look: { hue: 330, ears: 1, hat: 0, eyes: 0, size: 1 },
  };

  function renderTitle(): void {
    drawTitleScene(true);
    titleGuest.bounce = reduceMotion ? 0 : (t % 2.4) < 0.35 ? 0.35 - (t % 2.4) : 0;
    drawCustomer(ctx, titleGuest, 62, 592, t, 480);
    const appear = reduceMotion ? 1 : clamp01(sceneT / 0.55);
    letters(ctx, 'BUN', 480, 74, { size: 84, fill: PAL.sun, ink: INK, seed: 21, tracking: -6, depth: 14, appear, time: reduceMotion ? 0 : t });
    letters(ctx, 'VOYAGE', 480, 166, { size: 92, fill: PAL.tomato, ink: INK, seed: 5, tracking: -6, depth: 14, appear: reduceMotion ? 1 : clamp01((sceneT - 0.12) / 0.55), time: reduceMotion ? 0 : t + 0.5 });

    const menu = titleMenu();
    const popAt = (d: number) => (reduceMotion ? 1 : easeOutElastic(clamp01((sceneT - d) / 0.4)));
    const pp = popAt(0.25);
    if (pp > 0.01) {
      ctx.save();
      ctx.translate(PLAY_X, PLAY_Y);
      ctx.scale(pp, pp);
      playButton(ctx, 0, 0, PLAY_R, PAL.lime, springs[0].x, INK);
      ctx.restore();
    }
    const started = save.day > 1 || save.career > 0;
    const firstLabel = !started ? 'START' : save.tours > 0 && save.day === 1 ? 'ENCORE' : `DAY ${save.day}`;
    menu.forEach((_, i) => {
      const p = popAt(0.35 + i * 0.08);
      if (p < 0.01) return;
      const b = menuBox(i);
      ctx.save();
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.scale(p, p);
      ctx.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
      const lab = i === 0 ? firstLabel : confirmNew ? 'SURE?' : 'NEW TOUR';
      ticketButton(ctx, b, lab, { color: i === 0 ? PAL.sun : confirmNew ? PAL.tomato : PAL.sky, hover: springs[i].x, seed: i + 2, size: 22 });
      ctx.restore();
    });
    if (confirmNew) label(ctx, 'Erases your save', PLAY_X, 512, 15, PAL.cream);
    if (appear >= 1) {
      const sel = menuIndex === 0 ? { x: PLAY_X - PLAY_R - 26, y: PLAY_Y } : { x: menuBox(1).x - 22, y: menuBox(1).y + 26 };
      pointer(ctx, sel.x + (reduceMotion ? 0 : Math.sin(t * 8) * 4), sel.y, 24);
    }
    speakerButton(ctx, SOUND_X, SOUND_Y, SOUND_R, sfx.isMuted, springs[2].x);
    if (save.career > 0) {
      const total = save.stars.reduce((a, b) => a + (b ?? 0), 0);
      star(ctx, 36, 44, 20, true);
      label(ctx, `${total} / ${DAYS.length * 3}`, 64, 46, 20, '#ffffff', 'left');
    }
  }

  // ------------------------------------------------------------ render: day card, results, shop, win, pause

  function dim(a = 0.38): void {
    ctx.fillStyle = `rgba(43,21,8,${a})`;
    ctx.fillRect(0, 0, W, H);
  }

  function slideIn(delay = 0): number {
    return reduceMotion ? 0 : (1 - easeOutBack(clamp01((sceneT - delay) / 0.35), 1.8)) * -640;
  }

  function recipeRow(item: Item, x: number, y: number): void {
    if (item.kind !== 'bao') {
      const maker = item.kind === 'fries' ? 'Fryer' : item.kind === 'fizz' ? 'Fizz Tap' : 'Blender';
      print(ctx, `from the ${maker}`, x, y, 16, '#7a4a2a', 'left');
      return;
    }
    const parts = ['bun' as const, ...item.comps];
    parts.forEach((p, k) => {
      drawComp(ctx, p, x + 12 + k * 40, y, 22);
      if (k < parts.length - 1) label(ctx, '+', x + 32 + k * 40, y + 1, 16, PAL.cream);
    });
  }

  function renderIntro(): void {
    renderPlay();
    dim();
    const s = shift!;
    const fresh = newOnDay(day);
    const shown = fresh.dishes.slice(0, 3);
    const pw = 640;
    const ph = 214 + (shown.length ? 36 + shown.length * 54 : 50) + (day === 1 ? 60 : 0) + 70;
    const px = W / 2 - pw / 2;
    const py = Math.max(8, H / 2 - ph / 2) + slideIn();
    card(ctx, bx(px, py, pw, ph), { tilt: -0.012, seed: day + 3 });
    label(ctx, `DAY ${day} OF ${DAYS.length}`, W / 2, py + 40, 20, PAL.tangerine);
    letters(ctx, s.cfg.name, W / 2, py + 96, { size: 42, fill: PAL.teal, ink: INK, seed: day * 7, tracking: -4, depth: 10 });
    const goalText = `Earn ${s.cfg.goal} coins`;
    const gw = measure(ctx, goalText, 20);
    coin(ctx, W / 2 - gw / 2 - 10, py + 154, 13);
    label(ctx, goalText, W / 2 + 12, py + 154, 20, '#ffffff');
    let y = py + 196;
    if (shown.length) {
      label(ctx, day === 1 ? 'On the menu' : 'New on the menu', W / 2, y, 18, PAL.pink);
      y += 10;
      shown.forEach((dish, i) => {
        const ry = y + 30 + i * 54;
        drawItem(ctx, dish.item, px + 84, ry, 44);
        print(ctx, dish.name, px + 124, ry - 12, 20, INK, 'left');
        recipeRow(dish.item, px + 124, ry + 14);
      });
      y += 26 + shown.length * 54;
    } else {
      print(ctx, 'Same menu, hungrier crowd. Keep the grill busy!', W / 2, y + 10, 18, INK, 'center');
      y += 40;
    }
    if (day === 1) {
      const row = y + 30;
      keycap(ctx, px + 92, row, 'left');
      keycap(ctx, px + 134, row, 'right');
      print(ctx, 'walk', px + 160, row - 2, 16, INK, 'left');
      keycap(ctx, px + 262, row, 'SPACE', 70);
      print(ctx, 'cook, take, add', px + 304, row - 2, 16, INK, 'left');
      keycap(ctx, px + 470, row, 'up');
      print(ctx, 'serve', px + 496, row - 2, 16, INK, 'left');
    }
    const bp = reduceMotion ? 1 : easeOutElastic(clamp01((sceneT - 0.3) / 0.45));
    if (bp > 0.01) {
      const b = bx(W / 2 - 120, py + ph - 76, 240, 58);
      ctx.save();
      ctx.translate(W / 2, b.y + 29);
      ctx.scale(bp, bp);
      ctx.translate(-W / 2, -(b.y + 29));
      ticketButton(ctx, b, 'OPEN HATCH', { color: PAL.lime, hover: 0.5 + Math.sin(t * 5) * 0.5, seed: 4, size: 24 });
      ctx.restore();
    }
  }

  function renderResults(passed: boolean): void {
    renderPlay();
    dim(0.42);
    if (!reduceMotion) sunburst(ctx, W / 2, 150, 600, 18, passed ? '#fff3cf' : '#ffd0c0', t * 0.15, passed ? 0.22 : 0.1);
    const s = shift!;
    const pw = 560;
    const ph = passed ? 400 : 432;
    const px = W / 2 - pw / 2;
    const py = H / 2 - ph / 2;
    const pop = reduceMotion ? 1 : easeOutBack(clamp01(sceneT / 0.3), 2);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(pop, pop);
    ctx.translate(-W / 2, -H / 2);
    card(ctx, bx(px, py, pw, ph), { tilt: 0.012, seed: 9, color: passed ? PAL.cream : '#ffe6d6' });
    letters(ctx, passed ? 'GREAT SHIFT!' : 'SO CLOSE!', W / 2, py + 58, { size: 50, fill: passed ? PAL.sun : PAL.tomato, ink: INK, seed: passed ? 13 : 17, tracking: -4, depth: 10 });
    for (let i = 0; i < 3; i++) {
      const on = i < lastStars;
      const k = reduceMotion ? 1 : clamp01((sceneT - 0.3 - i * 0.25) / 0.18);
      const sc = on ? (k <= 0 ? 0 : 1 + (1 - easeOutBack(k, 3)) * 1.2) : 1;
      if (on && k <= 0) star(ctx, W / 2 - 80 + i * 80, py + 134, 30, false);
      else star(ctx, W / 2 - 80 + i * 80, py + 134, 30 * sc, on);
    }
    const rows: [string, string][] = [
      ['Coins earned', `${lastEarned} of ${s.cfg.goal}`],
      ['Dishes served', String(s.served)],
      ['Guests who walked out', String(s.walkouts)],
      ['Coins in the tip jar', String(save.wallet)],
    ];
    rows.forEach(([k, v], i) => {
      const ry = py + 198 + i * 34;
      print(ctx, k, px + 70, ry, 18, INK, 'left');
      label(ctx, v, px + pw - 70, ry, 20, i === 3 ? PAL.sun : '#ffffff', 'right');
    });
    if (!passed) print(ctx, 'You keep your tips. Buy an upgrade and try again.', W / 2, py + 334, 16, '#8a3a1a', 'center');
    if (sceneT > 0.8) {
      const bp = reduceMotion ? 1 : easeOutElastic(clamp01((sceneT - 0.8) / 0.45));
      const b = bx(W / 2 - 120, py + ph - 80, 240, 58);
      ctx.translate(W / 2, b.y + 29);
      ctx.scale(bp, bp);
      ctx.translate(-W / 2, -(b.y + 29));
      const lab = passed ? (day >= DAYS.length ? 'FINISH TOUR' : 'NEXT STOP') : 'TRY AGAIN';
      ticketButton(ctx, b, lab, { color: passed ? PAL.lime : PAL.tangerine, hover: 0.5 + Math.sin(t * 5) * 0.5, seed: 6, size: 24 });
    }
    ctx.restore();
    const hopY = passed && !reduceMotion ? -Math.abs(Math.sin(t * 5)) * 18 : 0;
    ctx.save();
    ctx.translate(112, 470 + hopY);
    ctx.scale(1.45, 1.45);
    drawChef(ctx, 0, 0, t, { hop: 0, serving: 0, facing: 1, mood: passed ? 'happy' : 'oops', wave: passed && !reduceMotion ? t : undefined, lookX: 0.6, lookY: -0.3 });
    ctx.restore();
  }

  const SHOP_TOP = 112;
  const SHOP_ROW = 40;

  function upgradeIcon(id: string, x: number, y: number): void {
    switch (id) {
      case 'steamer': drawComp(ctx, 'bun', x, y + 2, 24); break;
      case 'grill': drawComp(ctx, 'patty', x, y, 24); break;
      case 'tap': drawItem(ctx, { kind: 'fizz', comps: [] }, x, y, 24); break;
      case 'fryer': drawItem(ctx, { kind: 'fries', comps: [] }, x, y, 24); break;
      case 'blender': drawItem(ctx, { kind: 'shake', comps: [] }, x, y, 24); break;
      case 'jar': coin(ctx, x, y, 11); break;
      case 'shoes': {
        const p = new Path2D();
        p.moveTo(x - 12, y + 7);
        p.lineTo(x - 12, y - 6);
        p.quadraticCurveTo(x - 4, y - 8, x, y - 2);
        p.quadraticCurveTo(x + 13, y - 1, x + 13, y + 7);
        p.closePath();
        inkd(ctx, p, PAL.sky, bx(x - 12, y - 8, 25, 15), 2.5, true);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 12, y + 4, 25, 3);
        break;
      }
      case 'music': {
        inkd(ctx, wobblyRect(x - 13, y - 7, 26, 17, 4, 0, 2), PAL.pink, bx(x - 13, y - 7, 26, 17), 2.5, true);
        inkd(ctx, ellipsePath(x - 4, y + 2, 5, 5), PAL.cream, bx(x - 9, y - 3, 10, 10), 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x + 6, y - 7);
        ctx.lineTo(x + 12, y - 14);
        ctx.stroke();
        break;
      }
      case 'heat': {
        const p = new Path2D();
        p.moveTo(x, y - 13);
        p.quadraticCurveTo(x + 13, y, x + 7, y + 10);
        p.quadraticCurveTo(x, y + 13, x - 7, y + 10);
        p.quadraticCurveTo(x - 12, y, x, y - 13);
        p.closePath();
        inkd(ctx, p, PAL.tangerine, bx(x - 10, y - 13, 20, 24), 2.5, true);
        break;
      }
      case 'tray': {
        inkd(ctx, ellipsePath(x, y + 4, 14, 5), '#dcecf6', bx(x - 14, y - 1, 28, 10), 2.5, true);
        drawComp(ctx, 'bun', x - 5, y - 2, 12);
        drawItem(ctx, { kind: 'fizz', comps: [] }, x + 6, y - 3, 12);
        break;
      }
    }
  }

  function renderShop(): void {
    if (!shopBg) {
      const [c, g] = layer();
      tiles(g, 0, H, PAL.cream, '#c9f2e4', 30);
      g.fillStyle = shadowOf(PAL.teal, 0.2);
      g.fillRect(0, 0, W, 12);
      awningBand(g, 10, 10, 40);
      g.fillStyle = PAL.wood;
      g.fillRect(0, H - 56, W, 56);
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, H - 56);
      g.lineTo(W, H - 56);
      g.stroke();
      shopBg = c;
    }
    ctx.drawImage(shopBg, 0, 0);
    letters(ctx, 'TRUCK UPGRADES', W / 2, 66, { size: 40, fill: PAL.sun, ink: INK, seed: 3, tracking: -4, depth: 9, appear: reduceMotion ? 1 : clamp01(sceneT / 0.4) });
    // tip jar
    const jx = 880, jy = 140;
    const jar = wobblyRect(jx - 34, jy - 30, 68, 74, 16, 1, 3);
    inkd(ctx, jar, '#e8f8ff', bx(jx - 34, jy - 30, 68, 74), 3.5, true, 0.08);
    for (let i = 0; i < Math.min(9, Math.ceil(save.wallet / 40)); i++) coin(ctx, jx - 18 + (i % 3) * 18, jy + 30 - Math.floor(i / 3) * 12, 9);
    inkd(ctx, wobblyRect(jx - 26, jy - 40, 52, 12, 4, 0, 1), PAL.wood, bx(jx - 26, jy - 40, 52, 12), 3);
    label(ctx, String(save.wallet), jx, jy + 66, 24, PAL.sun);
    label(ctx, 'coins', jx, jy + 92, 16, '#ffffff');
    // Juno
    ctx.save();
    ctx.translate(76, 300);
    ctx.scale(1.35, 1.35);
    drawChef(ctx, 0, 0, t, { hop: 0, serving: 0, facing: 1, lookX: 0.9, lookY: Math.max(-1, Math.min(1, (SHOP_TOP + shopIndex * SHOP_ROW - 280) / 200)), mood: toast && /installed/.test(toast.text) ? 'happy' : 'idle' });
    ctx.restore();
    const rows = shopRows(day);
    rows.forEach((row, i) => {
      const y = SHOP_TOP + i * SHOP_ROW;
      const sel = i === shopIndex;
      const x0 = 150;
      const w = W - 300;
      const off = reduceMotion ? 0 : (1 - easeOutBack(clamp01((sceneT - i * 0.04) / 0.3), 1.6)) * 760;
      ctx.save();
      ctx.translate(off, 0);
      if (row.kind === 'start') {
        ticketButton(ctx, bx(x0 + 120, y + 1, w - 240, 40), `START DAY ${day}`, { color: PAL.lime, hover: sel ? 1 : 0, seed: 8, size: 20 });
        if (sel) pointer(ctx, x0 + 96 + (reduceMotion ? 0 : Math.sin(t * 8) * 4), y + 19, 22);
        ctx.restore();
        return;
      }
      const p = ticketPath(x0, y + 3, w, SHOP_ROW - 6, 7);
      inkd(ctx, p, sel ? PAL.sun : '#fffdf4', bx(x0, y + 3, w, SHOP_ROW - 6), 3, false, 0.025);
      if (sel) pointer(ctx, x0 - 20 + (reduceMotion ? 0 : Math.sin(t * 8) * 4), y + 20, 22);
      const def = row.def;
      const lv = save.upgrades[def.id] ?? 0;
      const maxed = lv >= def.costs.length;
      upgradeIcon(def.id, x0 + 30, y + 20);
      print(ctx, def.name, x0 + 54, y + 20, 17, INK, 'left', 172);
      print(ctx, def.desc, x0 + 232, y + 20, 15, '#7a4a2a', 'left', 236);
      for (let k = 0; k < def.costs.length; k++) {
        const px = x0 + w - 136 + k * 16;
        inkd(ctx, ellipsePath(px, y + 20, 6, 6), k < lv ? PAL.lime : '#e8dcc0', bx(px - 6, y + 14, 12, 12), 2, false, 0);
      }
      if (maxed) label(ctx, 'MAX', x0 + w - 20, y + 20, 17, PAL.lime, 'right');
      else {
        const cost = def.costs[lv];
        coin(ctx, x0 + w - 78, y + 20, 9);
        label(ctx, String(cost), x0 + w - 20, y + 20, 17, save.wallet >= cost ? PAL.lime : PAL.tomato, 'right');
      }
      ctx.restore();
    });
    const ky = H - 28;
    if (toast) {
      drawToast(W / 2, ky);
      return;
    }
    keycap(ctx, 320, ky, 'up');
    keycap(ctx, 362, ky, 'down');
    label(ctx, 'choose', 390, ky - 2, 16, '#ffffff', 'left');
    keycap(ctx, 540, ky, 'SPACE', 70);
    label(ctx, 'buy', 582, ky - 2, 16, '#ffffff', 'left');
  }

  function renderWon(): void {
    drawTitleScene(true);
    const pop = reduceMotion ? 1 : easeOutBack(clamp01(sceneT / 0.35), 2);
    ctx.save();
    ctx.translate(W / 2, 110);
    ctx.scale(pop, pop);
    ctx.translate(-W / 2, -110);
    card(ctx, bx(W / 2 - 320, 20, 640, 200), { tilt: -0.01, seed: 12 });
    letters(ctx, 'TOUR COMPLETE!', W / 2, 78, { size: 46, fill: PAL.sun, ink: INK, seed: 31, tracking: -4, depth: 10 });
    const total = save.stars.reduce((a, b) => a + (b ?? 0), 0);
    star(ctx, W / 2 - 150, 140, 18, true);
    label(ctx, `${total} of ${DAYS.length * 3}`, W / 2 - 124, 141, 20, '#ffffff', 'left');
    coin(ctx, W / 2 + 40, 140, 14);
    label(ctx, `${save.career} coins`, W / 2 + 62, 141, 20, PAL.sun, 'left');
    print(ctx, 'Twelve towns fed. Juno is the talk of the coast.', W / 2, 182, 17, INK, 'center');
    ctx.restore();
    if (sceneT > 1) ticketButton(ctx, bx(PLAY_X - 88, 300, 176, 58), 'TITLE', { color: PAL.sky, hover: 0.5 + Math.sin(t * 5) * 0.5, seed: 3, size: 24 });
  }

  function renderPaused(): void {
    renderPlay();
    dim(0.45);
    const pw = 520, ph = 330;
    const px = W / 2 - pw / 2, py = H / 2 - ph / 2;
    card(ctx, bx(px, py, pw, ph), { tilt: 0.01, seed: 15 });
    if (toast) drawToast(W / 2, py + ph + 24);
    letters(ctx, 'PAUSED', W / 2, py + 58, { size: 50, fill: PAL.sky, ink: INK, seed: 2, tracking: -4, depth: 10 });
    const rows: [string[], string][] = [[['left', 'right'], 'walk'], [['SPACE'], 'use the station'], [['up'], 'serve the guest above'], [['M'], 'sound on or off'], [['Q'], 'quit to the title']];
    rows.forEach(([ks, txt], i) => {
      const ry = py + 120 + i * 42;
      let kx = px + 120;
      ks.slice().reverse().forEach((k) => {
        const w = k === 'SPACE' ? 70 : 38;
        keycap(ctx, kx - w / 2, ry, k, w);
        kx -= w + 6;
      });
      print(ctx, txt, px + 140, ry - 2, 18, INK, 'left');
    });
    speakerButton(ctx, px + pw - 60, py + 60, 22, sfx.isMuted);
  }

  function renderIris(): void {
    if (iris >= 1) return;
    const r = easeOutBack(iris, 1.2) * Math.hypot(W, H) * 0.6;
    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(W / 2, H / 2, Math.max(0, r), 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();
  }

  function render(): void {
    switch (scene) {
      case 'title':
        renderTitle();
        break;
      case 'intro':
        renderIntro();
        break;
      case 'playing':
        renderPlay();
        break;
      case 'paused':
        renderPaused();
        break;
      case 'results':
        renderResults(true);
        break;
      case 'lost':
        renderResults(false);
        break;
      case 'shop':
        renderShop();
        break;
      case 'won':
        renderWon();
        break;
    }
    renderParticles();
    renderIris();
  }

  const loop: Loop = createLoop({ update, render });
  loop.start();

  const clearHooks = exposeTestHooks(SLUG, () => {
    const s = shift;
    return {
      state: scene,
      score: save.career + (s && (scene === 'playing' || scene === 'paused' || scene === 'intro') ? s.earned : 0),
      level: day,
      wallet: save.wallet,
      earned: s?.earned ?? 0,
      goal: s?.cfg.goal ?? 0,
      time: s ? Math.round(s.time * 10) / 10 : 0,
      col: s?.col ?? 0,
      hands: s?.hands.map(itemKey) ?? [],
      capacity: s?.capacity ?? 1,
      customers: s
        ? s.customers.flatMap((c) => (c && c.phase === 'wait' ? [{ spot: c.spot, want: c.want.map(itemKey), patience: Math.round(c.patience * 10) / 10 }] : []))
        : [],
      stations: s ? s.stations.map((st) => ({ id: st.def.id, locked: st.locked, slots: st.slots.map((x) => x?.state ?? 'empty') })) : [],
      menuIndex,
      shopIndex,
      stars: lastStars,
      ticks: loop.ticks,
    };
  });

  cleanup = () => {
    loop.stop();
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.removeEventListener('pointerdown', onPointer);
    canvas.removeEventListener('pointermove', onMove);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}

