import { Keyboard } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { ITEMS, findCombo, type ItemId } from './items';
import type { Api, Hotspot, Rect, RoomDef, RoomState, Sfx } from './types';
import { SANS, SERIF, gear, glow, rng, rr, vignette, wrap } from './art';
import { workshop } from './room-workshop';
import { parlour } from './room-parlour';
import { starroom } from './room-starroom';

const SLUG = 'thistlewicks-tower';
const TITLE = "Thistlewick's Tower";
const W = 960;
const H = 600;
const SCENE_H = 440;
const INV_Y = 494;
const SLOT = { x: 14, y: 504, w: 80, h: 84, gap: 8, count: 8 };
const ROOMS: RoomDef[] = [workshop, parlour, starroom];
const POINTS_PER_STEP = 100;
const ROOM_BONUS = 250;

type Scene = 'title' | 'story' | 'playing' | 'roomDone' | 'won';

interface Save {
  /** Highest room the player may start from (1-3). */
  unlocked: number;
  /** Score carried into each room, so a resumed room starts with the right total. */
  roomScore: number[];
  cleared: boolean;
  best: number;
}

interface Spot extends Rect {
  id: string;
  label: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', TITLE);
  el.append(canvas);
  canvas.focus();
  const g = canvas.getContext('2d')!;

