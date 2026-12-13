import { Keyboard, SINGLE_PLAYER } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import {
  DAYS, DISHES, UPGRADES, dishFor, newOnDay, starsFor,
  type DishId, type Item, type UpgradeDef, type Upgrades,
} from './data';
import { Shift, type ShiftEvent } from './logic';
import { C, COL_W, H, INK, W, cel, curve, ell, lcd, lcdWidth, lin, line, makeCanvas, poly, rad, rng, rr, script, steelPlate, txt, SpriteCache, type Ctx } from './ink';
import { drawComp, drawItem, steam } from './food';
import { CAST, drawGuest, drawJuno, drawStandingGuest, speciesOf } from './people';
import { drawTruckBody, gull, paintScenery, stringLights } from './places';
import { COUNTER_Y, FOOT_Y, WALL_Y, chalkText, chalkboard, drawStationCached, padlock, paintCounter, paintWall } from './kitchen';
import { bell, coin, corkboard, pauseButton, paperPath, pin, ribbon, rings, speech, stamp, star, ticket } from './ui';

const SLUG = 'bun-voyage';
const TITLE = 'Bun Voyage';
const STUDIO = 'Bamboo Lid Games';

type Scene = 'title' | 'stops' | 'recipes' | 'intro' | 'playing' | 'paused' | 'results' | 'lost' | 'shop' | 'won';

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
  kind: 'coin' | 'puff' | 'spark' | 'confetti' | 'smoke' | 'sparkle';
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

const TOP_H = 40;
const OUTSIDE_Y = TOP_H;
const OUTSIDE_H = 208;
const LEDGE_Y = OUTSIDE_Y + OUTSIDE_H;
const GUEST_Y = LEDGE_Y + 6;
const CHEF_Y = 344;
const RAIL_Y = OUTSIDE_Y + 18;

const itemKey = (i: Item) => (i.kind === 'bao' ? `bao:${[...i.comps].sort().join('+')}` : i.kind);
const spotX = (spot: number) => (spot * 2 + 1) * COL_W;
const colX = (col: number) => col * COL_W + COL_W / 2;

