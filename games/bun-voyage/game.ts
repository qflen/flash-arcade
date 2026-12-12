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
  COL_W, H, W, drawChef, drawComp, drawCustomer, drawItem, drawTruck, paintScenery, panel, rrect, text,
  FONT,
} from './art';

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
const MENU_X = 740;
const MENU_Y = 196;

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
  let wall: HTMLCanvasElement | null = null;
  let titleBg: HTMLCanvasElement | null = null;
  const particles: Particle[] = [];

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
    scene = next;
    sceneT = 0;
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
    wall = paintWall(d);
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
      color: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'][Math.floor(Math.random() * 5)],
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
        sfx.tone({ freq: 240, duration: 0.03, type: 'triangle', volume: 0.06 });
        break;
      case 'start':
        sfx.tone({ freq: 330, slideTo: 520, duration: 0.08, type: 'triangle', volume: 0.15 });
        emit('puff', sx, COUNTER_Y - 30, 3, { color: 'rgba(255,255,255,0.8)' });
        break;
      case 'ready':
        sfx.tone({ freq: 1175, duration: 0.12, type: 'sine', volume: 0.12 });
        emit('spark', sx, COUNTER_Y - 40, 6, { color: '#ffe066', vy: -60 });
        break;
      case 'burnt':
        sfx.noise({ duration: 0.4, filterFreq: 1200, filterTo: 300, volume: 0.12 });
        emit('smoke', sx, COUNTER_Y - 40, 8, { color: 'rgba(60,60,60,0.7)' });
        say('Something burnt! Press SPACE there to scrape it off.');
        break;
      case 'take':
        sfx.tone({ freq: 520, slideTo: 780, duration: 0.07, type: 'square', volume: 0.1 });
        break;
      case 'add':
        sfx.tone({ freq: 700, slideTo: 900, duration: 0.06, type: 'square', volume: 0.1 });
        emit('spark', sx, COUNTER_Y - 30, 4, { color: '#9be564' });
        break;
      case 'scrape':
        sfx.noise({ duration: 0.15, filterFreq: 3000, volume: 0.1 });
        break;
      case 'bin':
        sfx.noise({ duration: 0.18, filterFreq: 500, volume: 0.15 });
        emit('puff', sx, COUNTER_Y - 20, 4, { color: 'rgba(120,120,120,0.6)' });
        break;
      case 'serve':
      case 'complete': {
        const x = spotX(e.spot!);
        serving = 0.3;
        sfx.sequence(e.type === 'complete' ? [784, 988, 1319] : [784, 1047], 0.06, { type: 'square', volume: 0.12 });
        emit('text', x, 150, 1, { text: `+${e.amount}`, color: '#ffd166', size: 26, vx: 0, vy: -50, life: 1.3, max: 1.3 });
        if (e.type === 'complete') emit('heart', x, 160, 5, { color: '#ff6b9a', vy: -70 });
        break;
      }
      case 'walkout':
        sfx.tone({ freq: 300, slideTo: 120, duration: 0.35, type: 'sawtooth', volume: 0.12 });
        emit('smoke', spotX(e.spot!), 150, 6, { color: 'rgba(90,60,60,0.6)' });
        shake = 0.25;
        break;
      case 'wrong':
        sfx.tone({ freq: 140, duration: 0.14, type: 'square', volume: 0.12 });
        say("That's not what they ordered!");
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

    switch (scene) {
      case 'title': {
        const menu = titleMenu();
        menuIndex = Math.min(menuIndex, menu.length - 1);
        const before = menuIndex;
        if (p1.wasPressed('up')) menuIndex = (menuIndex + menu.length - 1) % menu.length;
        if (p1.wasPressed('down')) menuIndex = (menuIndex + 1) % menu.length;
        if (menuIndex !== before) confirmNew = false;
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
        if (p1.wasPressed('action') && sceneT > 0.8) {
          if (scene === 'results' && day >= DAYS.length) setScene('won');
          else openShopOrIntro(save.day);
        }
        break;
      case 'shop': {
        const rows = shopRows(day);
        shopIndex = Math.min(shopIndex, rows.length - 1);
        if (p1.wasPressed('up')) shopIndex = (shopIndex + rows.length - 1) % rows.length;
        if (p1.wasPressed('down')) shopIndex = (shopIndex + 1) % rows.length;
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
        p.size += 18 * dt;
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
    for (let i = 0; i < n; i++) {
      const my = MENU_Y + i * 54;
      if (x > MENU_X - 170 && x < MENU_X + 170 && y > my - 30 && y < my + 16) return i;
    }
    return -1;
  };

  // ------------------------------------------------------------ render

  function paintWall(d: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = COUNTER_Y - WALL_Y;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f6e7cc';
    g.fillRect(0, 0, W, c.height);
    g.strokeStyle = 'rgba(160,120,80,0.18)';
    g.lineWidth = 1;
    for (let y = 0; y < c.height; y += 22) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      for (let x = (y / 22) % 2 ? 0 : 22; x < W; x += 44) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 22);
        g.stroke();
      }
    }
    const menu = Object.keys(DAYS[d - 1].menu).map((id) => DISHES[id as keyof typeof DISHES]);
    const boardH = 50;
    g.fillStyle = '#5b3a29';
    rrect(g, 6, 4, W - 12, boardH + 8, 8);
    g.fill();
    g.fillStyle = '#2f4a3a';
    rrect(g, 12, 8, W - 24, boardH, 6);
    g.fill();
    const cell = (W - 24) / menu.length;
    const makerOf = (k: string) => (k === 'fries' ? 'Fryer' : k === 'fizz' ? 'Fizz Tap' : 'Blender');
    menu.forEach((dish, i) => {
      const cx = 12 + cell * i + cell / 2;
      g.fillStyle = '#f1f1e6';
      g.textAlign = 'left';
      if (cell >= 150) {
        const size = Math.min(30, cell * 0.28);
        const left = cx - Math.min(cell / 2 - 6, 70);
        drawItem(g, dish.item, left + size / 2 + 2, 30, size);
        const tx = left + size + 10;
        g.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
        g.fillText(dish.name, tx, 26);
        if (dish.item.kind === 'bao') {
          ['bun' as const, ...dish.item.comps].forEach((p, k) => drawComp(g, p, tx + 6 + k * 16, 42, 13));
        } else {
          g.font = '11px "Trebuchet MS", Verdana, sans-serif';
          g.fillStyle = '#b7d3c2';
          g.fillText(makerOf(dish.item.kind), tx, 45);
        }
        return;
      }
      drawItem(g, dish.item, cx - cell / 2 + 20, 26, 22);
      if (dish.item.kind === 'bao') {
        ['bun' as const, ...dish.item.comps].forEach((p, k) => drawComp(g, p, cx - cell / 2 + 42 + k * 13, 24, 11));
      } else {
        g.font = '10px "Trebuchet MS", Verdana, sans-serif';
        g.fillStyle = '#b7d3c2';
        g.fillText(makerOf(dish.item.kind), cx - cell / 2 + 38, 28);
      }
      g.fillStyle = '#f1f1e6';
      g.textAlign = 'center';
      g.font = 'bold 10px "Trebuchet MS", Verdana, sans-serif';
      g.fillText(dish.name, cx, 51);
    });
    return c;
  }

  function drawStation(st: StationState, active: boolean): void {
    const x = st.col * COL_W;
    const cx = x + COL_W / 2;
    // face panel
    ctx.fillStyle = active ? '#38b8a9' : st.col % 2 ? '#2a9d8f' : '#279184';
    ctx.fillRect(x, FACE_Y, COL_W, FOOT_Y - FACE_Y);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x + COL_W - 2, FACE_Y, 2, FOOT_Y - FACE_Y);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    rrect(ctx, x + 8, FACE_Y + 44, COL_W - 16, 54, 8);
    ctx.stroke();
    if (st.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${st.flash * 1.4})`;
      ctx.fillRect(x, COUNTER_Y, COL_W, FOOT_Y - COUNTER_Y);
    }
    text(ctx, st.def.name, cx, FACE_Y + 30, 15, '#fff', { stroke: 'rgba(0,0,0,0.35)', strokeWidth: 3 });
    if (st.locked) {
      ctx.fillStyle = '#8d7b68';
      rrect(ctx, x + 6, COUNTER_Y - 38, COL_W - 12, 120, 10);
      ctx.fill();
      ctx.strokeStyle = '#6d5d4c';
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'Coming', cx, COUNTER_Y + 4, 13, '#f6e7cc');
      text(ctx, `Day ${st.def.unlock}`, cx, COUNTER_Y + 22, 15, '#fff');
      return;
    }
    // appliance + icon on the face
    const iy = FACE_Y + 71;
    switch (st.def.id) {
      case 'greens':
      case 'pickle':
      case 'chili':
      case 'choco': {
        ctx.fillStyle = '#e9eef2';
        ctx.beginPath();
        ctx.ellipse(cx, COUNTER_Y - 4, 34, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c9d3db';
        ctx.beginPath();
        ctx.ellipse(cx, COUNTER_Y - 4, 34, 12, 0, 0, Math.PI);
        ctx.fill();
        for (let k = 0; k < 5; k++) drawComp(ctx, st.def.comp!, cx - 18 + (k % 3) * 18, COUNTER_Y - 10 - (k > 2 ? 8 : 0), 18);
        drawComp(ctx, st.def.comp!, cx, iy, 26);
        break;
      }
      case 'bin':
        ctx.fillStyle = '#6c757d';
        rrect(ctx, cx - 22, COUNTER_Y - 36, 44, 44, 6);
        ctx.fill();
        ctx.fillStyle = '#495057';
        rrect(ctx, cx - 26, COUNTER_Y - 42, 52, 9, 4);
        ctx.fill();
        text(ctx, 'toss', cx, iy + 6, 14, '#e9f5f3', { weight: 'normal' });
        break;
      default:
        drawCooker(st, cx);
    }
    if (active) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(cx - 10, FACE_Y + 2);
      ctx.lineTo(cx + 10, FACE_Y + 2);
      ctx.lineTo(cx, FACE_Y + 12);
      ctx.fill();
    }
  }

  function drawCooker(st: StationState, cx: number): void {
    const id = st.def.id;
    const n = st.slots.length;
    const base = COUNTER_Y + 2;
    // body
    if (id === 'steamer') {
      ctx.fillStyle = '#c99a5b';
      rrect(ctx, cx - 42, base - 22, 84, 22, 6);
      ctx.fill();
    } else if (id === 'grill') {
      ctx.fillStyle = '#343a40';
      rrect(ctx, cx - 44, base - 16, 88, 16, 4);
      ctx.fill();
      ctx.strokeStyle = '#6c757d';
      ctx.lineWidth = 2;
      for (let k = -36; k <= 36; k += 9) {
        ctx.beginPath();
        ctx.moveTo(cx + k, base - 15);
        ctx.lineTo(cx + k, base - 2);
        ctx.stroke();
      }
    } else if (id === 'fryer') {
      ctx.fillStyle = '#adb5bd';
      rrect(ctx, cx - 42, base - 26, 84, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#e0a526';
      ctx.fillRect(cx - 36, base - 22, 72, 8);
    } else if (id === 'tap') {
      ctx.fillStyle = '#ced4da';
      rrect(ctx, cx - 40, base - 44, 80, 12, 5);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(cx, base - 38, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'blender') {
      ctx.fillStyle = '#495057';
      rrect(ctx, cx - 40, base - 12, 80, 12, 4);
      ctx.fill();
    }
    const icon = st.def.output!;
    const iy = FACE_Y + 71;
    const ringGap = n === 1 ? 0 : n === 2 ? 36 : 26;
    for (let i = 0; i < n; i++) {
      const rx = cx + (i - (n - 1) / 2) * ringGap;
      const sz = n === 3 ? 16 : 22;
      ctx.globalAlpha = st.slots[i] ? 1 : 0.55;
      if (icon === 'bun' || icon === 'patty') drawComp(ctx, icon, rx, iy, sz);
      else drawItem(ctx, { kind: icon, comps: [] }, rx, iy - 1, sz);
      ctx.globalAlpha = 1;
    }

    const gap = n === 1 ? 0 : n === 2 ? 34 : 28;
    st.slots.forEach((slot, i) => {
      const sx = cx + (i - (n - 1) / 2) * gap;
      const sy = base - 18;
      if (!slot) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 8, 11, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      const cook = st.def.cookTime ?? 1;
      const cooking = slot.state === 'cooking';
      const s = n === 3 ? 20 : 24;
      if (id === 'grill') {
        const k = cooking ? slot.t / cook : 1;
        ctx.fillStyle = slot.state === 'burnt' ? '#1c1c1c' : mix('#d98a8a', '#8a4b2a', k);
        ctx.beginPath();
        ctx.ellipse(sx, sy + 4, s * 0.5, s * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'steamer') {
        ctx.fillStyle = '#d8b07a';
        ctx.strokeStyle = '#9c7444';
        ctx.lineWidth = 2;
        rrect(ctx, sx - s * 0.6, sy - s * 0.5, s * 1.2, s * 0.85, 5);
        ctx.fill();
        ctx.stroke();
        if (!cooking) drawComp(ctx, 'bun', sx, sy - s * 0.3, s * 0.9);
        else if ((t * 4 + i) % 1 < 0.5) emitSteam(sx, sy - s * 0.6);
      } else if (id === 'fryer') {
        if (slot.state === 'burnt') {
          ctx.fillStyle = '#3a2a1a';
          ctx.fillRect(sx - 8, sy - 10, 16, 14);
        } else if (cooking) {
          ctx.strokeStyle = '#6c757d';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx - 9, sy - 6, 18, 12);
        } else drawItem(ctx, { kind: 'fries', comps: [] }, sx, sy - 6, s * 0.95);
      } else {
        const kind = id === 'tap' ? 'fizz' : 'shake';
        if (cooking) {
          ctx.globalAlpha = 0.45 + 0.55 * (slot.t / cook);
          drawItem(ctx, { kind, comps: [] }, sx, sy - 6, s * 0.95);
          ctx.globalAlpha = 1;
          if (id === 'tap') {
            ctx.fillStyle = '#ffe066';
            ctx.fillRect(sx - 1.5, base - 32, 3, 12);
          }
        } else drawItem(ctx, { kind, comps: [] }, sx, sy - 6, s * 0.95);
      }
      // progress ring / state badge on the station face
      const rx = cx + (i - (n - 1) / 2) * (n === 1 ? 0 : n === 2 ? 36 : 26);
      const ry = FACE_Y + 71;
      const rr = n === 3 ? 12 : 16;
      ctx.lineWidth = 4;
      if (cooking) {
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(rx, ry, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, slot.t / cook));
        ctx.stroke();
      } else if (slot.state === 'ready') {
        const burnIn = st.def.burnAfter !== undefined ? st.def.burnAfter - slot.t : Infinity;
        const danger = burnIn < 3;
        ctx.strokeStyle = danger ? ((t * 6) % 1 < 0.5 ? '#e63946' : '#ff9f1c') : '#06d6a0';
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.arc(rx + rr * 0.75, ry - rr * 0.75, 7, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, danger ? '!' : '✓', rx + rr * 0.75, ry - rr * 0.75 + 4, 10, '#fff');
      } else {
        ctx.strokeStyle = '#343a40';
        ctx.beginPath();
        ctx.arc(rx, ry, rr, 0, Math.PI * 2);
        ctx.stroke();
        text(ctx, '✕', rx, ry + 6, 18, '#ff6b6b', { stroke: '#343a40', strokeWidth: 3 });
        if ((t * 3 + i) % 1 < 0.1) emit('smoke', sx, sy - 10, 1, { color: 'rgba(50,50,50,0.5)' });
      }
    });
  }

  function emitSteam(x: number, y: number): void {
    if (Math.random() < 0.12) emit('puff', x, y, 1, { color: 'rgba(255,255,255,0.7)', size: 6, vy: -40 });
  }

  function drawBubble(c: NonNullable<Shift['customers'][number]>, x: number): void {
    if (c.phase === 'out') return;
    const n = c.want.length;
    const w = Math.max(70, n * 46 + 20);
    const y = OUTSIDE_Y + 12;
    const a = c.phase === 'in' ? Math.min(1, c.t / 0.6) : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    rrect(ctx, x - w / 2 + 3, y + 4, w, 74, 14);
    ctx.fill();
    ctx.fillStyle = '#fffdf7';
    rrect(ctx, x - w / 2, y, w, 74, 14);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 73);
    ctx.lineTo(x + 8, y + 73);
    ctx.lineTo(x, y + 86);
    ctx.fill();
    c.want.forEach((item, i) => drawItem(ctx, item, x - ((n - 1) * 46) / 2 + i * 46, y + 34, 34));
    const frac = Math.max(0, c.patience / c.maxPatience);
    ctx.fillStyle = '#e9ecef';
    rrect(ctx, x - w / 2 + 10, y + 58, w - 20, 9, 4);
    ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#06d6a0' : frac > 0.25 ? '#ffd166' : (t * 5) % 1 < 0.5 ? '#ef476f' : '#ff8fa3';
    rrect(ctx, x - w / 2 + 10, y + 58, (w - 20) * frac, 9, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function renderPlay(): void {
    const s = shift!;
    const cfg = s.cfg;
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 8 * shake * 4, 0);
    // outside
    if (scenery) ctx.drawImage(scenery, 0, OUTSIDE_Y);
    if (cfg.scenery === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 50; i++) {
        const fx = (i * 197 + Math.sin(t + i) * 20) % W;
        const fy = OUTSIDE_Y + ((i * 53 + t * (30 + (i % 5) * 8)) % OUTSIDE_H);
        ctx.fillRect(fx, fy, 3, 3);
      }
    } else if (cfg.scenery === 'fest' || cfg.scenery === 'night') {
      for (let k = 0; k < 2; k++) {
        const cyc = (t * 0.5 + k * 0.5) % 1;
        const fx = 200 + k * 520 + Math.sin(Math.floor(t * 0.5 + k * 0.5) * 7.3) * 80;
        const fy = OUTSIDE_Y + 60;
        if (cyc < 0.6) {
          ctx.fillStyle = ['#ffd166', '#ef476f', '#4cc9f0'][(Math.floor(t * 0.5) + k) % 3];
          for (let j = 0; j < 12; j++) {
            const a = (j / 12) * Math.PI * 2;
            const r = cyc * 90;
            ctx.globalAlpha = 1 - cyc / 0.6;
            ctx.fillRect(fx + Math.cos(a) * r, fy + Math.sin(a) * r, 4, 4);
          }
          ctx.globalAlpha = 1;
        }
      }
    }
    for (const c of s.customers) if (c) drawCustomer(ctx, c, spotX(c.spot), LEDGE_Y + 14, t);
    for (const c of s.customers) if (c) drawBubble(c, spotX(c.spot));
    // awning underside
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = i % 2 ? '#fff1d6' : '#e76f51';
      ctx.beginPath();
      ctx.moveTo(i * 32, OUTSIDE_Y - 2);
      ctx.lineTo(i * 32 + 32, OUTSIDE_Y - 2);
      ctx.lineTo(i * 32 + 32, OUTSIDE_Y + 4);
      ctx.arc(i * 32 + 16, OUTSIDE_Y + 4, 16, 0, Math.PI);
      ctx.fill();
    }
    // ledge
    const spot = Shift.spotOf(s.col);
    ctx.fillStyle = '#b5835a';
    ctx.fillRect(0, LEDGE_Y, W, WALL_Y - LEDGE_Y);
    ctx.fillStyle = '#d4a373';
    ctx.fillRect(0, LEDGE_Y, W, 12);
    const target = s.customers[spot];
    const match = target && target.phase === 'wait' && s.hands.some((h) => target.want.some((w) => itemKey(w) === itemKey(h)));
    ctx.fillStyle = match ? `rgba(255,209,102,${0.55 + Math.sin(t * 8) * 0.25})` : 'rgba(255,255,255,0.22)';
    ctx.fillRect(spot * COL_W * 2 + 6, LEDGE_Y + 2, COL_W * 2 - 12, 8);
    if (match) text(ctx, '↑ serve', spotX(spot), LEDGE_Y + 26, 14, '#5b3a29');
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, WALL_Y - 3, W, 3);
    // inside
    if (wall) ctx.drawImage(wall, 0, WALL_Y);
    const cx = colX(visCol);
    drawChef(ctx, cx, CHEF_Y, t, { hop, serving, facing });
    // counter
    ctx.fillStyle = '#dfe6ec';
    ctx.fillRect(0, COUNTER_Y, W, FACE_Y - COUNTER_Y);
    ctx.fillStyle = '#b8c4ce';
    ctx.fillRect(0, FACE_Y - 4, W, 4);
    s.stations.forEach((st) => drawStation(st, st.col === s.col));
    // held items
    s.hands.forEach((item, i) => {
      const hx = cx + (i === 0 ? 50 : -50);
      const hy = CHEF_Y - 28 + Math.sin(t * 5 + i) * 2;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(hx, hy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5b3a29';
      ctx.lineWidth = 2;
      ctx.stroke();
      drawItem(ctx, item, hx, hy, 32);
    });
    if (s.capacity > s.hands.length && s.hands.length > 0) {
      ctx.strokeStyle = 'rgba(91,58,41,0.4)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx - 50, CHEF_Y - 28, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // footer
    ctx.fillStyle = '#3d2a20';
    ctx.fillRect(0, FOOT_Y, W, H - FOOT_Y);
    text(ctx, '← → walk     SPACE use station     ↑ hand food to the guest above you     P pause     M sound', W / 2, FOOT_Y + 15, 12, '#f6e7cc', { weight: 'normal' });
    ctx.restore();
    drawHud(s);
  }

  function drawHud(s: Shift): void {
    ctx.fillStyle = '#3d2a20';
    ctx.fillRect(0, 0, W, OUTSIDE_Y - 2);
    text(ctx, `Day ${s.day}`, 14, 27, 20, '#ffd166', { align: 'left' });
    text(ctx, s.cfg.name, 86, 27, 17, '#f6e7cc', { align: 'left', weight: 'normal' });
    // clock
    const left = Math.max(0, Math.ceil(s.time));
    const label = s.open ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Closing';
    const frac = Math.max(0, s.time / s.cfg.duration);
    ctx.fillStyle = '#5b3a29';
    rrect(ctx, W / 2 - 80, 8, 160, 22, 11);
    ctx.fill();
    ctx.fillStyle = s.open ? (frac < 0.2 ? '#ef476f' : '#e9c46a') : '#8d99ae';
    rrect(ctx, W / 2 - 80, 8, 160 * (s.open ? frac : 1), 22, 11);
    ctx.fill();
    text(ctx, label, W / 2, 25, 15, '#2b1a12');
    // coins vs goal
    const g = s.cfg.goal;
    const gx = W - 250;
    ctx.fillStyle = '#5b3a29';
    rrect(ctx, gx, 8, 236, 22, 11);
    ctx.fill();
    const prog = Math.min(1, s.earned / (g * 1.6));
    ctx.fillStyle = s.earned >= g ? '#06d6a0' : '#f4a261';
    rrect(ctx, gx, 8, 236 * prog, 22, 11);
    ctx.fill();
    for (const [k, m] of [[1, 1], [2, 1.3], [3, 1.6]] as const) {
      const sxp = gx + 236 * (m / 1.6);
      drawStar(sxp - (k === 3 ? 12 : 0), 19, 8, s.earned >= Math.round(g * m));
    }
    coin(gx - 16, 19, 10);
    text(ctx, `${s.earned} / ${g}`, gx + 70, 25, 15, '#fff', { stroke: '#2b1a12', strokeWidth: 3 });
    if (toast && scene === 'playing') {
      ctx.globalAlpha = Math.min(1, toast.t * 2);
      ctx.fillStyle = 'rgba(43,26,18,0.85)';
      ctx.font = `bold 16px "Trebuchet MS", Verdana, sans-serif`;
      const tw = ctx.measureText(toast.text).width + 30;
      rrect(ctx, W / 2 - tw / 2, 214, tw, 30, 15);
      ctx.fill();
      text(ctx, toast.text, W / 2, 235, 16, '#ffd166');
      ctx.globalAlpha = 1;
    }
  }

  function coin(x: number, y: number, r: number): void {
    ctx.fillStyle = '#f9c74f';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c78f16';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#c78f16';
    ctx.fillRect(x - r * 0.15, y - r * 0.5, r * 0.3, r);
  }

  function drawStar(x: number, y: number, r: number, on: boolean): void {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = on ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = on ? '#b5651d' : 'rgba(0,0,0,0.3)';
    ctx.lineWidth = Math.max(1.5, r / 6);
    ctx.stroke();
  }

  function renderParticles(): void {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      if (p.kind === 'text') {
        text(ctx, p.text!, p.x, p.y, p.size, p.color, { stroke: '#5b3a29', strokeWidth: 4 });
      } else if (p.kind === 'heart') {
        ctx.fillStyle = p.color;
        const s = p.size * 0.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + s);
        ctx.bezierCurveTo(p.x - s * 2, p.y - s * 0.5, p.x - s * 0.6, p.y - s * 1.8, p.x, p.y - s * 0.6);
        ctx.bezierCurveTo(p.x + s * 0.6, p.y - s * 1.8, p.x + s * 2, p.y - s * 0.5, p.x, p.y + s);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 8);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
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

  function paintTitleBg(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#ff9a76');
    sky.addColorStop(0.45, '#ffd29d');
    sky.addColorStop(1, '#fff1d6');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.arc(760, 250, 110, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff4c2';
    g.beginPath();
    g.arc(760, 250, 76, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  function renderTitle(): void {
    if (!titleBg) titleBg = paintTitleBg();
    ctx.drawImage(titleBg, 0, 0);
    // parallax hills
    const layers: [string, number, number, number][] = [
      ['#e8a07c', 360, 60, 8],
      ['#c9785f', 400, 50, 20],
      ['#2a9d8f', 440, 40, 45],
    ];
    for (const [color, base, amp, speed] of layers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      const off = t * speed;
      for (let x = 0; x <= W; x += 10) {
        const wx = x + off;
        ctx.lineTo(x, base - amp * (0.5 + 0.35 * Math.sin(wx / 130 + base) + 0.15 * Math.sin(wx / 47 + base * 2)));
      }
      ctx.lineTo(W, H);
      ctx.fill();
    }
    // palms / posts sliding by
    for (let i = 0; i < 5; i++) {
      const px = ((i * 260 - t * 90) % (W + 260) + W + 260) % (W + 260) - 130;
      ctx.fillStyle = '#5b3a29';
      ctx.fillRect(px - 4, 380, 8, 90);
      ctx.fillStyle = '#21867a';
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI + (k / 4) * Math.PI;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(a) * 26, 380 + Math.sin(a) * 10, 30, 9, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // road
    ctx.fillStyle = '#495057';
    ctx.fillRect(0, 470, W, 130);
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(0, 470, W, 8);
    ctx.fillStyle = '#ffd166';
    for (let x = -((t * 300) % 120); x < W; x += 120) ctx.fillRect(x, 540, 60, 8);
    drawTruck(ctx, 290, 300, t, true);

    // logo
    ctx.save();
    ctx.translate(W / 2 + 130, 96);
    ctx.rotate(-0.04 + Math.sin(t * 1.5) * 0.015);
    ctx.font = `900 80px ${FONT}`;
    const wBun = ctx.measureText('BUN ').width;
    const wAll = wBun + ctx.measureText('VOYAGE').width;
    text(ctx, 'BUN', -wAll / 2, 10, 80, '#fff1d6', { align: 'left', stroke: '#5b3a29', strokeWidth: 14, weight: '900' });
    text(ctx, 'VOYAGE', -wAll / 2 + wBun, 10, 80, '#e76f51', { align: 'left', stroke: '#5b3a29', strokeWidth: 14, weight: '900' });
    text(ctx, 'a 12-day food-truck cooking tour', 0, 52, 21, '#5b3a29', { weight: 'bold' });
    ctx.restore();

    // menu
    const menu = titleMenu();
    menu.forEach((item, i) => {
      const y = MENU_Y + i * 54;
      const sel = i === menuIndex;
      ctx.fillStyle = sel ? '#ffd166' : 'rgba(255,241,214,0.92)';
      rrect(ctx, MENU_X - 170, y - 30, 340, 44, 22);
      ctx.fill();
      ctx.strokeStyle = '#5b3a29';
      ctx.lineWidth = sel ? 4 : 2;
      ctx.stroke();
      text(ctx, (sel ? '▶ ' : '') + item.label, MENU_X, y, 22, '#5b3a29');
    });
    const blink = (t % 1.2) < 0.85;
    if (blink) text(ctx, 'Press SPACE to start', MENU_X, MENU_Y + menu.length * 54 - 4, 17, '#fff1d6', { stroke: '#2b1a12', strokeWidth: 4 });
    if (save.career > 0) {
      const total = save.stars.reduce((a, b) => a + (b ?? 0), 0);
      text(ctx, `★ ${total} / ${DAYS.length * 3}   ·   coins earned ${save.career}`, 20, 590, 14, '#fff1d6', { align: 'left', stroke: '#2b1a12', strokeWidth: 4 });
    }
    text(ctx, sfx.isMuted ? 'M: sound off' : 'M: sound on', W - 16, 590, 13, '#fff1d6', { align: 'right', stroke: '#2b1a12', strokeWidth: 4 });
  }

  function renderIntro(): void {
    renderPlay();
    ctx.fillStyle = 'rgba(30,18,12,0.55)';
    ctx.fillRect(0, 0, W, H);
    const s = shift!;
    const fresh = newOnDay(day);
    const pw = 600;
    const ph = 236 + (fresh.dishes.length ? 30 + Math.min(3, fresh.dishes.length) * 46 : 70) + (day === 1 ? 60 : 0);
    const px = W / 2 - pw / 2;
    const py = H / 2 - ph / 2 - 6;
    panel(ctx, px, py, pw, ph);
    text(ctx, `DAY ${day} OF ${DAYS.length}`, W / 2, py + 40, 18, '#e76f51');
    text(ctx, s.cfg.name, W / 2, py + 82, 38, '#5b3a29');
    const goalText = `Earn ${s.cfg.goal} coins before closing time`;
    ctx.font = `normal 18px ${FONT}`;
    coin(W / 2 - ctx.measureText(goalText).width / 2 - 6, py + 112, 11);
    text(ctx, goalText, W / 2 + 10, py + 118, 18, '#5b3a29', { weight: 'normal' });
    let y = py + 160;
    if (fresh.dishes.length) {
      text(ctx, day === 1 ? 'ON THE MENU' : 'NEW ON THE MENU', W / 2, y, 15, '#2a9d8f');
      y += 14;
      fresh.dishes.slice(0, 3).forEach((dish, i) => {
        const ry = y + 26 + i * 46;
        drawItem(ctx, dish.item, px + 70, ry, 34);
        text(ctx, dish.name, px + 104, ry - 2, 18, '#5b3a29', { align: 'left' });
        text(ctx, dish.recipe, px + 104, ry + 17, 14, '#7a5a48', { align: 'left', weight: 'normal' });
      });
      y += 30 + Math.min(3, fresh.dishes.length) * 46;
    } else {
      text(ctx, 'Same menu, hungrier crowd. Keep the grill moving!', W / 2, y + 30, 16, '#5b3a29', { weight: 'normal' });
      y += 70;
    }
    if (day === 1) {
      text(ctx, '← → walk  ·  SPACE start / take / add  ·  ↑ serve the guest above you', W / 2, y + 6, 14, '#5b3a29', { weight: 'normal' });
      text(ctx, 'Steam a bun, grab a patty from the grill, top it, then hand it over.', W / 2, y + 28, 14, '#5b3a29', { weight: 'normal' });
    }
    if ((t % 1.2) < 0.85) text(ctx, 'Press SPACE to open the hatch', W / 2, py + ph - 22, 20, '#e76f51');
  }

  function renderResults(passed: boolean): void {
    renderPlay();
    ctx.fillStyle = 'rgba(30,18,12,0.6)';
    ctx.fillRect(0, 0, W, H);
    const s = shift!;
    const pw = 540;
    const ph = 380;
    const px = W / 2 - pw / 2;
    const py = H / 2 - ph / 2;
    panel(ctx, px, py, pw, ph, passed ? '#fff7e8' : '#f6e7e2');
    text(ctx, passed ? 'Hatch closed. Great shift!' : 'Not quite enough coins...', W / 2, py + 52, 30, passed ? '#2a9d8f' : '#c44536');
    for (let i = 0; i < 3; i++) {
      const pop = Math.min(1, Math.max(0, (sceneT - 0.25 - i * 0.25) * 4));
      const on = i < lastStars;
      drawStar(W / 2 - 70 + i * 70, py + 112, 26 * (on ? 0.6 + 0.4 * pop : 1), on && pop > 0);
    }
    const rows: [string, string][] = [
      ['Coins earned', `${lastEarned}  (goal ${s.cfg.goal})`],
      ['Dishes served', String(s.served)],
      ['Guests who walked out', String(s.walkouts)],
      ['Coins in the tip jar', String(save.wallet)],
    ];
    rows.forEach(([k, v], i) => {
      const ry = py + 180 + i * 32;
      text(ctx, k, px + 70, ry, 18, '#7a5a48', { align: 'left', weight: 'normal' });
      text(ctx, v, px + pw - 70, ry, 18, '#5b3a29', { align: 'right' });
    });
    const msg = passed
      ? day >= DAYS.length ? 'That was the last stop. Press SPACE!' : 'Press SPACE to visit the upgrade shop'
      : 'You keep your tips. Press SPACE to upgrade and retry';
    if (sceneT > 0.8 && (t % 1.2) < 0.85) text(ctx, msg, W / 2, py + ph - 26, 18, '#e76f51');
  }

  const SHOP_TOP = 112;
  const SHOP_ROW = 40;

  function renderShop(): void {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a9d8f');
    g.addColorStop(1, '#1d6f66');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -H; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 20, 0);
      ctx.lineTo(x + 20 + H, H);
      ctx.lineTo(x + H, H);
      ctx.fill();
    }
    text(ctx, 'Truck Upgrades', W / 2, 54, 40, '#fff1d6', { stroke: '#18524b', strokeWidth: 8, weight: '900' });
    const jar = `${save.wallet} coins in the tip jar`;
    ctx.font = `bold 18px ${FONT}`;
    const jw = ctx.measureText(jar).width;
    coin(W / 2 - jw / 2 - 4, 84, 10);
    text(ctx, jar, W / 2 + 12, 90, 18, '#ffd166', { weight: 'bold' });
    drawChef(ctx, 90, 120, t, { hop: 0, serving: 0, facing: 1 });
    const rows = shopRows(day);
    rows.forEach((row, i) => {
      const y = SHOP_TOP + i * SHOP_ROW;
      const sel = i === shopIndex;
      const x0 = 150;
      const w = W - 300;
      ctx.fillStyle = sel ? '#ffd166' : 'rgba(255,241,214,0.92)';
      rrect(ctx, x0, y + 3, w, SHOP_ROW - 6, 10);
      ctx.fill();
      if (sel) {
        ctx.strokeStyle = '#5b3a29';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (row.kind === 'start') {
        text(ctx, `▶  Start Day ${day}: ${DAYS[day - 1].name}`, W / 2, y + 27, 19, '#5b3a29');
        return;
      }
      const def = row.def;
      const lv = save.upgrades[def.id] ?? 0;
      const maxed = lv >= def.costs.length;
      text(ctx, def.name, x0 + 16, y + 26, 17, '#5b3a29', { align: 'left' });
      text(ctx, def.desc, x0 + 170, y + 26, 14, '#7a5a48', { align: 'left', weight: 'normal' });
      for (let k = 0; k < def.costs.length; k++) {
        ctx.fillStyle = k < lv ? '#2a9d8f' : 'rgba(91,58,41,0.2)';
        ctx.beginPath();
        ctx.arc(x0 + w - 130 + k * 16, y + 20, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (maxed) text(ctx, 'MAX', x0 + w - 18, y + 26, 16, '#2a9d8f', { align: 'right' });
      else {
        const cost = def.costs[lv];
        coin(x0 + w - 70, y + 20, 8);
        text(ctx, String(cost), x0 + w - 18, y + 26, 17, save.wallet >= cost ? '#2b7a3d' : '#b04a3a', { align: 'right' });
      }
    });
    text(ctx, '↑ ↓ choose   ·   SPACE buy / start', W / 2, H - 14, 15, '#fff1d6', { weight: 'normal' });
    if (toast) {
      ctx.globalAlpha = Math.min(1, toast.t * 2);
      text(ctx, toast.text, W - 120, 84, 16, '#fff', { stroke: '#18524b', strokeWidth: 4 });
      ctx.globalAlpha = 1;
    }
  }

  function renderWon(): void {
    renderTitleBgOnly();
    drawTruck(ctx, 360, 330, t, true);
    panel(ctx, W / 2 - 300, 40, 600, 170);
    text(ctx, 'Tour complete!', W / 2, 98, 46, '#e76f51', { weight: '900' });
    const total = save.stars.reduce((a, b) => a + (b ?? 0), 0);
    text(ctx, `Twelve towns, ${save.career} coins, ${total} of ${DAYS.length * 3} stars.`, W / 2, 138, 19, '#5b3a29', { weight: 'normal' });
    text(ctx, 'Juno and the truck are the talk of the coast.', W / 2, 166, 17, '#7a5a48', { weight: 'normal' });
    if (sceneT > 1 && (t % 1.2) < 0.85) text(ctx, 'Press SPACE to return to the title', W / 2, 192, 15, '#2a9d8f');
  }

  function renderTitleBgOnly(): void {
    if (!titleBg) titleBg = paintTitleBg();
    ctx.drawImage(titleBg, 0, 0);
    ctx.fillStyle = '#2a9d8f';
    ctx.fillRect(0, 440, W, 30);
    ctx.fillStyle = '#495057';
    ctx.fillRect(0, 470, W, 130);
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
        renderPlay();
        ctx.fillStyle = 'rgba(30,18,12,0.6)';
        ctx.fillRect(0, 0, W, H);
        text(ctx, 'Paused', W / 2, H / 2 - 10, 48, '#fff1d6', { weight: '900' });
        text(ctx, 'SPACE or P to resume   ·   Q to quit to the title', W / 2, H / 2 + 30, 18, '#fff1d6', { weight: 'normal' });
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
    canvas.remove();
  };
}

function mix(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - k) + ((pb >> shift) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}