  const keys = new Keyboard();
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, roomScore: [0, 0, 0], cleared: false, best: 0 });
  let save = store.load();

  let scene: Scene = 'title';
  let roomIdx = 0;
  let rs: RoomState = freshRoom(0);
  let score = 0;
  let hintsUsed = 0;
  let held: ItemId | null = null;
  let message = '';
  let messageAt = -10;
  let actions = 0;
  let t = 0;
  let fade = 0;
  let completeAt = -1;
  let mouse = { x: -1, y: -1, inside: false };
  let keyboardMode = false;
  let focusId: string | null = null;
  let cursor = '';
  const sparks: Spark[] = [];

  function room(): RoomDef {
    return ROOMS[roomIdx];
  }

  function freshRoom(i: number): RoomState {
    const init = ROOMS[i].initial();
    return { flags: init.flags, nums: init.nums, since: {}, view: 'main', inv: [] };
  }

  function play(kind: Sfx | 'combine' | 'win' | 'select' | 'whoosh'): void {
    switch (kind) {
      case 'click':
      case 'select':
        sfx.tone({ freq: 660, duration: 0.05, type: 'triangle', volume: 0.15 });
        break;
      case 'pickup':
        sfx.sequence([660, 880, 1320], 0.06, { type: 'triangle', volume: 0.18 });
        break;
      case 'combine':
        sfx.sequence([523, 659, 784, 1047], 0.07, { type: 'sine', volume: 0.2 });
        break;
      case 'fail':
        sfx.tone({ freq: 180, slideTo: 120, duration: 0.18, type: 'square', volume: 0.08 });
        break;
      case 'unlock':
        sfx.noise({ duration: 0.08, filterFreq: 1800, volume: 0.25 });
        sfx.tone({ freq: 140, duration: 0.12, type: 'square', volume: 0.12, delay: 0.08 });
        sfx.sequence([392, 523, 784], 0.08, { type: 'triangle', volume: 0.16 });
        break;
      case 'tick':
        sfx.noise({ duration: 0.03, filterFreq: 4000, volume: 0.2 });
        break;
      case 'dial':
        sfx.noise({ duration: 0.04, filterFreq: 2500, volume: 0.18 });
        sfx.tone({ freq: 900, duration: 0.03, type: 'square', volume: 0.05 });
        break;
      case 'cuckoo':
        for (let i = 0; i < 4; i++) {
          sfx.tone({ freq: 784, duration: 0.14, type: 'sine', volume: 0.22, delay: i * 0.36 });
          sfx.tone({ freq: 622, duration: 0.18, type: 'sine', volume: 0.22, delay: i * 0.36 + 0.16 });
        }
        break;
      case 'bell':
        sfx.tone({ freq: 196, duration: 1.6, type: 'sine', volume: 0.3, release: 1.5 });
        sfx.tone({ freq: 392 * 1.19, duration: 1.2, type: 'sine', volume: 0.1, release: 1.1 });
        break;
      case 'scrape':
        sfx.noise({ duration: 0.3, filterFreq: 900, filterTo: 300, volume: 0.2 });
        break;
      case 'match':
        sfx.noise({ duration: 0.25, filterFreq: 5000, filterTo: 800, volume: 0.18 });
        break;
      case 'whoosh':
        sfx.noise({ duration: 0.4, filterFreq: 300, filterTo: 2000, volume: 0.12 });
        break;
      case 'win':
        sfx.sequence([523, 659, 784, 1047, 0, 784, 1047, 1319], 0.12, { type: 'triangle', volume: 0.2 });
        break;
    }
  }

  function say(text: string): void {
    message = text;
    messageAt = t;
  }

  function burst(x: number, y: number, color = '255,220,140'): void {
    const r = rng(Math.floor(t * 1000) + 1);
    for (let i = 0; i < 18; i++) {
      const a = r() * Math.PI * 2;
      const v = 40 + r() * 120;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.6 + r() * 0.5, color });
    }
  }

  function slotRect(i: number): Rect {
    return { x: SLOT.x + i * (SLOT.w + SLOT.gap), y: SLOT.y, w: SLOT.w, h: SLOT.h };
  }

  const api: Api = {
    get s() {
      return rs;
    },
    get now() {
      return t;
    },
    say,
    give(item) {
      if (!rs.inv.includes(item)) rs.inv.push(item);
      play('pickup');
      const r = slotRect(rs.inv.indexOf(item));
      burst(r.x + r.w / 2, r.y + r.h / 2);
    },
    remove(item) {
      rs.inv = rs.inv.filter((i) => i !== item);
      if (held === item) held = null;
    },
    solve(flag) {
      if (rs.flags[flag]) return false;
      rs.flags[flag] = true;
      rs.since[flag] = t;
      score += POINTS_PER_STEP;
      return true;
    },
    sfx: (k) => play(k),
    goto(view) {
      rs.view = view;
      fade = 0.5;
      focusId = null;
    },
    complete() {
      if (completeAt < 0) completeAt = t + 1.1;
      burst(480, 220, '255,240,180');
    },
  };

  function labelOf(h: Hotspot): string {
    return typeof h.label === 'function' ? h.label(rs) : h.label;
  }

  /** Every clickable thing in the current scene, in keyboard order. */
  function spots(): Spot[] {
    switch (scene) {
      case 'title': {
        const list: Spot[] = [{ id: 'new', x: 380, y: 318, w: 200, h: 46, label: 'New game' }];
        if (save.unlocked > 1) list.push({ id: 'continue', x: 380, y: 374, w: 200, h: 46, label: `Continue: Room ${save.unlocked}` });
        for (let i = 0; i < save.unlocked && save.unlocked > 1; i++) {
          const n = save.unlocked;
          list.push({ id: `room-${i + 1}`, x: 480 - (n * 132 - 12) / 2 + i * 132, y: 446, w: 120, h: 34, label: ROOMS[i].name });
        }
        return list;
      }
      case 'story':
        return [{ id: 'begin', x: 0, y: 0, w: W, h: H, label: 'Begin' }];
      case 'roomDone':
        return [{ id: 'next', x: 0, y: 0, w: W, h: H, label: 'Continue' }];
      case 'won':
        return [{ id: 'again', x: 380, y: 528, w: 200, h: 46, label: 'Back to title' }];
      case 'playing': {
        const view = room().views[rs.view] ?? [];
        const list: Spot[] = view.filter((h) => !h.when || h.when(rs)).map((h) => ({ id: h.id, x: h.x, y: h.y, w: h.w, h: h.h, label: labelOf(h) }));
        if (rs.view !== 'main') list.push({ id: 'back', x: 400, y: 388, w: 160, h: 34, label: 'Step back' });
        rs.inv.forEach((item, i) => list.push({ id: `inv:${item}`, ...slotRect(i), label: ITEMS[item].name }));
        list.push({ id: 'hint', x: 738, y: SLOT.y, w: 98, h: SLOT.h, label: 'Hint' });
        list.push({ id: 'mute', x: 846, y: SLOT.y, w: 100, h: SLOT.h, label: sfx.isMuted ? 'Sound off' : 'Sound on' });
        return list;
      }
    }
  }

  function spotAt(x: number, y: number): Spot | null {
    const list = spots();
    // later entries are drawn on top, so they win
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return s;
    }
    return null;
  }

  function startRoom(i: number, carriedScore: number): void {
    roomIdx = i;
    rs = freshRoom(i);
    score = carriedScore;
    held = null;
    completeAt = -1;
    message = '';
    focusId = null;
    scene = 'story';
    fade = 1;
    save.roomScore[i] = carriedScore;
    save.unlocked = Math.max(save.unlocked, i + 1);
    store.save(save);
    play('whoosh');
  }

  function finishRoom(): void {
    score += ROOM_BONUS;
    completeAt = -1;
    held = null;
    focusId = null;
    fade = 1;
    if (roomIdx === ROOMS.length - 1) {
      scene = 'won';
      save.cleared = true;
      save.best = Math.max(save.best, score);
      play('win');
    } else {
      scene = 'roomDone';
      save.unlocked = Math.max(save.unlocked, roomIdx + 2);
      save.roomScore[roomIdx + 1] = score;
      play('combine');
    }
    store.save(save);
  }

  const failLines = [
    "That doesn't seem to do anything.",
    "No, I don't think that goes there.",
    "That won't help here.",
    "Hmm. The master wouldn't have done it that way.",
  ];

  function activate(id: string): void {
    actions++;
    switch (scene) {
      case 'title':
        hintsUsed = 0;
        if (id === 'new') startRoom(0, 0);
        else if (id === 'continue') startRoom(save.unlocked - 1, save.roomScore[save.unlocked - 1] ?? 0);
        else if (id.startsWith('room-')) {
          const i = Number(id.slice(5)) - 1;
          startRoom(i, save.roomScore[i] ?? 0);
        }
        return;
      case 'story':
        scene = 'playing';
        fade = 0.8;
        say(roomIdx === 0 ? 'Right. The stair door is locked. Let\'s see what the master left lying about.' : `${room().name}. Let's have a look around.`);
        play('click');
        return;
      case 'roomDone':
        startRoom(roomIdx + 1, score);
        return;
      case 'won':
        scene = 'title';
        fade = 1;
        save = store.load();
        play('click');
        return;
      case 'playing':
        break;
    }
    if (completeAt >= 0) return;
    if (id === 'back') {
      api.goto('main');
      play('click');
      return;
    }
    if (id === 'hint') {
      const hint = room().hints.find((h) => !h.done(rs));
      hintsUsed++;
      say(`Hint: ${hint?.text ?? 'Look around.'}`);
      play('select');
      return;
    }
    if (id === 'mute') {
      sfx.toggleMuted();
      return;
    }
    if (id.startsWith('inv:')) {
      const item = id.slice(4) as ItemId;
      if (!held) {
        held = item;
        say(`${ITEMS[item].name}. ${ITEMS[item].desc}`);
        play('select');
      } else if (held === item) {
        held = null;
        play('click');
      } else {
        const combo = findCombo(held, item);
        if (combo) {
          api.remove(combo.a);
          api.remove(combo.b);
          held = null;
          api.solve(`combo:${combo.out}`);
          rs.inv.push(combo.out);
          const r = slotRect(rs.inv.length - 1);
          burst(r.x + r.w / 2, r.y + r.h / 2, '180,230,255');
          play('combine');
          say(combo.text);
        } else {
          say(`The ${ITEMS[held].name.toLowerCase()} and the ${ITEMS[item].name.toLowerCase()} don't go together.`);
          held = null;
          play('fail');
        }
      }
      return;
    }
    const using = held;
    const handled = room().interact(api, id, using);
    if (!handled) {
      if (using) {
        say(failLines[actions % failLines.length]);
        play('fail');
      }
    } else if (!using) play('click');
    if (using) held = null;
  }

  function defaultAction(): string | null {
    switch (scene) {
      case 'title':
        return save.unlocked > 1 ? 'continue' : 'new';
      case 'story':
        return 'begin';
      case 'roomDone':
        return 'next';
      case 'won':
        return 'again';
      case 'playing':
        return null;
    }
  }

  function moveFocus(dir: number): void {
    const list = spots();
    if (list.length === 0) return;
    keyboardMode = true;
    const i = list.findIndex((s) => s.id === focusId);
    const next = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
    focusId = list[next].id;
  }

  // --- pointer input -------------------------------------------------------
  const toCanvas = (e: PointerEvent | MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };
  const onMove = (e: PointerEvent) => {
    const p = toCanvas(e);
    if (Math.abs(p.x - mouse.x) + Math.abs(p.y - mouse.y) > 2) keyboardMode = false;
    mouse = { ...p, inside: true };
  };
  const onLeave = () => {
    mouse.inside = false;
  };
  const onDown = (e: PointerEvent) => {
    canvas.focus();
    const p = toCanvas(e);
    mouse = { ...p, inside: true };
    keyboardMode = false;
    if (e.button === 2) {
      if (held) held = null;
      else if (scene === 'playing' && rs.view !== 'main') activate('back');
      return;
    }
    if (e.button !== 0) return;
    const s = spotAt(p.x, p.y);
    if (s) activate(s.id);
    else if (scene === 'playing' && held) held = null;
  };
  const onContext = (e: Event) => e.preventDefault();
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('contextmenu', onContext);

  // --- update ----------------------------------------------------------------
  function update(dt: number): void {
    t += dt;
    fade = Math.max(0, fade - dt * 2.5);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      p.life -= dt;
      if (p.life <= 0) sparks.splice(i, 1);
    }
    if (completeAt >= 0 && t >= completeAt) finishRoom();

    if (keys.wasPressed('KeyM')) sfx.toggleMuted();
    const next = keys.wasPressed('ArrowRight') || keys.wasPressed('ArrowDown') || (keys.wasPressed('Tab') && !keys.isDown('ShiftLeft') && !keys.isDown('ShiftRight'));
    const prev = keys.wasPressed('ArrowLeft') || keys.wasPressed('ArrowUp') || (keys.wasPressed('Tab') && (keys.isDown('ShiftLeft') || keys.isDown('ShiftRight')));
    if (next) moveFocus(1);
    else if (prev) moveFocus(-1);
    if (keys.wasPressed('Enter') || keys.wasPressed('Space')) {
      const list = spots();
      const focused = focusId && list.some((s) => s.id === focusId) ? focusId : null;
      const id = focused ?? defaultAction();
      if (id) activate(id);
      else moveFocus(1);
    }
    if (scene === 'playing') {
      if (keys.wasPressed('Escape') || keys.wasPressed('Backspace')) {
        if (held) held = null;
        else if (rs.view !== 'main') activate('back');
      }
      if (keys.wasPressed('KeyH')) activate('hint');
      for (let i = 0; i < SLOT.count; i++) {
        if (keys.wasPressed(`Digit${i + 1}`) && rs.inv[i]) {
          keyboardMode = true;
          focusId = `inv:${rs.inv[i]}`;
          activate(focusId);
        }
      }
    }
    keys.endFrame();
  }

  // --- rendering -------------------------------------------------------------
  function button(s: Spot, primary: boolean, hot: boolean): void {
    const grad = g.createLinearGradient(0, s.y, 0, s.y + s.h);
    grad.addColorStop(0, hot ? '#f4cf72' : primary ? '#d9a944' : '#6b4a2a');
    grad.addColorStop(1, hot ? '#c48a2c' : primary ? '#9c6b22' : '#4a2e1b');
    rr(g, s.x, s.y, s.w, s.h, 10);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = hot ? '#fff1c4' : '#2a1608';
    g.lineWidth = 2;
    g.stroke();
    g.font = `bold ${s.h > 40 ? 19 : 15}px ${SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = primary || hot ? '#2a1608' : '#f3e2b8';
    g.fillText(s.label, s.x + s.w / 2, s.y + s.h / 2 + 1);
  }

  function hoveredId(): string | null {
    if (keyboardMode) return focusId;
    if (!mouse.inside) return null;
    return spotAt(mouse.x, mouse.y)?.id ?? null;
  }

  function nightSky(top: string, bottom: string, seed: number): void {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, top);
    sky.addColorStop(1, bottom);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    const r = rng(seed);
    for (let i = 0; i < 160; i++) {
      const x = r() * W;
      const y = r() * H * 0.7;
      const tw = 0.5 + 0.5 * Math.sin(t * (0.8 + r() * 2.5) + i);
      g.fillStyle = `rgba(255,248,225,${0.2 + 0.8 * tw * r()})`;
      const s = r() < 0.1 ? 2 : 1;
      g.fillRect(x, y, s, s);
    }
  }

  function tower(x: number, base: number, lit: boolean, scale: number): void {
    g.save();
    g.translate(x, base);
    g.scale(scale, scale);
    g.translate(-x, -base);
    g.fillStyle = '#0b0a14';
    g.beginPath();
    g.moveTo(x - 60, base);
    g.lineTo(x - 50, base - 300);
    g.lineTo(x - 66, base - 300);
    g.lineTo(x, base - 400);
    g.lineTo(x + 66, base - 300);
    g.lineTo(x + 50, base - 300);
    g.lineTo(x + 60, base);
    g.closePath();
    g.fill();
    g.fillRect(x - 3, base - 440, 6, 44);
    // weathervane
    g.beginPath();
    g.moveTo(x - 18, base - 432);
    g.lineTo(x + 18, base - 432);
    g.lineTo(x + 10, base - 438);
    g.fill();
    // clock face
    g.fillStyle = '#f1d38a';
    g.beginPath();
    g.arc(x, base - 250, 26, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'lighter';
    glow(g, x, base - 250, 90, '255,200,110', 0.35);
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#2a1d12';
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, base - 250);
    g.lineTo(x, base - 268);
    g.moveTo(x, base - 250);
    g.lineTo(x + 12, base - 246);
    g.stroke();
    g.lineCap = 'butt';
    // windows
    const flick = 0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 3.1);
    for (const [wx, wy, on] of [[x - 14, base - 180, true], [x + 6, base - 120, lit], [x - 10, base - 60, true]] as const) {
      g.fillStyle = on ? `rgba(255,200,100,${flick})` : '#1a1626';
      rr(g, wx, wy, 12, 20, 6);
      g.fill();
    }
    g.restore();
  }

  function townline(y: number, color: string, seed: number): void {
    const r = rng(seed);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, H);
    let x = 0;
    while (x < W) {
      const w = 40 + r() * 60;
      const h = 40 + r() * 70;
      g.lineTo(x, y - h);
      g.lineTo(x + w / 2, y - h - 24);
      g.lineTo(x + w, y - h);
      x += w;
    }
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    const r2 = rng(seed + 1);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = r2() < 0.5 ? 'rgba(255,200,110,0.75)' : 'rgba(255,220,150,0.35)';
      g.fillRect(r2() * W, y - 10 - r2() * 50, 5, 7);
    }
  }

  function drawTitle(): void {
    nightSky('#070a1e', '#2a2350', 11);
    // moon
    g.globalCompositeOperation = 'lighter';
    glow(g, 96, 72, 130, '200,210,255', 0.25);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#f2eedc';
    g.beginPath();
    g.arc(96, 72, 36, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(180,175,160,0.5)';
    for (const [x, y, r] of [[86, 62, 7], [106, 82, 5], [101, 58, 3]]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // drifting clouds
    for (let i = 0; i < 3; i++) {
      const cx = ((t * (6 + i * 3) + i * 340) % (W + 300)) - 150;
      g.fillStyle = 'rgba(60,60,100,0.35)';
      g.beginPath();
      g.ellipse(cx, 70 + i * 55, 110, 16, 0, 0, Math.PI * 2);
      g.fill();
    }
    tower(866, 560, true, 0.82);
    townline(560, '#120f22', 4);
    g.fillStyle = '#0b0a14';
    g.fillRect(0, 556, W, 44);
    // gears
    gear(g, 60, 560, 70, 14, t * 0.25, 'rgba(201,162,90,0.16)');
    gear(g, 160, 590, 44, 10, -t * 0.4, 'rgba(201,162,90,0.14)');
    // title
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `italic 26px ${SERIF}`;
    g.fillStyle = 'rgba(243,226,184,0.85)';
    g.fillText('a clockwork escape in three rooms', 480, 248);
    g.font = `bold 76px ${SERIF}`;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillText(TITLE, 484, 196);
    const grad = g.createLinearGradient(0, 130, 0, 200);
    grad.addColorStop(0, '#fff1c4');
    grad.addColorStop(0.5, '#e6b44c');
    grad.addColorStop(1, '#9c6b22');
    g.fillStyle = grad;
    g.fillText(TITLE, 480, 192);
    g.strokeStyle = 'rgba(60,30,10,0.6)';
    g.lineWidth = 1.5;
    g.strokeText(TITLE, 480, 192);
    // ornament line
    g.strokeStyle = 'rgba(230,180,76,0.6)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(300, 270);
    g.lineTo(450, 270);
    g.moveTo(510, 270);
    g.lineTo(660, 270);
    g.stroke();
    g.save();
    g.translate(480, 270);
    g.rotate(Math.PI / 4);
    g.fillStyle = '#e6b44c';
    g.fillRect(-6, -6, 12, 12);
    g.restore();

    const hot = hoveredId();
    for (const s of spots()) button(s, s.id === defaultAction(), s.id === hot);
    g.font = `13px ${SANS}`;
    g.textAlign = 'center';
    g.fillStyle = 'rgba(243,226,184,0.7)';
    if (save.cleared) g.fillText(`You escaped the tower! Best score: ${save.best}`, 480, 300);
    g.fillText('Click to explore  ·  or arrows/Tab + Enter  ·  H for a hint  ·  M mutes', 480, 584);
  }

  function parchment(x: number, y: number, w: number, h: number): void {
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 30;
    const grad = g.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#f3e6c4');
    grad.addColorStop(1, '#dcc799');
    rr(g, x, y, w, h, 8);
    g.fillStyle = grad;
    g.fill();
    g.restore();
    g.strokeStyle = '#9c6b22';
    g.lineWidth = 2;
    rr(g, x + 8, y + 8, w - 16, h - 16, 4);
    g.stroke();
  }

  function card(kicker: string, title: string, body: string, footer: string): void {
    g.fillStyle = 'rgba(6,4,2,0.7)';
    g.fillRect(0, 0, W, H);
    parchment(170, 70, 620, 440);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#7a4a1a';
    g.font = `italic 18px ${SERIF}`;
    g.fillText(kicker, 480, 118);
    g.fillStyle = '#2a1608';
    g.font = `bold 40px ${SERIF}`;
    g.fillText(title, 480, 164);
    g.font = `18px ${SERIF}`;
    g.fillStyle = '#3a2410';
    let y = 214;
    for (const line of wrap(g, body, 540)) {
      g.fillText(line, 480, y);
      y += line ? 26 : 12;
    }
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    g.fillStyle = `rgba(122,74,26,${pulse})`;
    g.font = `italic 16px ${SERIF}`;
    g.fillText(footer, 480, 482);
  }

  function drawRoom(): void {
    room().draw(g, rs, t);
    vignette(g, W, SCENE_H, 0.55);
    if (rs.view !== 'main') room().drawCloseup(g, rs, t);
  }

  function drawHotspotFocus(s: Spot): void {
    g.save();
    g.strokeStyle = `rgba(255,226,140,${0.6 + 0.4 * Math.sin(t * 6)})`;
    g.setLineDash([8, 6]);
    g.lineDashOffset = -t * 30;
    g.lineWidth = 2;
    rr(g, s.x - 2, s.y - 2, s.w + 4, s.h + 4, 8);
    g.stroke();
    g.restore();
  }

  function drawUi(): void {
    // caption bar
    const bar = g.createLinearGradient(0, SCENE_H, 0, INV_Y);
    bar.addColorStop(0, '#1d120a');
    bar.addColorStop(1, '#140c06');
    g.fillStyle = bar;
    g.fillRect(0, SCENE_H, W, INV_Y - SCENE_H);
    g.fillStyle = '#c9a25a';
    g.fillRect(0, SCENE_H, W, 2);
    const age = t - messageAt;
    g.globalAlpha = Math.min(1, age * 5);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = message.startsWith('Hint:') ? '#a9e3ff' : '#f3e2b8';
    let size = 17;
    g.font = `italic ${size}px ${SERIF}`;
    let lines = wrap(g, message, 900);
    if (lines.length > 2) {
      size = 14;
      g.font = `italic ${size}px ${SERIF}`;
      lines = wrap(g, message, 920);
    }
    const lh = size + 4;
    const y0 = SCENE_H + 1 + (INV_Y - SCENE_H) / 2 - ((lines.length - 1) * lh) / 2;
    lines.slice(0, 3).forEach((line, i) => g.fillText(line, W / 2, y0 + i * lh));
    g.globalAlpha = 1;

    // inventory
    const inv = g.createLinearGradient(0, INV_Y, 0, H);
    inv.addColorStop(0, '#3a2414');
    inv.addColorStop(1, '#24160c');
    g.fillStyle = inv;
    g.fillRect(0, INV_Y, W, H - INV_Y);
    g.fillStyle = '#c9a25a';
    g.fillRect(0, INV_Y, W, 2);
    const hot = hoveredId();
    for (let i = 0; i < SLOT.count; i++) {
      const r = slotRect(i);
      const item = rs.inv[i];
      const isHeld = item && item === held;
      const isHot = item && hot === `inv:${item}`;
      rr(g, r.x, r.y, r.w, r.h, 10);
      g.fillStyle = isHeld ? '#6b4a2a' : '#1a100a';
      g.fill();
      g.strokeStyle = isHeld ? '#f4cf72' : isHot ? '#e6b44c' : '#5a3a22';
      g.lineWidth = isHeld || isHot ? 3 : 2;
      g.stroke();
      g.fillStyle = 'rgba(201,162,90,0.4)';
      g.font = `11px ${SANS}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(String(i + 1), r.x + 6, r.y + 5);
      if (item && !(isHeld && !keyboardMode && mouse.inside)) {
        g.save();
        g.translate(r.x + r.w / 2, r.y + r.h / 2 + 2);
        ITEMS[item].draw(g, t);
        g.restore();
      }
    }
    for (const s of spots()) {
      if (s.id !== 'hint' && s.id !== 'mute') continue;
      const isHot = hot === s.id;
      rr(g, s.x, s.y, s.w, s.h, 10);
      g.fillStyle = isHot ? '#5a3a22' : '#1a100a';
      g.fill();
      g.strokeStyle = isHot ? '#e6b44c' : '#5a3a22';
      g.lineWidth = 2;
      g.stroke();
      const cx = s.x + s.w / 2;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (s.id === 'hint') {
        g.fillStyle = '#f4cf72';
        g.beginPath();
        g.arc(cx, s.y + 32, 13, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#9c8a6a';
        g.fillRect(cx - 6, s.y + 44, 12, 8);
        g.fillStyle = '#2a1608';
        g.font = `bold 16px ${SERIF}`;
        g.fillText('?', cx, s.y + 33);
      } else {
        g.fillStyle = '#f3e2b8';
        g.beginPath();
        g.moveTo(cx - 14, s.y + 26);
        g.lineTo(cx - 6, s.y + 26);
        g.lineTo(cx + 4, s.y + 17);
        g.lineTo(cx + 4, s.y + 47);
        g.lineTo(cx - 6, s.y + 38);
        g.lineTo(cx - 14, s.y + 38);
        g.closePath();
        g.fill();
        g.strokeStyle = '#f3e2b8';
        g.lineWidth = 2;
        if (sfx.isMuted) {
          g.beginPath();
          g.moveTo(cx + 9, s.y + 25);
          g.lineTo(cx + 19, s.y + 39);
          g.moveTo(cx + 19, s.y + 25);
          g.lineTo(cx + 9, s.y + 39);
          g.stroke();
        } else {
          g.beginPath();
          g.arc(cx + 4, s.y + 32, 10, -0.7, 0.7);
          g.stroke();
        }
      }
      g.fillStyle = '#f3e2b8';
      g.font = `13px ${SANS}`;
      g.fillText(s.id === 'hint' ? `Hint (H)` : s.label, cx, s.y + s.h - 14);
    }
    if (rs.view !== 'main') return;
    // score and room
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.font = `bold 14px ${SERIF}`;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    rr(g, W - 236, 8, 226, 26, 13);
    g.fill();
    g.fillStyle = '#f3e2b8';
    g.fillText(`Room ${roomIdx + 1}/3 · ${room().name} · ${score}`, W - 22, 14);
  }

  function tooltip(): void {
    const id = hoveredId();
    if (!id) return;
    const s = spots().find((x) => x.id === id);
    if (!s) return;
    let text = s.label;
    if (held && id !== 'hint' && id !== 'mute' && id !== 'back') {
      const name = ITEMS[held].name;
      if (id === `inv:${held}`) text = `Put away the ${name.toLowerCase()}`;
      else if (id.startsWith('inv:')) text = `Combine ${name.toLowerCase()} with ${s.label.toLowerCase()}`;
      else text = `Use ${name.toLowerCase()} on ${s.label.toLowerCase()}`;
    }
    const inScene = s.y < SCENE_H;
    const ax = keyboardMode ? s.x + s.w / 2 : mouse.x;
    const ay = keyboardMode ? (inScene ? s.y + 10 : s.y) : mouse.y;
    g.font = `bold 14px ${SANS}`;
    const w = g.measureText(text).width + 20;
    const x = Math.max(6, Math.min(W - w - 6, ax - w / 2));
    const y = Math.max(6, ay - 44);
    rr(g, x, y, w, 26, 13);
    g.fillStyle = 'rgba(20,12,6,0.88)';
    g.fill();
    g.strokeStyle = '#c9a25a';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#f3e2b8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x + w / 2, y + 13);
  }

  function drawPlaying(): void {
    drawRoom();
    const id = keyboardMode ? focusId : null;
    const focused = id ? spots().find((s) => s.id === id) : null;
    if (rs.view !== 'main') {
      const back = spots().find((s) => s.id === 'back');
      if (back) button(back, false, hoveredId() === 'back');
    }
    if (focused) drawHotspotFocus(focused);
    drawUi();
    tooltip();
    if (held) {
      const f = keyboardMode ? focused : null;
      const x = f ? f.x + f.w / 2 + 26 : mouse.x + 22;
      const y = f ? f.y + f.h / 2 + 18 : mouse.y + 22;
      if (f || mouse.inside) {
        g.save();
        g.translate(x, y);
        g.scale(0.8, 0.8);
        g.shadowColor = 'rgba(0,0,0,0.6)';
        g.shadowBlur = 8;
        ITEMS[held].draw(g, t);
        g.restore();
        if (!f) {
          g.fillStyle = '#f3e2b8';
          g.beginPath();
          g.arc(mouse.x, mouse.y, 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }

  function drawWon(): void {
    nightSky('#0a1030', '#3a2f5a', 21);
    // airship drifting away
    const ax = 700 + Math.sin(t * 0.2) * 30;
    g.fillStyle = '#c9b48a';
    g.beginPath();
    g.ellipse(ax, 90, 60, 22, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#5a3a22';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ax - 30, 108);
    g.lineTo(ax - 14, 126);
    g.moveTo(ax + 30, 108);
    g.lineTo(ax + 14, 126);
    g.stroke();
    g.fillStyle = '#5a3a22';
    g.fillRect(ax - 16, 124, 32, 12);
    if (Math.sin(t * 3) > -0.2) {
      g.globalCompositeOperation = 'lighter';
      glow(g, ax, 140, 26, '255,210,120', 0.9);
      g.globalCompositeOperation = 'source-over';
    }
    townline(600, '#120f22', 9);
    parchment(180, 170, 600, 290);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#2a1608';
    g.font = `bold 36px ${SERIF}`;
    g.fillText('You escaped the tower!', 480, 220);
    g.font = `italic 17px ${SERIF}`;
    g.fillStyle = '#3a2410';
    const letter =
      'Tied to the weathervane is an envelope with your name on it:\n' +
      '"Dear Wren, every clockmaker must once find her way out of a stopped clock. You have. ' +
      'The shop and all its keys are yours now; I am off to chase the southern stars. Wind everything on Sundays. Fondly, Odo Thistlewick."';
    let y = 262;
    for (const line of wrap(g, letter, 520)) {
      g.fillText(line, 480, y);
      y += line ? 24 : 10;
    }
    g.font = `bold 20px ${SERIF}`;
    g.fillStyle = '#7a4a1a';
    g.fillText(`Score ${score}  ·  Hints used ${hintsUsed}  ·  Best ${save.best}`, 480, 430);
    const hot = hoveredId();
    for (const s of spots()) button(s, true, s.id === hot);
  }

  function render(): void {
    g.save();
    switch (scene) {
      case 'title':
        drawTitle();
        break;
      case 'story':
        drawRoom();
        drawUi();
        card(`Room ${roomIdx + 1} of 3`, room().name, room().intro, 'Click or press Enter to begin');
        break;
      case 'playing':
        drawPlaying();
        break;
      case 'roomDone':
        drawRoom();
        drawUi();
        card('Escaped!', `${room().name}: solved`, `${room().outro}\n\nScore so far: ${score}. Progress saved.`, 'Click or press Enter to climb on');
        break;
      case 'won':
        drawWon();
        break;
    }
    for (const p of sparks) {
      g.fillStyle = `rgba(${p.color},${Math.min(1, p.life * 2)})`;
      g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    if (fade > 0) {
      g.fillStyle = `rgba(0,0,0,${Math.min(1, fade)})`;
      g.fillRect(0, 0, W, H);
    }
    g.restore();
    const hover = !keyboardMode && mouse.inside ? spotAt(mouse.x, mouse.y) : null;
    const wanted = scene === 'playing' && held && mouse.inside ? 'none' : hover && scene !== 'story' && scene !== 'roomDone' ? 'pointer' : 'default';
    if (wanted !== cursor) {
      cursor = wanted;
      canvas.style.cursor = wanted;
    }
  }

  const loop: Loop = createLoop({ update, render });
  loop.start();

  const clearHooks = exposeTestHooks(SLUG, () => ({
    state: scene,
    score,
    level: roomIdx + 1,
    room: room().id,
    view: rs.view,
    inventory: [...rs.inv],
    held,
    flags: { ...rs.flags },
    hintsUsed,
    actions,
    message,
    hotspots: spots().map(({ id, x, y, w, h }) => ({ id, x, y, w, h })),
    canvas: { w: W, h: H },
  }));

  cleanup = () => {
    loop.stop();
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('contextmenu', onContext);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