// title layout
const RAIL = { x0: 690, x1: 954, y: 74 };
const TICKET_W = 56;
const TICKET_H = 136;
const ticketX = (i: number) => RAIL.x0 + 10 + i * (TICKET_W + 9);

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
  let stopIndex = 0;
  let recipePage = 0;
  let shopBack: Scene = 'intro';
  let shift: Shift | null = null;
  let day = save.day;
  let replaying = false;
  let lastStars = 0;
  let lastEarned = 0;
  let holdDir = 0;
  let holdT = 0;
  let visCol = 2;
  let hop = 0;
  let facing = 1;
  let serving = 0;
  let shake = 0;
  let bellRing = 0;
  let hatT = 0;
  let mouse = { x: -1, y: -1 };
  let toast: { text: string; t: number } | null = null;
  let scenery: HTMLCanvasElement | null = null;
  let wall: HTMLCanvasElement | null = null;
  let counter: HTMLCanvasElement | null = null;
  let titleLayer: HTMLCanvasElement | null = null;
  let titleKey = '';
  const postcards = new Map<number, HTMLCanvasElement>();
  const particles: Particle[] = [];
  const bubbles = new Map<number, { text: string; t: number }>();
  let tally = new Map<DishId, number>();

  // ------------------------------------------------------------ menus & flow

  const started = () => save.day > 1 || save.career > 0;

  interface MenuItem { label: string[]; sub?: string; icon: 'bao' | 'book' | 'coin' | 'arrow'; action: () => void }

  const titleMenu = (): MenuItem[] => [
    {
      label: ['Open', 'the', 'hatch'],
      sub: !started() ? 'Day 1' : save.tours > 0 && save.day === 1 ? 'Encore' : `Day ${save.day}`,
      icon: 'bao',
      action: () => {
        if (!started()) {
          save = structuredClone(DEFAULT_SAVE);
          store.save(save);
          goIntro(1);
        } else {
          stopIndex = Math.min(DAYS.length - 1, save.day - 1);
          confirmNew = false;
          setScene('stops');
        }
      },
    },
    { label: ['Recipes'], sub: 'book', icon: 'book', action: () => ((recipePage = 0), setScene('recipes')) },
    { label: ['Up-', 'grades'], sub: `$${save.wallet}`, icon: 'coin', action: () => openShop(save.day, 'title') },
    { label: ['More', 'games'], sub: 'portal', icon: 'arrow', action: () => window.location.assign('../') },
  ];

  function setScene(next: Scene): void {
    scene = next;
    sceneT = 0;
    keys.reset();
  }

  function highestStop(): number {
    if (save.tours > 0) return DAYS.length;
    let hi = save.day;
    save.stars.forEach((s, i) => {
      if ((s ?? 0) > 0) hi = Math.max(hi, i + 2);
    });
    return Math.min(DAYS.length, hi);
  }

  function playStop(d: number): void {
    if (d === save.day) openShopOrIntro(d);
    else goIntro(d);
  }

  function openShop(d: number, back: Scene): void {
    day = d;
    shopIndex = 0;
    shopBack = back;
    particles.length = 0;
    setScene('shop');
  }

  function openShopOrIntro(d: number): void {
    day = d;
    if (save.wallet > 0 && shopRows(d).some((r) => r.kind === 'upgrade')) openShop(d, 'intro');
    else goIntro(d);
  }

  function goIntro(d: number): void {
    day = d;
    replaying = d !== save.day;
    shift = new Shift(d, save.upgrades, Math.floor(Math.random() * 1e9));
    visCol = shift.col;
    scenery = paintScenery(DAYS[d - 1].scenery, W, OUTSIDE_H);
    wall = paintWall(d, save.upgrades);
    counter = paintCounter(shift.stations);
    particles.length = 0;
    bubbles.clear();
    tally = new Map();
    setScene('intro');
  }

  function startDay(): void {
    setScene('playing');
    ding(1);
    sfx.sequence([523, 659, 784, 1047], 0.09, { type: 'triangle', volume: 0.16 });
  }

  function finishDay(): void {
    if (!shift) return;
    lastEarned = shift.earned;
    lastStars = starsFor(shift.earned, shift.cfg.goal);
    save.wallet += shift.earned;
    save.career += shift.earned;
    save.stars[day - 1] = Math.max(save.stars[day - 1] ?? 0, lastStars);
    if (lastStars > 0 && !replaying) {
      if (day >= DAYS.length) {
        save.tours += 1;
        save.day = 1;
      } else save.day = day + 1;
    }
    store.save(save);
    if (lastStars > 0) {
      setScene('results');
      sfx.sequence([523, 659, 784, 659, 1047], 0.11, { type: 'triangle', volume: 0.2 });
    } else {
      setScene('lost');
      sfx.sequence([392, 330, 262], 0.16, { type: 'sawtooth', volume: 0.1 });
    }
  }

  function afterResults(): void {
    if (replaying) {
      stopIndex = day - 1;
      setScene('stops');
    } else if (scene === 'results' && day >= DAYS.length) setScene('won');
    else openShopOrIntro(save.day);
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
      sfx.tone({ freq: 150, duration: 0.15, type: 'square', volume: 0.1 });
      return say(`Need $${cost - save.wallet} more`);
    }
    save.wallet -= cost;
    save.upgrades = { ...save.upgrades, [def.id]: lv + 1 };
    store.save(save);
    register();
    const r = shopRect(shopIndex);
    for (let i = 0; i < 18; i++) confetti(r.x + r.w - 40, r.y + 20);
    say(`${def.name} installed!`);
  }

  function shopStart(): void {
    goIntro(day);
  }

  function say(msg: string): void {
    toast = { text: msg, t: 2 };
  }

  // ------------------------------------------------------------ sound

  /** The brass counter bell: a struck partial stack with a long ring. */
  function ding(v = 1): void {
    bellRing = 0.5;
    sfx.tone({ freq: 1568, duration: 0.9, type: 'sine', volume: 0.16 * v, attack: 0.002 });
    sfx.tone({ freq: 1568 * 2.76, duration: 0.35, type: 'sine', volume: 0.04 * v, attack: 0.002 });
    sfx.tone({ freq: 1568 * 0.5, duration: 0.5, type: 'triangle', volume: 0.05 * v, attack: 0.002 });
  }

  function register(): void {
    sfx.noise({ duration: 0.08, filterFreq: 4000, volume: 0.12 });
    sfx.tone({ freq: 2093, duration: 0.5, type: 'sine', volume: 0.12, delay: 0.08 });
    sfx.tone({ freq: 2637, duration: 0.6, type: 'sine', volume: 0.1, delay: 0.14 });
  }

  function paperTick(): void {
    sfx.noise({ duration: 0.04, filterFreq: 6000, volume: 0.06 });
  }

  // ------------------------------------------------------------ particles

  function confetti(x: number, y: number): void {
    particles.push({
      kind: 'confetti', x, y, vx: (Math.random() - 0.5) * 480, vy: -Math.random() * 360 - 80,
      life: 2.2, max: 2.2, size: 5 + Math.random() * 5,
      color: [C.tomato, C.gold, C.teal, C.cream, '#7a5bb5'][Math.floor(Math.random() * 5)],
    });
  }

  function emit(kind: Particle['kind'], x: number, y: number, n: number, opts: Partial<Particle> = {}): void {
    for (let i = 0; i < n; i++) {
      particles.push({
        kind, x, y,
        vx: (Math.random() - 0.5) * 60,
        vy: -30 - Math.random() * 40,
        life: 1, max: 1, size: 8 + Math.random() * 6, color: '#fff',
        ...opts,
      });
    }
    if (particles.length > 260) particles.splice(0, particles.length - 260);
  }

  function handleEvent(e: ShiftEvent): void {
    const sx = e.col !== undefined ? colX(e.col) : 0;
    switch (e.type) {
      case 'move':
        sfx.tone({ freq: 220, duration: 0.03, type: 'triangle', volume: 0.05 });
        break;
      case 'start':
        if (e.col === 1 || e.col === 6) sfx.noise({ duration: 0.5, filterFreq: 5000, filterTo: 2500, volume: 0.06 });
        else sfx.tone({ freq: 330, slideTo: 520, duration: 0.08, type: 'triangle', volume: 0.12 });
        emit('puff', sx, COUNTER_Y - 30, 3, { color: 'rgba(255,255,255,0.8)' });
        break;
      case 'ready':
        sfx.tone({ freq: 2093, duration: 0.18, type: 'sine', volume: 0.08 });
        sfx.tone({ freq: 2637, duration: 0.25, type: 'sine', volume: 0.06, delay: 0.08 });
        emit('sparkle', sx, COUNTER_Y - 40, 5, { color: '#fff4c8', vy: -60 });
        break;
      case 'burnt':
        sfx.noise({ duration: 0.4, filterFreq: 1200, filterTo: 300, volume: 0.12 });
        emit('smoke', sx, COUNTER_Y - 40, 8, { color: 'rgba(60,50,45,0.7)' });
        say('Something burnt! Press SPACE there to scrape it off.');
        break;
      case 'take':
        sfx.tone({ freq: 520, slideTo: 780, duration: 0.07, type: 'square', volume: 0.08 });
        break;
      case 'add':
        sfx.tone({ freq: 700, slideTo: 900, duration: 0.06, type: 'square', volume: 0.08 });
        emit('sparkle', sx, COUNTER_Y - 30, 3, { color: '#e8ffd0' });
        break;
      case 'scrape':
        sfx.noise({ duration: 0.15, filterFreq: 3000, volume: 0.1 });
        break;
      case 'bin':
        sfx.noise({ duration: 0.18, filterFreq: 500, volume: 0.15 });
        emit('puff', sx, COUNTER_Y - 20, 4, { color: 'rgba(160,160,160,0.6)' });
        break;
      case 'serve':
      case 'complete': {
        const x = spotX(e.spot!);
        serving = 0.3;
        if (e.type === 'complete') {
          ding(0.9);
          register();
          const c = shift?.customers[e.spot!];
          if (c) bubbles.set(e.spot!, { text: ['Delicious!', 'Thanks, chef!', 'Perfect.', 'Mmm!'][c.id % 4], t: 1.6 });
          emit('sparkle', x, 150, 6, { color: '#fff4c8', vy: -70 });
        } else sfx.sequence([784, 1047], 0.06, { type: 'square', volume: 0.1 });
        particles.push({ kind: 'coin', x: x + 40, y: 170, vx: 10, vy: -70, life: 1.4, max: 1.4, size: 16, color: C.gold, text: `+$${e.amount}` });
        break;
      }
      case 'walkout':
        sfx.tone({ freq: 300, slideTo: 120, duration: 0.35, type: 'sawtooth', volume: 0.1 });
        bubbles.set(e.spot!, { text: 'Forget it!', t: 1.2 });
        emit('smoke', spotX(e.spot!), 150, 6, { color: 'rgba(90,60,60,0.5)' });
        shake = 0.25;
        break;
      case 'wrong':
        sfx.tone({ freq: 140, duration: 0.14, type: 'square', volume: 0.1 });
        say("That's not what they ordered!");
        break;
      case 'busy':
        sfx.tone({ freq: 160, duration: 0.07, type: 'square', volume: 0.06 });
        break;
      case 'arrive': {
        sfx.tone({ freq: 1318, duration: 0.12, type: 'sine', volume: 0.06 });
        sfx.tone({ freq: 1046, duration: 0.2, type: 'sine', volume: 0.06, delay: 0.1 });
        const c = shift?.customers[e.spot!];
        if (c && (c.id % 3 !== 1)) {
          const sp = speciesOf(c);
          bubbles.set(e.spot!, { text: sp.lines[c.id % sp.lines.length], t: 2.4 });
        }
        break;
      }
      case 'closing':
        ding(0.8);
        sfx.sequence([880, 660, 880, 660], 0.12, { type: 'triangle', volume: 0.1 });
        say('Closing time! Serve the guests still waiting.');
        break;
    }
  }

  // ------------------------------------------------------------ update

  function update(dt: number): void {
    t += dt;
    sceneT += dt;
    hatT += dt;
    if (hatT > 7) hatT = 0;
    bellRing = Math.max(0, bellRing - dt);
    if (keys.wasPressed('KeyM')) toggleSound();
    if (toast) {
      toast.t -= dt;
      if (toast.t <= 0) toast = null;
    }
    shake = Math.max(0, shake - dt);
    serving = Math.max(0, serving - dt);
    for (const [k, b] of bubbles) {
      b.t -= dt;
      if (b.t <= 0) bubbles.delete(k);
    }

    switch (scene) {
      case 'title': {
        const menu = titleMenu();
        menuIndex = Math.min(menuIndex, menu.length - 1);
        const before = menuIndex;
        if (p1.wasPressed('up') || p1.wasPressed('left')) menuIndex = (menuIndex + menu.length - 1) % menu.length;
        if (p1.wasPressed('down') || p1.wasPressed('right')) menuIndex = (menuIndex + 1) % menu.length;
        if (menuIndex !== before) paperTick();
        if (p1.wasPressed('action') && sceneT > 0.15) {
          ding();
          menu[menuIndex].action();
        }
        break;
      }
      case 'stops': {
        const hi = highestStop();
        const before = stopIndex;
        if (p1.wasPressed('left')) stopIndex = Math.max(0, stopIndex - 1);
        if (p1.wasPressed('right')) stopIndex = Math.min(DAYS.length, stopIndex + 1);
        if (p1.wasPressed('up')) stopIndex = stopIndex === DAYS.length ? DAYS.length - 2 : Math.max(0, stopIndex - 4);
        if (p1.wasPressed('down')) stopIndex = stopIndex + 4 >= DAYS.length ? DAYS.length : stopIndex + 4;
        if (stopIndex !== before) {
          paperTick();
          confirmNew = false;
        }
        if ((keys.wasPressed('Escape') || keys.wasPressed('KeyQ')) && sceneT > 0.1) setScene('title');
        else if (p1.wasPressed('action') && sceneT > 0.15) chooseStop(stopIndex, hi);
        break;
      }
      case 'recipes':
        if (p1.wasPressed('left') || p1.wasPressed('right')) {
          recipePage = 1 - recipePage;
          paperTick();
        } else if ((p1.wasPressed('action') || keys.wasPressed('Escape')) && sceneT > 0.15) setScene('title');
        break;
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
        if (sceneT < 2.2 && Math.floor((sceneT - dt) * 9) !== Math.floor(sceneT * 9)) paperTick();
        if (p1.wasPressed('action') && sceneT > 0.8) afterResults();
        break;
      case 'shop': {
        const rows = shopRows(day);
        shopIndex = Math.min(shopIndex, rows.length - 1);
        const before = shopIndex;
        if (p1.wasPressed('up')) shopIndex = (shopIndex + rows.length - 1) % rows.length;
        if (p1.wasPressed('down')) shopIndex = (shopIndex + 1) % rows.length;
        if (p1.wasPressed('left') && shopIndex >= 5 && shopIndex < rows.length - 1) shopIndex -= 5;
        if (p1.wasPressed('right') && shopIndex + 5 < rows.length - 1) shopIndex += 5;
        if (shopIndex !== before) paperTick();
        if (keys.wasPressed('Escape') && shopBack === 'title') setScene('title');
        else if (p1.wasPressed('action') && sceneT > 0.2) {
          const row = rows[shopIndex];
          if (row.kind === 'start') shopStart();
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
        p.size += 18 * dt;
      } else if (p.kind === 'coin') {
        p.vy *= 0.97;
      }
    }
    keys.endFrame();
  }

  function chooseStop(i: number, hi: number): void {
    if (i === DAYS.length) {
      if (!confirmNew) {
        confirmNew = true;
        return;
      }
      confirmNew = false;
      save = structuredClone(DEFAULT_SAVE);
      store.save(save);
      ding();
      goIntro(1);
      return;
    }
    if (i + 1 > hi) {
      sfx.tone({ freq: 150, duration: 0.12, type: 'square', volume: 0.1 });
      return say(`Clear Day ${i} to unlock this stop`);
    }
    ding();
    playStop(i + 1);
  }

  function toggleSound(): void {
    const muted = sfx.toggleMuted();
    if (!muted) ding(0.7);
    say(muted ? 'Sound off' : 'Sound on');
  }

  function updatePlaying(dt: number): void {
    const s = shift!;
    if (keys.wasPressed('KeyP') || keys.wasPressed('Escape')) {
      setScene('paused');
      return;
    }
    const before = s.hands.map(itemKey);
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
    const served = s.events.some((e) => e.type === 'serve' || e.type === 'complete');
    const binned = s.events.some((e) => e.type === 'bin');
    if (served && !binned) {
      const after = s.hands.map(itemKey);
      const left = [...before];
      for (const k of after) {
        const j = left.indexOf(k);
        if (j >= 0) left.splice(j, 1);
      }
      for (const k of left) {
        const kind = k.split(':')[0] as Item['kind'];
        const comps = (k.startsWith('bao:') ? k.slice(4).split('+').filter(Boolean) : []) as Item['comps'];
        const dish = dishFor({ kind, comps });
        if (dish) tally.set(dish.id, (tally.get(dish.id) ?? 0) + 1);
      }
    }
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

  // ------------------------------------------------------------ pointer

  const BELL = { x: 846, y: 20 };
  const PAUSE = { x: 908, y: 26 };
  const TITLE_BELL = { x: 36, y: 34 };
  const inBox = (x: number, y: number, bx: number, by: number, bw: number, bh: number) => x >= bx && x <= bx + bw && y >= by && y <= by + bh;

  function titleHit(x: number, y: number): number {
    for (let i = 0; i < 4; i++) if (inBox(x, y, ticketX(i) - 2, RAIL.y - 4, TICKET_W + 4, TICKET_H + 16)) return i;
    return -1;
  }

  function stopRect(i: number): { x: number; y: number; w: number; h: number } {
    if (i === DAYS.length) return { x: 380, y: 536, w: 200, h: 40 };
    return { x: 86 + (i % 4) * 202, y: 92 + Math.floor(i / 4) * 146, w: 180, h: 128 };
  }

  function shopRect(i: number): { x: number; y: number; w: number; h: number } {
    const rows = shopRows(day);
    if (i === rows.length - 1) return { x: 700, y: 520, w: 210, h: 56 };
    return { x: i < 5 ? 92 : 502, y: 128 + (i % 5) * 76, w: 372, h: 68 };
  }

  function onPointer(ev: PointerEvent): void {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * W;
    const y = ((ev.clientY - rect.top) / rect.height) * H;
    canvas.focus();
    switch (scene) {
      case 'title': {
        if (Math.hypot(x - TITLE_BELL.x, y - TITLE_BELL.y) < 22) return toggleSound();
        const i = titleHit(x, y);
        if (i >= 0) {
          menuIndex = i;
          ding();
          titleMenu()[i].action();
        }
        break;
      }
      case 'stops': {
        if (inBox(x, y, 20, 540, 130, 44)) return setScene('title');
        const hi = highestStop();
        for (let i = 0; i <= DAYS.length; i++) {
          const r = stopRect(i);
          if (inBox(x, y, r.x, r.y, r.w, r.h)) {
            if (i !== stopIndex) confirmNew = false;
            stopIndex = i;
            chooseStop(i, hi);
            return;
          }
        }
        break;
      }
      case 'recipes':
        if (x > 760 && y > 520) setScene('title');
        else {
          recipePage = 1 - recipePage;
          paperTick();
        }
        break;
      case 'intro':
        if (sceneT > 0.3) startDay();
        break;
      case 'playing': {
        const s = shift!;
        if (y < TOP_H) {
          if (Math.hypot(x - BELL.x, y - BELL.y) < 18) return toggleSound();
          if (inBox(x, y, PAUSE.x - 34, 4, 68, 32)) return setScene('paused');
        }
        if (y >= COUNTER_Y - 60) s.goTo(Math.floor(x / COL_W), 'use');
        else if (y < LEDGE_Y + 28) {
          const spot = Math.min(4, Math.floor(x / (COL_W * 2)));
          const col = Shift.spotOf(s.col) === spot ? s.col : spot * 2 + (s.col > spot * 2 ? 1 : 0);
          s.goTo(col, 'serve');
        }
        break;
      }
      case 'paused':
        if (inBox(x, y, W / 2 + 10, 380, 150, 60)) {
          menuIndex = 0;
          setScene('title');
        } else setScene('playing');
        break;
      case 'results':
      case 'lost':
        if (sceneT > 0.8) afterResults();
        break;
      case 'shop': {
        const rows = shopRows(day);
        if (shopBack === 'title' && inBox(x, y, 40, 530, 150, 50)) return setScene('title');
        for (let i = 0; i < rows.length; i++) {
          const r = shopRect(i);
          if (inBox(x, y, r.x, r.y, r.w, r.h)) {
            if (i === shopIndex) {
              const row = rows[i];
              if (row.kind === 'start') shopStart();
              else buy(row.def);
            } else {
              shopIndex = i;
              paperTick();
            }
            return;
          }
        }
        break;
      }
      case 'won':
        if (sceneT > 1) setScene('title');
        break;
    }
  }

  function onMove(ev: PointerEvent): void {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: ((ev.clientX - rect.left) / rect.width) * W, y: ((ev.clientY - rect.top) / rect.height) * H };
    if (scene === 'title') {
      const i = titleHit(mouse.x, mouse.y);
      if (i >= 0 && i !== menuIndex) {
        menuIndex = i;
        paperTick();
      }
    }
    canvas.style.cursor = scene === 'title' && (titleHit(mouse.x, mouse.y) >= 0 || Math.hypot(mouse.x - TITLE_BELL.x, mouse.y - TITLE_BELL.y) < 22) ? 'pointer' : 'default';
  }
  canvas.addEventListener('pointerdown', onPointer);
  canvas.addEventListener('pointermove', onMove);

  // ------------------------------------------------------------ title

  const SIGN = { x: 214, y: 36, w: 388, h: 160 };

  /** Scalloped sign board with two bulbs; lettering drawn on top each frame-free (cached). */
  function signBoard(g: Ctx): void {
    const { x, y, w, h } = SIGN;
    // posts down to the roof
    for (const px of [x + 70, x + w - 80]) {
      cel(g, rr(px - 5, y + h - 10, 10, 214 - (y + h) + 14, 2), C.steel, { shade: C.steelSh, dx: -3, dy: 0 });
    }
    // scalloped outline: bumps around a rounded board
    const bumps = curve(Array.from({ length: 44 }, (_, i) => {
      const a = (i / 44) * Math.PI * 2;
      const rx = w / 2 + 12 + (i % 2 ? 0 : 7);
      const ry = h / 2 + 12 + (i % 2 ? 0 : 7);
      const sx = Math.cos(a), sy = Math.sin(a);
      const k = Math.pow(Math.abs(sx) ** 4 + Math.abs(sy) ** 4, -0.25);
      return [x + w / 2 + sx * rx * k, y + h / 2 + sy * ry * k] as [number, number];
    }), true);
    cel(g, bumps, C.cream, { shade: C.creamSh, dx: -4, dy: -4 });
    const board = rr(x, y, w, h, 26);
    cel(g, board, lin(g, x, y, x, y + h, ['#6a3a24', '#4a2616']), { shade: '#3a1c10', dx: -5, dy: -5 });
    // painted inner pinstripe
    g.strokeStyle = 'rgba(242,182,50,0.7)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(x + 9, y + 9, w - 18, h - 18, 18);
    g.stroke();
    // wood grain
    const r = rng(9);
    g.save();
    g.clip(board);
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = `rgba(30,10,4,${0.08 + r() * 0.1})`;
      g.lineWidth = 1;
      const gy = y + 14 + i * 9 + r() * 4;
      g.beginPath();
      g.moveTo(x, gy);
      g.bezierCurveTo(x + w * 0.3, gy + r() * 6 - 3, x + w * 0.6, gy + r() * 6 - 3, x + w, gy);
      g.stroke();
    }
    g.restore();
    // bulbs on stalks
    for (const bx of [x + 22, x + w - 20]) {
      line(g, poly([[bx, y + 4], [bx + (bx < x + 100 ? -6 : 6), y - 12]], false), 3);
      const by = y - 18;
      g.fillStyle = rad(g, bx, by, 2, 34, [[0, 'rgba(255,230,150,0.85)'], [1, 'rgba(255,230,150,0)']]);
      g.fillRect(bx - 34, by - 34, 68, 68);
      cel(g, ell(bx + (bx < x + 100 ? -6 : 6), by, 8, 10), '#fff4b8', { lw: 1.5 });
      cel(g, rr(bx + (bx < x + 100 ? -6 : 6) - 5, by + 8, 10, 6, 1), C.steel, { lw: 1.3 });
    }
    // "Bun", big and kicked upward
    g.save();
    g.translate(x + 56, y + 108);
    g.rotate(-0.13);
    script(g, 'Bun', 0, 0, 52, { fill: lin(g, 0, -100, 0, 0, ['#fffaf0', C.cream, '#ffe2b4']), shadow: C.tomato, sx: 5, sy: 6, lw: 2.2, weight: 1.15 });
    g.restore();
    // "Voyage" on a teal ribbon
    const rx = x + 128, ry = y + 104, rw = 240, rh = 44;
    ribbon(g, rx, ry, rw, rh, C.teal, C.tealSh);
    script(g, 'Voyage', rx + rw / 2 + 4, ry + 30, 21, { align: 'center', fill: C.cream, shadow: C.tomato, sx: 2.5, sy: 3, lw: 1.6, weight: 1.15 });
    txt(g, 'FRESH BAO · EST. 2010', x + w - 98, y + 46, 10, 'rgba(242,182,50,0.9)', { weight: 'bold' });
  }

  function chalkA(g: Ctx, x: number, y: number): void {
    // A-frame chalkboard propped against the front wheel
    g.save();
    g.translate(x, y);
    g.rotate(0.09);
    line(g, poly([[6, 120], [16, 0]], false), 5, C.woodSh);
    line(g, poly([[104, 120], [94, 0]], false), 5, C.woodSh);
    chalkboard(g, 12, 6, 86, 98, 4);
    chalkText(g, "TODAY'S", 55, 24, 10, 'center');
    chalkText(g, 'Harbor Bao', 55, 44, 11, 'center');
    chalkText(g, '$9', 55, 58, 11, 'center', '#ffe08a');
    chalkText(g, 'Lemon Fizz', 55, 76, 11, 'center');
    chalkText(g, '$4', 55, 90, 11, 'center', '#ffe08a');
    g.strokeStyle = 'rgba(240,240,230,0.6)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(30, 28);
    g.lineTo(80, 28);
    g.stroke();
    g.restore();
  }

  function harbourSteps(g: Ctx): void {
    // sky and sea
    g.fillStyle = lin(g, 0, 0, 0, 380, [C.sky[0], C.sky[1]]);
    g.fillRect(0, 0, W, 380);
    g.fillStyle = rad(g, 880, 70, 10, 120, [[0, 'rgba(255,250,220,0.8)'], [1, 'rgba(255,250,220,0)']]);
    g.fillRect(760, -50, 240, 240);
    cel(g, ell(880, 70, 30, 30), '#fff6c8', { lw: 0 });
    for (const [cx, cy, cw, sd] of [[620, 120, 200, 3], [40, 80, 150, 5], [760, 200, 120, 7]] as const) {
      const pts: [number, number][] = [[cx, cy]];
      const rr2 = rng(sd);
      for (let i = 0; i <= 5; i++) pts.push([cx + (i / 5) * cw, cy - Math.sin((i / 5) * Math.PI) * (14 + rr2() * 14) - 4]);
      pts.push([cx + cw, cy]);
      cel(g, curve(pts, true), '#ffffff', { shade: '#dcecf2', dx: 0, dy: -6, lw: 1.5 });
    }
    // far headland with a lighthouse
    cel(g, curve([[560, 330], [640, 296], [760, 290], [860, 306], [960, 300], [960, 334], [560, 334]], true), '#8fb4a0', { shade: '#749986', dx: 0, dy: 4, lw: 1.5 });
    cel(g, poly([[812, 296], [826, 296], [823, 262], [815, 262]]), '#fffaf0', { lw: 1.3 });
    g.fillStyle = C.tomato;
    g.fillRect(814, 276, 11, 6);
    g.fillStyle = lin(g, 0, 330, 0, 470, ['#56b2d2', '#2f86aa']);
    g.fillRect(0, 330, W, 140);
    line(g, poly([[0, 330], [W, 330]], false), 1.5);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1.5;
    const r = rng(12);
    for (let i = 0; i < 30; i++) {
      const wx = r() * W, wy = 338 + r() * 120;
      g.beginPath();
      g.moveTo(wx, wy);
      g.quadraticCurveTo(wx + 7, wy - 3, wx + 14, wy);
      g.quadraticCurveTo(wx + 21, wy + 3, wx + 28, wy);
      g.stroke();
    }
    // moored boat
    const bp = poly([[700, 380], [800, 380], [784, 398], [712, 398]]);
    cel(g, bp, '#f2b632', { shade: C.goldSh, dx: 0, dy: -4 });
    line(g, poly([[748, 380], [748, 320]], false), 1.6);
    cel(g, poly([[750, 324], [786, 376], [750, 376]]), '#fffaf0', { shade: '#e6dcc8', dx: -3, dy: 0 });
    // the stone harbour steps going down to the water on the right
    for (let k = 0; k < 5; k++) {
      const sy = 420 + k * 12;
      cel(g, rr(560 + k * 30, sy, W - 560 - k * 30 + 10, 14, 1), k % 2 ? '#c8bca8' : '#bcb09a', { shade: '#968a76', dx: 0, dy: -4, lw: 1.5 });
    }
    // quay cobbles
    g.fillStyle = lin(g, 0, 470, 0, H, ['#c8b89c', '#a8987c']);
    g.fillRect(0, 470, W, H - 470);
    line(g, poly([[0, 470], [W, 470]], false), 1.75);
    for (let row = 0; row < 9; row++) {
      const cy = 478 + row * 14;
      for (let cx = (row % 2) * 14; cx < W; cx += 28) {
        g.fillStyle = `rgba(90,70,50,${0.12 + r() * 0.12})`;
        g.beginPath();
        g.ellipse(cx + r() * 4, cy, 11, 5, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    // mooring bollard and a crate stamped with the studio's lid
    cel(g, rr(540, 440, 20, 36, [9, 9, 2, 2]), '#3a4a52', { shade: '#26323a', dx: -3, dy: 0 });
    // menu post that holds the ticket rail
    cel(g, rr(946, RAIL.y - 30, 12, 520, 2), C.wood, { shade: C.woodSh, dx: -3, dy: 0 });
    cel(g, rr(RAIL.x0 - 4, RAIL.y - 22, 268, 10, 2), C.wood, { shade: C.woodSh, dx: 0, dy: -3 });
    line(g, poly([[930, RAIL.y - 12], [946, RAIL.y + 10]], false), 4, C.woodSh);
    g.drawImage(steelPlate(RAIL.x1 - RAIL.x0, 8, 5), RAIL.x0, RAIL.y - 4);
    line(g, rr(RAIL.x0, RAIL.y - 4, RAIL.x1 - RAIL.x0, 8, 2), 1.5);
    for (const hx of [RAIL.x0 + 14, RAIL.x1 - 30]) line(g, poly([[hx, RAIL.y - 12], [hx, RAIL.y - 4]], false), 2);
  }

  function paintTitleLayer(): HTMLCanvasElement {
    const [c, g] = makeCanvas(W, H);
    harbourSteps(g);
    g.save();
    g.translate(60, 0);
    drawTruckBody(g, { t: 0, stickers: Math.max(0, highestStop() - 1 + (save.tours > 0 ? 1 : 0)), hatchOpen: true });
    // studio sticker on the cab door: a steamer lid
    g.save();
    g.translate(602, 440);
    g.rotate(-0.12);
    cel(g, ell(0, 0, 20, 13), '#d8b07a', { shade: '#b08650', dx: 0, dy: -3 });
    for (let k = -2; k <= 2; k++) line(g, poly([[k * 6, -11], [k * 6, 11]], false), 0.8, '#9a7444');
    txt(g, 'BAMBOO', 0, -1, 6.5, C.text);
    txt(g, 'LID', 0, 7, 6.5, C.text);
    g.restore();
    // awning over the hatch
    const ax = 136, ay = 222, aw = 328;
    const awning = poly([[ax + 10, ay], [ax + aw - 10, ay], [ax + aw + 8, ay + 26], [ax - 8, ay + 26]]);
    cel(g, awning, C.cream, { shade: C.creamSh, dx: 0, dy: -4 });
    g.save();
    g.clip(awning);
    for (let i = 0; i < 12; i += 2) {
      g.fillStyle = C.tomato;
      g.beginPath();
      g.moveTo(ax + 10 + i * ((aw - 20) / 12), ay);
      g.lineTo(ax + 10 + (i + 1) * ((aw - 20) / 12), ay);
      g.lineTo(ax - 8 + (i + 1) * ((aw + 16) / 12), ay + 26);
      g.lineTo(ax - 8 + i * ((aw + 16) / 12), ay + 26);
      g.fill();
    }
    g.restore();
    line(g, awning, 1.75);
    for (let i = 0; i < 12; i++) {
      const sx = ax - 8 + i * ((aw + 16) / 12);
      const sw = (aw + 16) / 12;
      const sc = new Path2D();
      sc.moveTo(sx, ay + 26);
      sc.arc(sx + sw / 2, ay + 26, sw / 2, 0, Math.PI);
      sc.closePath();
      cel(g, sc, i % 2 ? C.cream : C.tomato, { lw: 1.5 });
    }
    signBoard(g);
    g.restore();
    chalkA(g, 470, 440);
    return c;
  }

  const titleTickets = new SpriteCache(16);

  function titleTicket(i: number, item: MenuItem, sel: boolean): void {
    const pull = sel ? 14 + Math.sin(t * 5) * 1.5 : 0;
    const sway = Math.sin(t * 1.4 + i * 1.7) * 0.02 + (sel ? 0.03 : 0);
    const x = ticketX(i);
    const img = titleTickets.get(`${i}|${sel}|${item.label.join(' ')}|${item.sub}`, TICKET_W + 10, TICKET_H + 30, (g) => {
      g.translate(-x, -RAIL.y + 20);
      paintTitleTicket(g, x, RAIL.y, item, sel, i);
    });
    ctx.save();
    ctx.translate(x + TICKET_W / 2, RAIL.y);
    ctx.rotate(sway);
    ctx.drawImage(img, -TICKET_W / 2, pull - 20);
    ctx.restore();
  }

  function paintTitleTicket(ctx: Ctx, x: number, y: number, item: MenuItem, sel: boolean, i: number): void {
    ticket(ctx, x, y, TICKET_W, TICKET_H, { header: `#0${i + 1}`, seed: i + 2, selected: sel });
    let ly = y + 34;
    for (const l of item.label) {
      txt(ctx, l, x + TICKET_W / 2, ly, 13, sel ? C.tomatoSh : C.text, { maxW: TICKET_W - 6 });
      ly += 15;
    }
    const iy = y + TICKET_H - 38;
    if (item.icon === 'bao') drawItem(ctx, { kind: 'bao', comps: ['patty', 'greens'] }, x + TICKET_W / 2, iy, 36);
    else if (item.icon === 'book') {
      cel(ctx, rr(x + 13, iy - 14, 30, 24, 2), '#e07a8a', { shade: '#c25a6c', dx: -3, dy: 0 });
      cel(ctx, rr(x + 17, iy - 10, 22, 8, 1), C.paper, { lw: 1 });
      line(ctx, poly([[x + 15, iy - 14], [x + 15, iy + 10]], false), 2.2);
    } else if (item.icon === 'coin') coin(ctx, x + TICKET_W / 2, iy - 2, 13, '$');
    else {
      cel(ctx, poly([[x + 12, iy - 6], [x + 32, iy - 6], [x + 32, iy - 14], [x + 46, iy], [x + 32, iy + 14], [x + 32, iy + 6], [x + 12, iy + 6]]), C.teal, { shade: C.tealSh, dx: 0, dy: -3 });
    }
    if (item.sub) txt(ctx, item.sub, x + TICKET_W / 2, y + TICKET_H - 10, 10, '#8a6a52', { weight: 'normal', maxW: TICKET_W - 6 });
  }

  function dog(x: number, y: number): void {
    // patient terrier under the hatch, tail going
    const wag = Math.sin(t * 9) * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.translate(-20, -18);
    ctx.rotate(-0.8 + wag);
    cel(ctx, rr(-3, -18, 6, 20, 3), '#e8d2a8', { lw: 1.5 });
    ctx.restore();
    cel(ctx, curve([[-26, 0], [-24, -24], [0, -30], [14, -22], [16, 0]], true), '#e8d2a8', { shade: '#c8ac80', dx: 3, dy: -3 });
    for (const lx of [-18, 6]) cel(ctx, rr(lx, -6, 9, 10, 3), '#e8d2a8', { lw: 1.4 });
    cel(ctx, curve([[0, -28], [8, -50], [26, -52], [32, -38], [24, -26], [6, -22]], true), '#e8d2a8', { shade: '#c8ac80', dx: 2, dy: -2 });
    cel(ctx, curve([[6, -48], [2, -60], [12, -54]], true), '#a8784a', { lw: 1.4 });
    cel(ctx, ell(32, -40, 4, 3), INK, { lw: 0 });
    cel(ctx, ell(18, -42, 2, 2.4), INK, { lw: 0 });
    line(ctx, poly([[24, -32], [30, -31]], false), 1.4);
    cel(ctx, rr(2, -28, 18, 5, 2), C.tomato, { lw: 1.2 });
    cel(ctx, ell(12, -22, 3, 3), C.gold, { lw: 1 });
    ctx.restore();
  }

  const lightLayers: (HTMLCanvasElement | undefined)[] = [];

  function renderTitle(): void {
    const key = `${highestStop()}:${save.tours}`;
    if (!titleLayer || titleKey !== key) {
      titleLayer = paintTitleLayer();
      titleKey = key;
    }
    ctx.drawImage(titleLayer, 0, 0);
    // a gull drifting over the harbour
    const gx = ((t * 40) % 1200) - 120;
    gull(ctx, gx, 160 + Math.sin(t * 2) * 8, 11);
    // vent steam and twinkling string lights along the roof
    steam(ctx, 60 + 421, 190, 40, t, 0.7);
    const on = Math.floor(t * 2) % 2;
    lightLayers[on] ??= (() => {
      const [c, l] = makeCanvas(W, 280);
      stringLights(l, 96, 216, 536, 216, 18, 16, on === 0);
      return c;
    })();
    ctx.drawImage(lightLayers[on]!, 0, 0);
    // Juno leaning out of the hatch
    ctx.save();
    ctx.beginPath();
    ctx.rect(60 + 150, 0, 300, 384);
    ctx.clip();
    ctx.translate(60 + 286, 326);
    ctx.scale(1.22, 1.22);
    drawJuno(ctx, 0, 0, t, { wave: true, facing: 1, hatT });
    ctx.restore();
    // counter flap in front of her, with today's bao and a fizz
    cel(ctx, rr(60 + 140, 382, 320, 16, 3), C.wood, { shade: C.woodSh, dx: 0, dy: -5 });
    drawItem(ctx, { kind: 'bao', comps: ['patty', 'greens'] }, 60 + 386, 370, 40);
    drawItem(ctx, { kind: 'fizz', comps: [] }, 60 + 430, 368, 30);
    dog(60 + 200, 548);
    // queue of three regulars, the front one getting impatient
    drawStandingGuest(ctx, 9, 900, 576, 0.82, t, 2, -1);
    drawStandingGuest(ctx, 2, 838, 584, 0.88, t + 1, 2, -1);
    drawStandingGuest(ctx, 3, 760, 592, 0.95, t + 2, 1, -1);
    if (Math.floor(t / 4) % 2 === 0) speech(ctx, 'Extra chili?', 700, 252, 742, 290);
    // ticket rail menu
    const menu = titleMenu();
    menu.forEach((item, i) => {
      if (i !== menuIndex) titleTicket(i, item, false);
    });
    titleTicket(menuIndex, menu[menuIndex], true);
    // bell (sound) and the small print
    bell(ctx, TITLE_BELL.x, TITLE_BELL.y, 1.3, sfx.isMuted, bellRing);
    txt(ctx, sfx.isMuted ? 'sound off' : 'sound on', TITLE_BELL.x, TITLE_BELL.y + 30, 10, C.text, { weight: 'bold' });
    txt(ctx, `© 2010 ${STUDIO}`, 12, H - 8, 10, 'rgba(58,36,24,0.7)', { align: 'left', weight: 'normal' });
    if (save.career > 0) {
      const total = save.stars.reduce((a, b) => a + (b ?? 0), 0);
      txt(ctx, `★ ${total}/${DAYS.length * 3}`, 12, H - 22, 11, C.text, { align: 'left' });
    }
    if ((t % 1.4) < 1) txt(ctx, '← → pick a ticket · SPACE', RAIL.x0 + 130, RAIL.y + TICKET_H + 36, 10, C.text, { weight: 'bold' });
    if (toast) txt(ctx, toast.text, 120, 80, 13, C.text, { align: 'left' });
  }

  // ------------------------------------------------------------ playing

  function drawTicketFor(c: NonNullable<Shift['customers'][number]>, front: boolean): void {
    if (c.phase === 'out') return;
    const n = c.want.length;
    const sc = front ? 1.12 : 0.94;
    const w = 66;
    const h = 24 + n * 34 + 12;
    const x = c.spot === 4 ? spotX(c.spot) - 40 - w : spotX(c.spot) + 40;
    const a = c.phase === 'in' ? Math.min(1, c.t / 0.4) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x + w / 2, RAIL_Y);
    ctx.rotate(Math.sin(t * 1.3 + c.id) * 0.025);
    ctx.scale(sc, sc);
    ctx.translate(-w / 2, 0);
    const key = `${c.id}|${front}|${c.want.map(itemKey).join(',')}`;
    const img = ticketSprites.get(key, w + 8, h + 26, (g) => {
      g.translate(0, 20);
      ticket(g, 0, 0, w, h, { header: `No.${String(c.id).padStart(2, '0')}`, seed: c.id, selected: front });
      c.want.forEach((item, i) => drawItem(g, item, w / 2, 40 + i * 34, 28));
    });
    ctx.translate(0, (1 - a) * -20);
    ctx.drawImage(img, 0, -20);
    // patience strip at the bottom, as a backup to their face
    const frac = Math.max(0, c.patience / c.maxPatience);
    const by = h - 11;
    ctx.fillStyle = '#efe3cc';
    ctx.fillRect(6, by, w - 12, 5);
    ctx.fillStyle = frac > 0.55 ? '#6cbf3f' : frac > 0.28 ? C.gold : (t * 5) % 1 < 0.5 ? C.tomato : '#ff8a7a';
    ctx.fillRect(6, by, (w - 12) * frac, 5);
    line(ctx, rr(6, by, w - 12, 5, 1), 1);
    ctx.restore();
  }

  let awningLayer: HTMLCanvasElement | null = null;
  function drawRailAndAwning(): void {
    if (!awningLayer) {
      const [c, a] = makeCanvas(W, RAIL_Y + 6);
      paintRailAndAwning(a);
      awningLayer = c;
    }
    ctx.drawImage(awningLayer, 0, 0);
  }

  function paintRailAndAwning(ctx: Ctx): void {
    // ticket rail under the awning
    ctx.drawImage(steelPlate(W, 6, 3), 0, RAIL_Y - 3);
    line(ctx, rr(-2, RAIL_Y - 3, W + 4, 6, 2), 1.5);
    // scalloped awning underside
    const n = 30;
    const sw = W / n;
    ctx.fillStyle = C.tomato;
    ctx.fillRect(0, OUTSIDE_Y - 2, W, 6);
    for (let i = 0; i < n; i++) {
      const sx = i * sw;
      const sc = new Path2D();
      sc.moveTo(sx, OUTSIDE_Y);
      sc.lineTo(sx + sw, OUTSIDE_Y);
      sc.arc(sx + sw / 2, OUTSIDE_Y, sw / 2, 0, Math.PI);
      sc.closePath();
      cel(ctx, sc, i % 2 ? C.cream : C.tomato, { shade: i % 2 ? C.creamSh : C.tomatoSh, dx: 0, dy: -3, lw: 1.4 });
    }
  }

  function gullThief(scen: string): void {
    if (scen !== 'harbor' && scen !== 'beach') return;
    const cyc = t % 17;
    const fx = 928, fy = LEDGE_Y - 4;
    const taken = cyc > 3.2 && cyc < 16.4;
    if (!taken) {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(-0.3);
      cel(ctx, rr(-10, -3, 20, 5, 1), '#f6c544', { shade: '#d99a2b', dx: 0, dy: -2, lw: 1.3 });
      ctx.restore();
    }
    if (cyc < 5) {
      // swoop in from the right, snatch, and flap away up-left
      const k = cyc / 5;
      const px = k < 0.6 ? 1000 - (1000 - fx) * (k / 0.6) : fx - (k - 0.6) / 0.4 * 600;
      const py = k < 0.6 ? 70 + (fy - 30 - 70) * Math.sin((k / 0.6) * Math.PI / 2) : fy - 30 - (k - 0.6) / 0.4 * 180;
      const flap = Math.sin(t * 18) * 0.5;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(-1, 1);
      cel(ctx, ell(0, 0, 14, 7), '#fafafa', { shade: '#d6dadf', dx: 0, dy: -3, lw: 1.5 });
      cel(ctx, ell(12, -5, 6, 5), '#fafafa', { lw: 1.4 });
      cel(ctx, poly([[17, -5], [26, -3], [17, -2]]), '#f2b632', { lw: 1.2 });
      cel(ctx, ell(13, -6, 1.2, 1.2), INK, { lw: 0 });
      ctx.save();
      ctx.rotate(-0.4 - flap);
      cel(ctx, poly([[-4, -2], [-22, -18], [4, -4]]), '#d6dadf', { lw: 1.4 });
      ctx.restore();
      if (taken || k > 0.6) {
        ctx.save();
        ctx.translate(24, 0);
        ctx.rotate(0.4);
        cel(ctx, rr(-1, -2, 14, 4, 1), '#f6c544', { lw: 1.1 });
        ctx.restore();
      }
      ctx.restore();
    }
  }

  let ledgeLayer: HTMLCanvasElement | null = null;
  function paintLedge(): HTMLCanvasElement {
    const [c, g] = makeCanvas(W, WALL_Y - LEDGE_Y + 2);
    g.translate(0, 1 - LEDGE_Y);
    g.fillStyle = lin(g, 0, LEDGE_Y, 0, WALL_Y, [C.woodHi, C.wood, C.woodSh]);
    g.fillRect(0, LEDGE_Y, W, WALL_Y - LEDGE_Y);
    line(g, poly([[0, LEDGE_Y], [W, LEDGE_Y]], false), 1.75);
    g.strokeStyle = 'rgba(90,50,20,0.25)';
    g.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(0, LEDGE_Y + 6 + k * 5);
      g.bezierCurveTo(300, LEDGE_Y + 4 + k * 5, 600, LEDGE_Y + 9 + k * 5, W, LEDGE_Y + 6 + k * 5);
      g.stroke();
    }
    line(g, poly([[0, WALL_Y], [W, WALL_Y]], false), 1.75);
    return c;
  }

  const ticketSprites = new SpriteCache(24);

  function renderPlay(): void {
    const s = shift!;
    const cfg = s.cfg;
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 8 * shake * 4, 0);
    if (scenery) ctx.drawImage(scenery, 0, OUTSIDE_Y);
    if (cfg.scenery === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 50; i++) {
        const fx = (i * 197 + Math.sin(t + i) * 20) % W;
        const fy = OUTSIDE_Y + ((i * 53 + t * (30 + (i % 5) * 8)) % OUTSIDE_H);
        ctx.beginPath();
        ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.scenery === 'fest' || cfg.scenery === 'night') {
      for (let k = 0; k < 2; k++) {
        const cyc = (t * 0.45 + k * 0.5) % 1;
        const fx = 220 + k * 500 + Math.sin(Math.floor(t * 0.45 + k * 0.5) * 7.3) * 80;
        const fy = OUTSIDE_Y + 54;
        if (cyc < 0.6) {
          ctx.strokeStyle = [C.gold, C.tomato, '#7fe0e0'][(Math.floor(t * 0.45) + k) % 3];
          ctx.globalAlpha = 1 - cyc / 0.6;
          ctx.lineWidth = 2;
          for (let j = 0; j < 12; j++) {
            const a = (j / 12) * Math.PI * 2;
            const r0 = cyc * 60, r1 = cyc * 80;
            ctx.beginPath();
            ctx.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0);
            ctx.lineTo(fx + Math.cos(a) * r1, fy + Math.sin(a) * r1);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
      }
    }
    for (const c of s.customers) if (c) drawGuest(ctx, c, spotX(c.spot), GUEST_Y, t);
    // window ledge
    const spot = Shift.spotOf(s.col);
    if (!ledgeLayer) ledgeLayer = paintLedge();
    ctx.drawImage(ledgeLayer, 0, LEDGE_Y - 1);
    gullThief(cfg.scenery);
    const target = s.customers[spot];
    const match = target && target.phase === 'wait' && s.hands.some((h) => target.want.some((w) => itemKey(w) === itemKey(h)));
    if (match) {
      ctx.fillStyle = `rgba(255,236,150,${0.45 + Math.sin(t * 8) * 0.2})`;
      ctx.fillRect(spot * COL_W * 2 + 6, LEDGE_Y + 2, COL_W * 2 - 12, 8);
      speech(ctx, '↑ serve', spotX(spot) - 50, LEDGE_Y - 10, spotX(spot) - 30, LEDGE_Y + 2, 0.95);
    }
    drawRailAndAwning();
    for (const c of s.customers) if (c && Shift.spotOf(s.col) !== c.spot) drawTicketFor(c, false);
    const front = s.customers[spot];
    if (front) drawTicketFor(front, true);
    for (const [sp, b] of bubbles) {
      const c = s.customers[sp];
      if (!c) continue;
      speech(ctx, b.text, spotX(sp) - 34, OUTSIDE_Y + 52, spotX(sp) - 10, OUTSIDE_Y + 84, Math.min(1, b.t * 3));
    }
    if (wall) ctx.drawImage(wall, 0, WALL_Y);
    const cx = colX(visCol);
    drawJuno(ctx, cx, CHEF_Y, t, { hop, serving, facing, hatT });
    if (counter) ctx.drawImage(counter, 0, COUNTER_Y);
    s.stations.forEach((st) => drawStationCached(ctx, st, st.col === s.col, t, (x, y) => emit('smoke', x, y, 1, { color: 'rgba(50,40,35,0.5)' })));
    // what Juno is holding
    s.hands.forEach((item, i) => {
      const hx = cx + (i === 0 ? 36 : -36) * facing;
      const hy = CHEF_Y + 56 + Math.sin(t * 5 + i) * 1.5;
      cel(ctx, ell(hx, hy + 12, 22, 6), '#fffaf0', { shade: '#e6dcc8', dx: 0, dy: -2, lw: 1.5 });
      drawItem(ctx, item, hx, hy, 34);
    });
    if (s.capacity > s.hands.length && s.hands.length > 0) {
      ctx.strokeStyle = 'rgba(58,36,24,0.4)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(cx - 36 * facing, CHEF_Y + 68, 20, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // floor strip with the key reminder
    ctx.fillStyle = lin(ctx, 0, FOOT_Y, 0, H, ['#5a3a26', '#3e2618']);
    ctx.fillRect(0, FOOT_Y, W, H - FOOT_Y);
    line(ctx, poly([[0, FOOT_Y], [W, FOOT_Y]], false), 1.75);
    txt(ctx, '← → walk    SPACE use station    ↑ hand food to the guest above you    P pause    M sound', W / 2, FOOT_Y + 14, 11, '#f3e6cc', { weight: 'normal' });
    ctx.restore();
    drawHud(s);
  }

  let hudLayer: HTMLCanvasElement | null = null;
  let hudDay = 0;

  function drawHud(s: Shift): void {
    // the long cream ticket strip
    if (!hudLayer || hudDay !== s.day) {
      const [c, h] = makeCanvas(W, TOP_H + 2);
      const strip = paperPath(0, 0, W, TOP_H, 77, false);
      h.fillStyle = lin(h, 0, 0, 0, TOP_H, [C.paper, '#f4e8d0']);
      h.fill(strip);
      line(h, strip, 1.5);
      txt(h, `DAY ${s.day}`, 12, 15, 10, C.tomato, { align: 'left', weight: '900' });
      script(h, s.cfg.name, 12, 31, 9.5, { fill: C.text, line: 'none', weight: 1.1 });
      hudLayer = c;
      hudDay = s.day;
    }
    ctx.drawImage(hudLayer, 0, 0);
    // clock: teal while the hatch is open, tomato for the last fifth
    const ccx = 330, ccy = 19;
    const frac = Math.max(0, s.time / s.cfg.duration);
    cel(ctx, ell(ccx, ccy, 15, 15), C.paper, { lw: 1.75 });
    ctx.fillStyle = 'rgba(47,156,149,0.75)';
    ctx.beginPath();
    ctx.moveTo(ccx, ccy);
    ctx.arc(ccx, ccy, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(224,72,58,0.8)';
    ctx.beginPath();
    ctx.moveTo(ccx, ccy);
    ctx.arc(ccx, ccy, 13, -Math.PI / 2 + Math.PI * 2 * 0.8, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
    const ha = -Math.PI / 2 + Math.PI * 2 * (1 - frac);
    line(ctx, poly([[ccx, ccy], [ccx + Math.cos(ha) * 12, ccy + Math.sin(ha) * 12]], false), 2.2);
    cel(ctx, ell(ccx, ccy, 2, 2), INK, { lw: 0 });
    const left = Math.max(0, Math.ceil(s.time));
    txt(ctx, s.open ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'CLOSING', ccx + 22, 20, 13, s.open && frac > 0.2 ? C.text : C.tomato, { align: 'left', weight: '900' });
    txt(ctx, s.open ? 'hatch open' : 'last orders', ccx + 22, 33, 9, '#8a6a52', { align: 'left', weight: 'normal' });
    // the goal bar is a long bao that fills with filling
    const g = s.cfg.goal;
    const bx = 470, by = 8, bw = 210, bh = 22;
    const bun = new Path2D();
    bun.moveTo(bx, by + bh);
    bun.bezierCurveTo(bx - 6, by - 2, bx + bw + 6, by - 2, bx + bw, by + bh);
    bun.closePath();
    cel(ctx, bun, '#fdf3df', { shade: '#ecd3a8', dx: 0, dy: -3, lw: 1.5 });
    const prog = Math.min(1, s.earned / (g * 1.6));
    ctx.save();
    ctx.clip(bun);
    ctx.fillStyle = s.earned >= g ? '#6cbf3f' : '#a8582c';
    ctx.fillRect(bx, by + bh - 9, bw * prog, 9);
    ctx.fillStyle = s.earned >= g ? '#8ad85a' : '#c87040';
    ctx.fillRect(bx, by + bh - 9, bw * prog, 2);
    ctx.restore();
    line(ctx, bun, 1.5);
    for (const [k, m] of [[1, 1], [2, 1.3], [3, 1.6]] as const) {
      const sxp = bx + bw * (m / 1.6) - (k === 3 ? 10 : 0);
      star(ctx, sxp, by + 7, 7, s.earned >= Math.round(g * m));
    }
    // LCD cash readout
    const lx = 692, ly = 6;
    const label = `${String(s.earned).padStart(3, ' ')}`;
    const lw = lcdWidth('$' + label, 18) + 14;
    cel(ctx, rr(lx, ly, lw, 28, 3), '#2a2620', { lw: 1.5 });
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(lx + 4, ly + 4, lw - 8, 20);
    lcd(ctx, '$' + label, lx + 7, ly + 5, 18);
    txt(ctx, `of $${g}`, lx + lw + 6, 25, 11, '#8a6a52', { align: 'left' });
    bell(ctx, BELL.x, BELL.y, 0.9, sfx.isMuted, bellRing);
    pauseButton(ctx, PAUSE.x, PAUSE.y, scene === 'paused');
    if (toast && (scene === 'playing' || scene === 'paused')) {
      ctx.globalAlpha = Math.min(1, toast.t * 2);
      speech(ctx, toast.text, W / 2, 232, W / 2 + 10, 250);
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------ particles

  function renderParticles(): void {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = Math.min(1, a * 1.5);
      if (p.kind === 'coin') {
        const spin = Math.cos((p.max - p.life) * 7);
        coin(ctx, p.x, p.y, p.size, p.text, spin);
        if (Math.abs(spin) < 0.6) txt(ctx, p.text!, p.x + 20, p.y + 5, 14, C.goldSh, { stroke: '#fffaf0', sw: 3, align: 'left', weight: '900' });
      } else if (p.kind === 'sparkle') {
        const s = p.size * 0.5 * a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s);
        ctx.quadraticCurveTo(p.x, p.y, p.x + s, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + s);
        ctx.quadraticCurveTo(p.x, p.y, p.x - s, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - s);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 8);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.strokeStyle = 'rgba(58,36,24,0.6)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ cards and screens

  function dim(a = 0.5): void {
    ctx.fillStyle = `rgba(40,22,12,${a})`;
    ctx.fillRect(0, 0, W, H);
  }

  function renderIntro(): void {
    renderPlay();
    dim(0.5);
    const s = shift!;
    const fresh = newOnDay(day);
    const pw = 520;
    const ph = 300 + (fresh.dishes.length ? Math.min(3, fresh.dishes.length) * 50 : 30) + (day === 1 ? 44 : 0);
    const px = W / 2 - pw / 2;
    const py = Math.max(16, H / 2 - ph / 2);
    // an order pad, glued at the top
    ctx.save();
    ctx.translate(W / 2, py);
    ctx.rotate(-0.015);
    ctx.translate(-W / 2, -py);
    const pad = paperPath(px, py, pw, ph, day, true);
    ctx.save();
    ctx.translate(5, 6);
    ctx.fillStyle = 'rgba(30,14,6,0.35)';
    ctx.fill(pad);
    ctx.restore();
    ctx.fillStyle = lin(ctx, px, py, px, py + ph, [C.paper, '#f6ecd6']);
    ctx.fill(pad);
    ctx.save();
    ctx.clip(pad);
    ctx.strokeStyle = 'rgba(80,140,200,0.2)';
    for (let ly = py + 70; ly < py + ph; ly += 24) {
      ctx.beginPath();
      ctx.moveTo(px, ly);
      ctx.lineTo(px + pw, ly);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(224,72,58,0.35)';
    ctx.beginPath();
    ctx.moveTo(px + 44, py);
    ctx.lineTo(px + 44, py + ph);
    ctx.stroke();
    ctx.fillStyle = C.ticketRed;
    ctx.fillRect(px, py, pw, 24);
    ctx.restore();
    line(ctx, pad, 1.75);
    txt(ctx, `DAY ${day} OF ${DAYS.length}${replaying ? '  ·  REPLAY' : ''}`, W / 2, py + 17, 12, '#fffaf0', { weight: '900' });
    script(ctx, s.cfg.name, W / 2, py + 86, 26, { align: 'center', fill: C.cream, shadow: C.tomato, lw: 1.6 });
    // goal on a register tape
    const goal = `$${s.cfg.goal}`;
    const gw = lcdWidth(goal, 24) + 18;
    txt(ctx, 'Take at least', W / 2 - gw / 2 - 10, py + 134, 15, C.text, { align: 'right', weight: 'normal' });
    cel(ctx, rr(W / 2 - gw / 2, py + 112, gw, 32, 3), '#2a2620', { lw: 1.5 });
    lcd(ctx, goal, W / 2 - gw / 2 + 9, py + 116, 24);
    txt(ctx, 'by closing', W / 2 + gw / 2 + 10, py + 134, 15, C.text, { align: 'left', weight: 'normal' });
    let y = py + 176;
    if (fresh.dishes.length) {
      stamp(ctx, day === 1 ? 'ON THE MENU' : 'NEW!', px + 100, y - 6, 14, C.tomato, -0.08, 0.9);
      y += 16;
      fresh.dishes.slice(0, 3).forEach((dish, i) => {
        const ry = y + 22 + i * 50;
        drawItem(ctx, dish.item, px + 90, ry, 40);
        txt(ctx, dish.name, px + 128, ry - 2, 17, C.text, { align: 'left' });
        txt(ctx, dish.recipe, px + 128, ry + 17, 13, '#8a6a52', { align: 'left', weight: 'normal' });
        txt(ctx, `$${dish.price}`, px + pw - 40, ry + 6, 17, C.tomatoSh, { align: 'right', weight: '900' });
        if (dish.item.kind === 'bao') {
          ['bun' as const, ...dish.item.comps].forEach((c, k) => drawComp(ctx, c, px + pw - 160 + k * 18, ry + 2, 16));
        }
      });
      y += 20 + Math.min(3, fresh.dishes.length) * 50;
    } else {
      txt(ctx, 'Same menu, hungrier crowd. Keep the grill moving!', W / 2, y + 10, 15, C.text, { weight: 'normal' });
      y += 36;
    }
    if (day === 1) {
      txt(ctx, '← → walk  ·  SPACE start / take / add  ·  ↑ hand it to the guest above you', W / 2, y + 4, 13, C.text, { weight: 'normal' });
      txt(ctx, 'Steam a bun, tuck in a patty from the grill, add greens, then serve.', W / 2, y + 24, 13, C.text, { weight: 'normal' });
    }
    // the open-hatch ticket
    const by = py + ph - 52;
    const pulse = (t % 1.2) < 0.85;
    cel(ctx, rr(W / 2 - 110, by, 220, 36, 4), pulse ? C.tomato : C.tomatoSh, { shade: C.tomatoSh, dx: 0, dy: -3 });
    txt(ctx, 'SPACE: open the hatch', W / 2, by + 24, 16, '#fffaf0', { weight: '900' });
    ctx.restore();
  }

  function renderResults(passed: boolean): void {
    renderPlay();
    dim(0.55);
    const s = shift!;
    // the cash register the receipt prints out of
    const rx = W / 2 - 170, ry = 452;
    const reg = rr(rx, ry, 340, 150, [16, 16, 0, 0]);
    cel(ctx, reg, lin(ctx, rx, ry, rx, ry + 150, ['#e8eef2', C.steel, C.steelSh]), { shade: C.steelSh, dx: -6, dy: -4 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) cel(ctx, rr(rx + 196 + i * 30, ry + 70 + j * 24, 24, 18, 4), i === 3 ? C.tomato : '#fffaf0', { shade: '#cfc6ae', dx: 0, dy: -2, lw: 1.3 });
    cel(ctx, rr(rx + 24, ry + 66, 150, 42, 4), '#2a2620', { lw: 1.5 });
    lcd(ctx, `$${String(lastEarned).padStart(4, ' ')}`, rx + 34, ry + 74, 26);
    cel(ctx, rr(rx + 40, ry + 4, 260, 14, 4), '#3a3a44', { lw: 1.5 });
    // receipt rises out of the slot
    const rows: [string, string][] = [];
    for (const [id, n] of tally) rows.push([`${n} × ${DISHES[id].name}`, `$${n * DISHES[id].price}`]);
    const food = [...tally].reduce((a, [id, n]) => a + n * DISHES[id].price, 0);
    rows.push(['Tips & bonuses', `$${Math.max(0, lastEarned - food)}`]);
    if (s.walkouts) rows.push([`${s.walkouts} walked out`, '$0']);
    const pw = 300;
    const fullH = 196 + rows.length * 20;
    const shown = Math.min(fullH, sceneT * 220);
    const top = ry + 10 - shown;
    const px = W / 2 - pw / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, ry + 11);
    ctx.clip();
    const paper = paperPath(px, top, pw, fullH, 41, true);
    ctx.fillStyle = '#fffdf6';
    ctx.fill(paper);
    line(ctx, paper, 1.5);
    const mono = (str: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left', color = '#3a3a3a') =>
      txt(ctx, str, x, y, size, color, { align, weight: 'normal' });
    script(ctx, TITLE, W / 2, top + 36, 15, { align: 'center', fill: C.tomato, line: 'none', weight: 1.1 });
    mono(`${s.cfg.name.toUpperCase()}  ·  DAY ${day}`, W / 2, top + 56, 11, 'center');
    mono('- - - - - - - - - - - - - - - - - - - - - - -', W / 2, top + 70, 10, 'center', '#9a9a9a');
    rows.forEach(([k, v], i) => {
      mono(k, px + 20, top + 92 + i * 20, 13);
      mono(v, px + pw - 20, top + 92 + i * 20, 13, 'right');
    });
    const ty = top + 92 + rows.length * 20;
    mono('- - - - - - - - - - - - - - - - - - - - - - -', W / 2, ty - 4, 10, 'center', '#9a9a9a');
    txt(ctx, 'TOTAL', px + 20, ty + 16, 15, '#2a2a2a', { align: 'left' });
    txt(ctx, `$${lastEarned}`, px + pw - 20, ty + 16, 15, '#2a2a2a', { align: 'right' });
    mono(`goal $${s.cfg.goal}   ·   tip jar $${save.wallet}`, W / 2, ty + 36, 11, 'center');
    for (let i = 0; i < 3; i++) star(ctx, W / 2 - 40 + i * 40, ty + 64, 14, i < lastStars);
    mono('thank you · come again', W / 2, ty + 92, 10, 'center', '#9a9a9a');
    if (shown >= fullH) {
      const k = Math.min(1, (sceneT - fullH / 220) * 5);
      if (k > 0) {
        ctx.save();
        ctx.translate(W / 2 + 60, top + 140);
        ctx.scale(1.6 - k * 0.6, 1.6 - k * 0.6);
        stamp(ctx, passed ? 'GOAL MET' : 'TRY AGAIN', 0, 0, 26, passed ? '#2a8a3a' : C.tomato, -0.2, 0.85 * k);
        ctx.restore();
      }
    }
    ctx.restore();
    const msg = passed
      ? replaying ? 'SPACE: back to the map' : day >= DAYS.length ? 'That was the last stop. SPACE!' : 'SPACE: on to the upgrade catalogue'
      : 'You keep your tips. SPACE: upgrade and retry';
    if (sceneT > 1.2) {
      ctx.fillStyle = 'rgba(40,22,12,0.85)';
      ctx.fillRect(0, 0, W, TOP_H);
      if ((t % 1.2) < 0.85) txt(ctx, msg, W / 2, 27, 17, '#fffaf0', { weight: '900' });
    }
  }

  function upgradeIcon(id: string, x: number, y: number): void {
    switch (id) {
      case 'steamer':
        cel(ctx, rr(x - 20, y - 4, 40, 16, 4), '#d8b07a', { shade: '#b08650', dx: 0, dy: -3 });
        cel(ctx, curve([[x - 22, y - 4], [x - 14, y - 16], [x + 14, y - 16], [x + 22, y - 4]], true), '#e0c08a', { shade: '#b89058', dx: -2, dy: -2 });
        steam(ctx, x, y - 18, 14, t);
        break;
      case 'grill':
        cel(ctx, rr(x - 24, y - 4, 48, 12, 2), '#4a4a52', { shade: '#2e2e34', dx: 0, dy: -3 });
        drawComp(ctx, 'patty', x - 10, y - 6, 18);
        drawComp(ctx, 'patty', x + 10, y - 6, 18);
        break;
      case 'tap':
        cel(ctx, rr(x - 4, y - 20, 8, 30, 2), C.steel, { shade: C.steelSh, lw: 1.4 });
        drawItem(ctx, { kind: 'fizz', comps: [] }, x - 12, y + 2, 20);
        drawItem(ctx, { kind: 'fizz', comps: [] }, x + 12, y + 2, 20);
        break;
      case 'shoes':
        for (const k of [-1, 1]) {
          cel(ctx, curve([[x + k * 12 - 12, y + 4], [x + k * 12 - 10, y - 8], [x + k * 12 + 2, y - 8], [x + k * 12 + 12, y], [x + k * 12 + 12, y + 6]], true), k < 0 ? C.tomato : C.teal, { lw: 1.5 });
          ctx.fillStyle = '#fffaf0';
          ctx.fillRect(x + k * 12 - 12, y + 3, 24, 3);
        }
        break;
      case 'fryer':
        cel(ctx, rr(x - 22, y - 4, 44, 16, 3), C.steel, { shade: C.steelSh, lw: 1.5 });
        drawItem(ctx, { kind: 'fries', comps: [] }, x - 10, y - 8, 20);
        drawItem(ctx, { kind: 'fries', comps: [] }, x + 10, y - 8, 20);
        break;
      case 'music':
        cel(ctx, rr(x - 20, y - 10, 40, 24, 5), '#c86a3a', { shade: '#9a4c22', dx: -3, dy: -3 });
        cel(ctx, ell(x - 8, y + 2, 7, 7), INK, { lw: 0 });
        txt(ctx, '♪', x + 12, y + 6, 14, '#fffaf0');
        break;
      case 'heat':
        for (let k = -1; k <= 1; k++) {
          cel(ctx, curve([[x + k * 12, y + 10], [x + k * 12 - 7, y - 2], [x + k * 12, y - 16 - Math.sin(t * 8 + k) * 3], [x + k * 12 + 7, y - 2]], true), '#ff9a3a', { shade: C.tomato, dx: 0, dy: -4, lw: 1.4 });
        }
        break;
      case 'tray':
        cel(ctx, ell(x, y + 6, 26, 7), C.steel, { shade: C.steelSh, dx: 0, dy: -2 });
        drawItem(ctx, { kind: 'bao', comps: ['patty'] }, x - 10, y - 4, 22);
        drawItem(ctx, { kind: 'shake', comps: [] }, x + 12, y - 4, 20);
        break;
      case 'jar':
        cel(ctx, rr(x - 14, y - 14, 28, 28, 7), 'rgba(220,240,245,0.85)', { lw: 1.5 });
        for (let k = 0; k < 5; k++) cel(ctx, ell(x - 8 + (k % 3) * 8, y + 8 - Math.floor(k / 3) * 6, 5, 2.4), C.gold, { lw: 0.9 });
        break;
      case 'blender':
        cel(ctx, rr(x - 12, y + 2, 24, 10, 2), '#3a3a44', { lw: 1.4 });
        cel(ctx, poly([[x - 11, y - 22], [x + 11, y - 22], [x + 8, y + 2], [x - 8, y + 2]]), '#ffa53a', { shade: '#e07a1c', dx: -3, dy: 0 });
        break;
    }
  }

  function renderShop(): void {
    // a ring-bound catalogue lying on the counter
    ctx.drawImage(steelPlate(W, H, 88, '#c4ccd2'), 0, 0);
    ctx.fillStyle = 'rgba(40,22,12,0.25)';
    ctx.fillRect(0, 0, W, H);
    const bx = 70, by = 56, bw = 820, bh = 520;
    ctx.fillStyle = 'rgba(30,14,6,0.35)';
    ctx.fillRect(bx + 8, by + 10, bw, bh);
    for (const [px, pw] of [[bx, bw / 2], [bx + bw / 2, bw / 2]] as const) {
      cel(ctx, rr(px, by, pw, bh, 6), lin(ctx, px, by, px + pw, by, [C.paper, '#f3e8d2']), { lw: 1.75 });
    }
    rings(ctx, W / 2, by + 20, bh - 40, 7);
    // masthead
    cel(ctx, rr(bx + 20, by + 14, bw / 2 - 52, 46, 4), C.teal, { shade: C.tealSh, dx: 0, dy: -4 });
    script(ctx, 'Truck Upgrades', bx + 34, by + 47, 15, { fill: C.cream, shadow: C.tealSh, lw: 1.4 });
    txt(ctx, 'SPRING CATALOGUE', bx + bw / 2 - 42, by + 34, 9, C.cream, { align: 'right' });
    txt(ctx, `for Day ${day}: ${DAYS[day - 1].name}`, bx + bw / 2 - 42, by + 50, 10, C.cream, { align: 'right', weight: 'normal' });
    // tip jar readout
    const jar = `$${String(save.wallet).padStart(4, ' ')}`;
    const jw = lcdWidth(jar, 24) + 18;
    txt(ctx, 'IN THE TIP JAR', bx + bw - 34 - jw - 12, by + 46, 12, C.text, { align: 'right' });
    cel(ctx, rr(bx + bw - 34 - jw, by + 18, jw, 36, 4), '#2a2620', { lw: 1.5 });
    lcd(ctx, jar, bx + bw - 34 - jw + 9, by + 24, 24);
    const rows = shopRows(day);
    rows.forEach((row, i) => {
      const r = shopRect(i);
      const sel = i === shopIndex;
      if (row.kind === 'start') {
        ticket(ctx, r.x, r.y + (sel ? 4 : 0), r.w, r.h, { header: shopBack === 'title' ? 'READY?' : 'NEXT STOP', seed: 91, selected: sel, clip: true });
        txt(ctx, `Start Day ${day}  ▶`, r.x + r.w / 2, r.y + r.h - 12 + (sel ? 4 : 0), 15, sel ? C.tomatoSh : C.text, { weight: '900' });
        return;
      }
      const def = row.def;
      const lv = save.upgrades[def.id] ?? 0;
      const maxed = lv >= def.costs.length;
      if (sel) {
        ctx.fillStyle = 'rgba(242,182,50,0.25)';
        ctx.fillRect(r.x - 6, r.y - 2, r.w + 12, r.h + 4);
        line(ctx, rr(r.x - 6, r.y - 2, r.w + 12, r.h + 4, 4), 2, C.goldSh);
      }
      cel(ctx, rr(r.x, r.y + 4, 64, 58, 4), '#fffdf6', { lw: 1.4 });
      upgradeIcon(def.id, r.x + 32, r.y + 34);
      txt(ctx, def.name, r.x + 76, r.y + 24, 15, C.text, { align: 'left' });
      txt(ctx, def.desc, r.x + 76, r.y + 42, 12, '#8a6a52', { align: 'left', weight: 'normal', maxW: 210 });
      for (let k = 0; k < def.costs.length; k++) cel(ctx, ell(r.x + 82 + k * 14, r.y + 56, 4.5, 4.5), k < lv ? C.teal : '#efe3cc', { lw: 1.2 });
      // price sticker
      ctx.save();
      ctx.translate(r.x + r.w - 34, r.y + 32);
      ctx.rotate(-0.12 + (i % 3) * 0.06);
      if (maxed) stamp(ctx, 'OWNED', 0, 0, 12, C.teal, 0, 0.9);
      else {
        const cost = def.costs[lv];
        const afford = save.wallet >= cost;
        const pts: [number, number][] = [];
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          pts.push([Math.cos(a) * (k % 2 ? 24 : 27), Math.sin(a) * (k % 2 ? 24 : 27)]);
        }
        cel(ctx, poly(pts), afford ? C.tomato : '#b8aea0', { shade: afford ? C.tomatoSh : '#968c80', dx: -2, dy: -2, lw: 1.4 });
        txt(ctx, `$${cost}`, 0, 6, cost >= 100 ? 15 : 17, '#fffaf0', { weight: '900' });
      }
      ctx.restore();
    });
    txt(ctx, '↑ ↓ ← → choose   ·   SPACE buy   ·   pick the ticket to start', W / 2 - 40, H - 12, 12, C.text, { weight: 'bold' });
    if (shopBack === 'title') {
      ticket(ctx, 40, 530, 120, 44, { header: 'BACK', seed: 4 });
      txt(ctx, 'Esc: title', 100, 564, 12, C.text);
    }
    if (toast) speech(ctx, toast.text, W / 2 + 200, 98, W / 2 + 230, 118);
  }

  function postcard(d: number): HTMLCanvasElement {
    let c = postcards.get(d);
    if (!c) {
      const src = paintScenery(DAYS[d - 1].scenery, W, OUTSIDE_H);
      const [pc, g] = makeCanvas(164, 80);
      g.drawImage(src, 0, 0, W, OUTSIDE_H, 0, 0, 164, 80 * (OUTSIDE_H / W) * (164 / 80) > 80 ? 80 : 36);
      g.drawImage(src, 120, 0, 720, OUTSIDE_H, 0, 0, 164, 80);
      c = pc;
      postcards.set(d, c);
    }
    return c;
  }

  function renderStops(): void {
    ctx.fillStyle = lin(ctx, 0, 0, 0, H, ['#f3e6cc', '#e6d4b0']);
    ctx.fillRect(0, 0, W, H);
    corkboard(ctx, 60, 64, 840, 460);
    script(ctx, 'The Tour', 76, 44, 19, { fill: C.cream, shadow: C.tomato, lw: 1.6 });
    txt(ctx, 'twelve stops along the coast, pick one to open the hatch', 270, 40, 13, C.text, { align: 'left', weight: 'normal' });
    const hi = highestStop();
    for (let i = 0; i < DAYS.length; i++) {
      const r = stopRect(i);
      const d = i + 1;
      const locked = d > hi;
      const sel = i === stopIndex;
      const tilt = ((i * 37) % 7 - 3) * 0.012;
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
      ctx.rotate(tilt + (sel ? 0.02 : 0));
      if (sel) ctx.scale(1.06, 1.06);
      ctx.translate(-r.w / 2, -r.h / 2);
      ctx.fillStyle = 'rgba(30,14,6,0.3)';
      ctx.fillRect(4, 5, r.w, r.h);
      cel(ctx, rr(0, 0, r.w, r.h, 2), '#fffdf6', { lw: sel ? 2.4 : 1.5 });
      ctx.drawImage(postcard(d), 8, 8, r.w - 16, 80);
      line(ctx, rr(8, 8, r.w - 16, 80, 0), 1.2);
      if (locked) {
        ctx.fillStyle = 'rgba(60,50,40,0.55)';
        ctx.fillRect(8, 8, r.w - 16, 80);
        padlock(ctx, r.w / 2, 46, 1.2);
      }
      txt(ctx, `${d}`, 18, 108, 15, C.tomato, { weight: '900' });
      txt(ctx, DAYS[i].name, 32, 108, 12, locked ? '#9a8a7a' : C.text, { align: 'left', maxW: r.w - 40 });
      const stars = save.stars[i] ?? 0;
      for (let k = 0; k < 3; k++) star(ctx, r.w - 56 + k * 18, 120, 6.5, k < stars);
      if (d === save.day && !locked) stamp(ctx, 'NEXT', 40, 22, 11, C.tomato, -0.2, 0.95);
      ctx.restore();
      pin(ctx, r.x + r.w / 2, r.y + 4, [C.tomato, C.gold, C.teal, '#7a5bb5'][i % 4]);
    }
    // new tour plaque
    const nr = stopRect(DAYS.length);
    const sel = stopIndex === DAYS.length;
    cel(ctx, rr(nr.x, nr.y, nr.w, nr.h, 4), sel ? C.tomato : C.cream, { shade: sel ? C.tomatoSh : C.creamSh, dx: 0, dy: -3 });
    txt(ctx, confirmNew ? 'Erase progress? Again!' : 'Start a new tour', nr.x + nr.w / 2, nr.y + 26, 14, sel ? '#fffaf0' : C.text);
    ticket(ctx, 20, 540, 120, 44, { header: 'BACK', seed: 6 });
    txt(ctx, 'Esc: title', 80, 574, 12, C.text);
    txt(ctx, '← → ↑ ↓ choose  ·  SPACE open the hatch', W - 20, H - 14, 12, C.text, { align: 'right' });
    if (toast) speech(ctx, toast.text, W / 2 + 230, 40, W / 2 + 250, 60);
  }

  function renderRecipes(): void {
    ctx.fillStyle = lin(ctx, 0, 0, 0, H, ['#5a3a26', '#3e2618']);
    ctx.fillRect(0, 0, W, H);
    const bx = 60, by = 36, bw = 840, bh = 520;
    // pink cloth cover peeking out
    cel(ctx, rr(bx - 12, by - 10, bw + 24, bh + 20, 10), '#e07a8a', { shade: '#c25a6c', dx: -5, dy: -5 });
    for (const px of [bx, bx + bw / 2]) cel(ctx, rr(px, by, bw / 2, bh, 4), lin(ctx, px, by, px + bw / 2, by, [C.paper, '#f3e8d2']), { lw: 1.5 });
    line(ctx, poly([[W / 2, by], [W / 2, by + bh]], false), 2);
    if (recipePage === 0) {
      script(ctx, "Juno's Recipes", bx + 30, by + 46, 16, { fill: C.tomato, line: 'none', weight: 1.1 });
      const dishes = Object.values(DISHES);
      const firstDay = (id: DishId) => DAYS.findIndex((d) => id in d.menu) + 1;
      const hi = highestStop();
      dishes.forEach((dish, i) => {
        const col = i < 5 ? 0 : 1;
        const row = i < 5 ? i : i - 5;
        const x = bx + 30 + col * (bw / 2);
        const y = by + 80 + row * 86 + (col ? -30 : 0);
        const fd = firstDay(dish.id);
        const known = fd <= hi;
        cel(ctx, rr(x, y, 84, 70, 4), '#fffdf6', { lw: 1.3 });
        if (known) drawItem(ctx, dish.item, x + 42, y + 40, 50);
        else padlock(ctx, x + 42, y + 38, 1);
        txt(ctx, known ? dish.name : '???', x + 98, y + 22, 16, C.text, { align: 'left' });
        txt(ctx, known ? dish.recipe : `Unlocks on Day ${fd}`, x + 98, y + 42, 12, '#8a6a52', { align: 'left', weight: 'normal', maxW: bw / 2 - 150 });
        if (known) {
          txt(ctx, `$${dish.price}`, x + bw / 2 - 66, y + 22, 15, C.tomatoSh, { align: 'right', weight: '900' });
          if (dish.item.kind === 'bao') ['bun' as const, ...dish.item.comps].forEach((c, k) => drawComp(ctx, c, x + 106 + k * 20, y + 58, 16));
        }
      });
    } else {
      script(ctx, 'The Regulars', bx + 30, by + 46, 16, { fill: C.tomato, line: 'none', weight: 1.1 });
      CAST.forEach((sp, i) => {
        const col = i < 6 ? 0 : 1;
        const row = i % 6;
        const x = bx + 30 + col * (bw / 2);
        const y = by + 70 + row * 74;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, 74, 66);
        ctx.clip();
        cel(ctx, rr(x, y, 74, 66, 4), '#dff0f4', { lw: 0 });
        ctx.translate(x + 37, y + 122);
        ctx.scale(0.62, 0.62);
        sp.draw(ctx, { t, mood: 2, happy: false, blink: (t + i) % 4 < 0.1, variant: 0 });
        ctx.restore();
        line(ctx, rr(x, y, 74, 66, 4), 1.3);
        txt(ctx, sp.name, x + 86, y + 22, 15, C.text, { align: 'left' });
        txt(ctx, sp.who, x + 86, y + 39, 12, '#8a6a52', { align: 'left', weight: 'normal', maxW: bw / 2 - 140 });
        txt(ctx, `favourite: ${DISHES[sp.fav].name}`, x + 86, y + 56, 11, C.teal, { align: 'left', maxW: bw / 2 - 140 });
      });
    }
    txt(ctx, `page ${recipePage + 1} of 2  ·  ← → turn the page  ·  SPACE close`, W / 2, H - 16, 12, C.cream);
  }

  function renderPaused(): void {
    renderPlay();
    dim(0.45);
    // "back in 5" sign hung in the hatch
    const sx = W / 2, sy = 150;
    line(ctx, poly([[sx - 60, 60], [sx - 80, sy - 40]], false), 1.6);
    line(ctx, poly([[sx + 60, 60], [sx + 80, sy - 40]], false), 1.6);
    cel(ctx, ell(sx, 60, 5, 5), C.steel, { lw: 1.4 });
    ctx.save();
    ctx.translate(sx, sy + 40);
    ctx.rotate(Math.sin(t * 1.5) * 0.03);
    cel(ctx, rr(-170, -80, 340, 170, 10), lin(ctx, 0, -80, 0, 90, ['#6a3a24', '#4a2616']), { shade: '#3a1c10', dx: -5, dy: -5 });
    ctx.strokeStyle = 'rgba(242,182,50,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-160, -70, 320, 150, 6);
    ctx.stroke();
    script(ctx, 'Back in five', 0, -12, 24, { align: 'center', fill: C.cream, shadow: C.tomato, lw: 1.6 });
    txt(ctx, 'PAUSE', 0, 36, 26, '#e0302a', { stroke: C.cream, sw: 5, weight: '900' });
    txt(ctx, 'SPACE / P resume  ·  Q quit to the title', 0, 68, 12, C.cream, { weight: 'normal' });
    ctx.restore();
    ticket(ctx, W / 2 - 160, 380, 150, 60, { header: 'RESUME', seed: 7, selected: true });
    txt(ctx, 'Back to work', W / 2 - 85, 425, 14, C.text);
    ticket(ctx, W / 2 + 10, 380, 150, 60, { header: 'QUIT', seed: 8 });
    txt(ctx, 'To the title', W / 2 + 85, 425, 14, C.text);
  }

  function renderWon(): void {
    if (!titleLayer) titleLayer = paintTitleLayer();
    ctx.drawImage(titleLayer, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(60 + 150, 0, 300, 384);
    ctx.clip();
    ctx.translate(60 + 286, 326);
    ctx.scale(1.22, 1.22);
    drawJuno(ctx, 0, 0, t, { wave: true, facing: 1, hatT });
    ctx.restore();
    cel(ctx, rr(60 + 140, 382, 320, 16, 3), C.wood, { shade: C.woodSh, dx: 0, dy: -5 });
    for (let i = 0; i < 5; i++) drawStandingGuest(ctx, [9, 2, 3, 10, 5][i], 690 + i * 60, 590 - (i % 2) * 8, 0.8, t + i, 2, -1);
    dim(0.1);
    ribbon(ctx, W / 2 - 250, 462, 400, 62, C.tomato, C.tomatoSh);
    script(ctx, 'Tour complete!', W / 2 - 50, 506, 23, { align: 'center', fill: C.cream, shadow: C.tomatoSh, lw: 1.8 });
    const total = save.stars.reduce((a, b) => a + (b ?? 0), 0);
    cel(ctx, rr(W / 2 - 330, 538, 560, 52, 6), C.paper, { shade: C.paperSh, dx: 0, dy: -3 });
    txt(ctx, `Twelve stops, $${save.career} taken, ${total} of ${DAYS.length * 3} stars. The whole coast knows Juno now.`, W / 2 - 50, 558, 13, C.text, { maxW: 540 });
    if (sceneT > 1 && (t % 1.2) < 0.85) txt(ctx, 'SPACE: back to the title (an encore tour keeps your upgrades)', W / 2 - 50, 579, 12, C.tomatoSh, { maxW: 540 });
  }

  function render(): void {
    switch (scene) {
      case 'title':
        renderTitle();
        break;
      case 'stops':
        renderStops();
        break;
      case 'recipes':
        renderRecipes();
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
      stopIndex,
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
