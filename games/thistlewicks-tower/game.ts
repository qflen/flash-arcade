import { Keyboard } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { ITEMS, findCombo, type ItemId } from './items';
import type { Api, Hotspot, Rect, RoomDef, RoomState, Sfx } from './types';
import { INK, PAPER, type Pt, RUST, SHEET, cached, coffeeRing, ellipsePath, inkCircle, inkLine, inkPoly, pathOf, rgba, rng, sprite, wash, wobbly } from './ink';
import { handCursor, manicule, nibText, nibWidth, pencil, typeText, typeWidth, wrapType } from './letters';
import { smoke, titleCandle, titleClock, titleLayer, wonLayer } from './scenery';
import { drawWren } from './wren';
import { workshop } from './room-workshop';
import { parlour } from './room-parlour';
import { starroom } from './room-starroom';

const SLUG = 'thistlewicks-tower';
const TITLE = "Thistlewick's Tower";
const W = 960;
const H = 600;
const SLOT = { x: 30, y: 488, w: 54, h: 54, gap: 7, count: 8 };
const MSG = { x: 528, y: 480, w: 408, h: 80 };
const ROOMS: RoomDef[] = [workshop, parlour, starroom];
const ROMAN = ['I', 'II', 'III'];
const POINTS_PER_STEP = 100;
const ROOM_BONUS = 250;
const PORTAL = '../';
/** The menu note on the title, and the closeup sheet in rooms. */
const NOTE = { x: 52, y: 278, w: 252, h: 196 };
const SHEET_RECT = { x: 140, y: 36, w: 680, h: 426 };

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
  let clacked = 0;
  let actions = 0;
  let t = 0;
  let fade = 0;
  let completeAt = -1;
  let mouse = { x: -1, y: -1, inside: false };
  let keyboardMode = false;
  let focusId: string | null = null;
  let cursor = '';
  const sparks: Spark[] = [];
  const itemAt = new Map<ItemId, number>();
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sceneAt = 0;
  let viewAt = -10;
  let shownScore = 0;
  let lastHot: string | null = null;
  let hotAt = -10;
  let sealed = false;
  let titleBg: HTMLCanvasElement | null = null;
  let titleWords: HTMLCanvasElement | null = null;
  let wonBg: HTMLCanvasElement | null = null;

  function setScene(next: Scene): void {
    scene = next;
    sceneAt = t;
    sealed = false;
  }

  function room(): RoomDef {
    return ROOMS[roomIdx];
  }

  function freshRoom(i: number): RoomState {
    const init = ROOMS[i].initial();
    return { flags: init.flags, nums: init.nums, since: {}, view: 'main', inv: [] };
  }

  type Sound = Sfx | 'win' | 'select' | 'whoosh' | 'pop' | 'hover' | 'type' | 'seal';
  function play(kind: Sound): void {
    switch (kind) {
      case 'pop':
        sfx.noise({ duration: 0.09, filterFreq: 3200, volume: 0.12 });
        sfx.tone({ freq: 330, duration: 0.06, type: 'triangle', volume: 0.08 });
        break;
      case 'hover':
        sfx.noise({ duration: 0.015, filterFreq: 4500, volume: 0.05 });
        break;
      case 'click':
      case 'select':
        sfx.tone({ freq: 520, duration: 0.04, type: 'triangle', volume: 0.12 });
        sfx.noise({ duration: 0.02, filterFreq: 2500, volume: 0.08 });
        break;
      case 'type':
        sfx.noise({ duration: 0.018, filterFreq: 5200, volume: 0.045 });
        break;
      case 'pickup':
        sfx.sequence([523, 784], 0.07, { type: 'sine', volume: 0.16 });
        sfx.noise({ duration: 0.06, filterFreq: 2000, volume: 0.06 });
        break;
      case 'combine':
        sfx.sequence([659, 784, 988, 1319], 0.08, { type: 'sine', volume: 0.13 });
        break;
      case 'fail':
        sfx.tone({ freq: 170, slideTo: 120, duration: 0.18, type: 'sine', volume: 0.14 });
        break;
      case 'unlock':
        sfx.noise({ duration: 0.09, filterFreq: 700, volume: 0.3 });
        sfx.tone({ freq: 110, duration: 0.14, type: 'triangle', volume: 0.18, delay: 0.06 });
        sfx.sequence([392, 523, 659], 0.09, { type: 'sine', volume: 0.12 });
        break;
      case 'tick':
        sfx.noise({ duration: 0.03, filterFreq: 4000, volume: 0.2 });
        break;
      case 'dial':
        sfx.noise({ duration: 0.04, filterFreq: 2500, volume: 0.18 });
        sfx.tone({ freq: 900, duration: 0.03, type: 'square', volume: 0.04 });
        break;
      case 'cuckoo':
        for (let i = 0; i < 4; i++) {
          sfx.tone({ freq: 784, duration: 0.14, type: 'sine', volume: 0.2, delay: i * 0.36 });
          sfx.tone({ freq: 622, duration: 0.18, type: 'sine', volume: 0.2, delay: i * 0.36 + 0.16 });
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
        sfx.noise({ duration: 0.35, filterFreq: 1200, filterTo: 3500, volume: 0.1 });
        break;
      case 'seal':
        sfx.noise({ duration: 0.12, filterFreq: 420, volume: 0.4 });
        sfx.tone({ freq: 88, duration: 0.18, type: 'sine', volume: 0.25 });
        break;
      case 'win':
        sfx.sequence([523, 659, 784, 659, 523, 0, 784, 1047], 0.16, { type: 'sine', volume: 0.16 });
        break;
    }
  }

  function say(text: string): void {
    message = text;
    messageAt = t;
    clacked = 0;
  }

  function burst(x: number, y: number): void {
    const r = rng(Math.floor(t * 1000) + 1);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.4;
      const v = 70 + r() * 50;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45 + r() * 0.15 });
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
      itemAt.set(item, t);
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
      viewAt = t;
      focusId = null;
    },
    complete() {
      if (completeAt < 0) completeAt = t + 1.1;
    },
  };

  function labelOf(h: Hotspot): string {
    return typeof h.label === 'function' ? h.label(rs) : h.label;
  }

  interface MenuRow {
    id: string;
    text: string;
    y: number;
  }

  /** The lines typed on the title's menu note (rooms are a row of boxes, drawn separately). */
  function menuRows(): MenuRow[] {
    const y0 = NOTE.y + 52;
    const rows: MenuRow[] = [{ id: 'new', text: save.unlocked > 1 ? 'new game' : 'begin', y: y0 }];
    if (save.unlocked > 1) rows.push({ id: 'continue', text: 'continue: room ' + ROMAN[save.unlocked - 1], y: y0 + 34 });
    return rows;
  }
  const roomsY = () => NOTE.y + (save.unlocked > 1 ? 120 : 86);
  const roomBox = (i: number): Rect => ({ x: NOTE.x + 128 + i * 38, y: roomsY() - 22, w: 32, h: 30 });

  /** Every clickable thing in the current scene the test hooks report, in keyboard order. */
  function spots(): Spot[] {
    switch (scene) {
      case 'title': {
        const list: Spot[] = menuRows().map((m) => ({ id: m.id, x: NOTE.x + 34, y: m.y - 22, w: typeWidth(m.text, 20) + 18, h: 30, label: m.id === 'new' ? 'New game' : 'Continue: Room ' + save.unlocked }));
        if (save.unlocked > 1) for (let i = 0; i < save.unlocked; i++) list.push({ id: 'room-' + (i + 1), ...roomBox(i), label: ROOMS[i].name });
        return list;
      }
      case 'story':
        return [{ id: 'begin', x: 0, y: 0, w: W, h: H, label: 'Begin' }];
      case 'roomDone':
        return [{ id: 'next', x: 0, y: 0, w: W, h: H, label: 'Continue' }];
      case 'won':
        return [{ id: 'again', x: 626, y: 530, w: 290, h: 38, label: 'Back to the title' }];
      case 'playing': {
        const view = room().views[rs.view] ?? [];
        const list: Spot[] = view.filter((h) => !h.when || h.when(rs)).map((h) => ({ id: h.id, x: h.x, y: h.y, w: h.w, h: h.h, label: labelOf(h) }));
        if (rs.view !== 'main') list.push({ id: 'back', x: 404, y: 420, w: 152, h: 32, label: 'Step back' });
        rs.inv.forEach((item, i) => list.push({ id: 'inv:' + item, ...slotRect(i), label: ITEMS[item].name }));
        list.push({ id: 'hint', x: 792, y: 566, w: 54, h: 28, label: 'Hint' });
        list.push({ id: 'mute', x: 852, y: 566, w: 86, h: 28, label: sfx.isMuted ? 'Sound off' : 'Sound on' });
        return list;
      }
    }
  }

  /** Clickable extras that are page furniture rather than game hotspots. */
  function extras(): Spot[] {
    if (scene !== 'title') return [];
    const list: Spot[] = [];
    if (save.unlocked <= 1) list.push({ id: 'room-1', ...roomBox(0), label: ROOMS[0].name });
    list.push({ id: 'more', x: NOTE.x + 34, y: roomsY() + 18, w: typeWidth('more games', 20) + 18, h: 30, label: 'More games' });
    list.push({ id: 'sound', x: NOTE.x + NOTE.w - 112, y: NOTE.y + NOTE.h - 34, w: 104, h: 24, label: sfx.isMuted ? 'Sound off' : 'Sound on' });
    return list;
  }

  function allSpots(): Spot[] {
    return [...spots(), ...extras()];
  }

  function spotAt(x: number, y: number): Spot | null {
    const list = allSpots();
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
    setScene('story');
    fade = reduceMotion ? 0 : 1;
    rs.since = {};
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
    fade = reduceMotion ? 0 : 1;
    if (roomIdx === ROOMS.length - 1) {
      setScene('won');
      save.cleared = true;
      save.best = Math.max(save.best, score);
      play('win');
    } else {
      setScene('roomDone');
      save.unlocked = Math.max(save.unlocked, roomIdx + 2);
      save.roomScore[roomIdx + 1] = score;
      play('whoosh');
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
        if (id === 'more') {
          play('pop');
          window.location.href = new URL(PORTAL, window.location.href).href;
          return;
        }
        if (id === 'sound') {
          sfx.toggleMuted();
          play('pop');
          return;
        }
        hintsUsed = 0;
        play('pop');
        if (id === 'new') startRoom(0, 0);
        else if (id === 'continue') startRoom(save.unlocked - 1, save.roomScore[save.unlocked - 1] ?? 0);
        else if (id.startsWith('room-')) {
          const i = Number(id.slice(5)) - 1;
          startRoom(i, save.roomScore[i] ?? 0);
        }
        return;
      case 'story':
        setScene('playing');
        fade = 0;
        say(roomIdx === 0 ? 'Right. The stair door is locked. Let\'s see what the master left lying about.' : room().name + '. Let\'s have a look around.');
        play('click');
        return;
      case 'roomDone':
        startRoom(roomIdx + 1, score);
        return;
      case 'won':
        setScene('title');
        fade = reduceMotion ? 0 : 1;
        save = store.load();
        play('click');
        return;
      case 'playing':
        break;
    }
    if (completeAt >= 0) return;
    if (id === 'back') {
      api.goto('main');
      play('whoosh');
      return;
    }
    if (id === 'hint') {
      const hint = room().hints.find((h) => !h.done(rs));
      hintsUsed++;
      say('Hint: ' + (hint?.text ?? 'Look around.'));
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
        say(ITEMS[item].name + '. ' + ITEMS[item].desc);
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
          api.solve('combo:' + combo.out);
          rs.inv.push(combo.out);
          itemAt.set(combo.out, t);
          const r = slotRect(rs.inv.length - 1);
          burst(r.x + r.w / 2, r.y + r.h / 2);
          play('combine');
          say(combo.text);
        } else {
          say('The ' + ITEMS[held].name.toLowerCase() + ' and the ' + ITEMS[item].name.toLowerCase() + ' don\'t go together.');
          held = null;
          play('fail');
        }
      }
      return;
    }
    const using = held;
    const before = rs.view;
    const handled = room().interact(api, id, using);
    if (!handled) {
      if (using) {
        say(failLines[actions % failLines.length]);
        play('fail');
      }
    } else if (!using) play(rs.view !== before ? 'whoosh' : 'click');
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
    const list = allSpots();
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
    shownScore += (score - shownScore) * Math.min(1, dt * 8);
    if (Math.abs(score - shownScore) < 0.5) shownScore = score;
    const hot = scene === 'story' || scene === 'roomDone' ? null : hoveredId();
    if (hot !== lastHot) {
      if (hot) hotAt = t;
      if (hot && !keyboardMode && (scene === 'title' || scene === 'won')) play('hover');
    }
    lastHot = hot;
    if (scene === 'playing' && message) {
      const shown = Math.min(message.length, Math.floor((t - messageAt) * 75));
      if (shown - clacked >= 4) {
        clacked = shown;
        play('type');
      }
    }
    if (scene === 'roomDone' && !sealed && t - sceneAt > 0.62) {
      sealed = true;
      play('seal');
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.9;
      p.vy *= 0.9;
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
      const list = allSpots();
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
        if (keys.wasPressed('Digit' + (i + 1)) && rs.inv[i]) {
          keyboardMode = true;
          focusId = 'inv:' + rs.inv[i];
          activate(focusId);
        }
      }
    }
    keys.endFrame();
  }

  // --- rendering -------------------------------------------------------------
  function hoveredId(): string | null {
    if (keyboardMode) return focusId;
    if (!mouse.inside) return null;
    return spotAt(mouse.x, mouse.y)?.id ?? null;
  }

  function ease(p: number): number {
    return 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
  }

  function enter(since: number, delay: number, dur = 0.3): number {
    if (reduceMotion) return 1;
    return Math.min(1, Math.max(0, (t - since - delay) / dur));
  }

  /** A pencil loop around the focused thing, and the pointing hand beside it (keyboard play). */
  function drawFocus(s: Spot): void {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    const rx = s.w / 2 + 8, ry = s.h / 2 + 6;
    const pts: Pt[] = [];
    for (let i = 0; i <= 26; i++) {
      const a = -2.2 + (i / 26) * Math.PI * 2.15;
      pts.push([cx + Math.cos(a) * rx * (1 + 0.03 * Math.sin(i)), cy + Math.sin(a) * ry]);
    }
    pencil(g, pts, 7, 1.6, '#3a3028');
    const bob = reduceMotion ? 0 : Math.sin(t * 5) * 3;
    manicule(g, Math.max(52, s.x - 10 + bob), cy, 0.8, 11);
  }

  function roomName(): void {
    const name = room().name;
    sprite(g, 'name:' + name, 0, 0, [0, 0, 420, 54], (c) => {
      nibText(c, name.toUpperCase(), 30, 42, { size: 26, nib: 4.6, track: 3, seed: name.length * 7 });
    });
  }

  function drawRoom(): void {
    room().draw(g, rs, t);
    if (rs.view !== 'main') {
      const a = ease(enter(viewAt, 0, 0.28));
      g.save();
      g.translate(0, (1 - a) * 420);
      g.rotate((1 - a) * 0.03);
      closeupSheet();
      room().drawCloseup(g, rs, t);
      const back = spots().find((s) => s.id === 'back');
      if (back) link(back, '\u00ab step back', 18);
      g.restore();
    }
  }

  function closeupSheet(): void {
    const { x, y, w, h } = SHEET_RECT;
    sprite(g, 'closeup-sheet', 0, 0, [x - 20, y - 24, w + 40, h + 44], (c) => {
      c.fillStyle = rgba(INK, 0.18);
      c.filter = 'blur(4px)';
      c.fill(pathOf([[x + 6, y + 8], [x + w + 6, y + 10], [x + w + 4, y + h + 10], [x + 6, y + h + 8]]));
      c.filter = 'none';
      const pts: Pt[] = [[x, y + 2], [x + w, y], [x + w - 2, y + h], [x + 2, y + h - 2]];
      c.fillStyle = SHEET;
      c.fill(pathOf(pts));
      wash(c, pathOf(pts), '#e3d3ac', { alpha: 0.35, seed: 801, gran: 0.08, edge: 6, dx: 0, dy: 0 });
      inkPoly(c, pts, { w: 1, seed: 802, color: rgba(INK, 0.7), overshoot: 2 });
      // the paper clip at the top
      const cx = x + 150, cy = y - 16;
      const clip: Pt[] = [[cx, cy + 40], [cx, cy + 4], [cx + 5, cy - 2], [cx + 11, cy + 4], [cx + 11, cy + 46], [cx + 6, cy + 51], [cx + 2, cy + 46], [cx + 2, cy + 12]];
      inkLine(c, clip, { w: 1.6, taper: 0.05, wob: 0.2, seed: 803, color: '#4a4a4a' });
    });
  }

  /** A typewritten underlined link, with the pointing hand when it is hovered or focused. */
  function link(s: Spot, text: string, size: number, color = INK): void {
    const hot = hoveredId() === s.id;
    const bx = s.x + 10, by = s.y + s.h / 2 + size * 0.35;
    typeText(g, text, bx, by, { size, seed: text.length * 3, color, bold: true });
    pencil(g, [[bx - 2, by + 5], [bx + typeWidth(text, size) + 2, by + 4]], text.length, hot ? 1.8 : 1);
    if (hot && !keyboardMode) manicule(g, bx - 6 + (reduceMotion ? 0 : Math.sin(t * 6) * 2), by - size * 0.3, 0.6, 9);
  }

  function drawHud(): void {
    roomName();
    typeText(g, 'points: ' + Math.round(shownScore), 936, 40, { size: 15, seed: 31, align: 'right' });
    // inventory: eight hand-ruled boxes
    sprite(g, 'inv-boxes', 0, 0, [0, 470, 530, 100], (c) => {
      for (let i = 0; i < SLOT.count; i++) {
        const r = slotRect(i);
        inkPoly(c, wobbly([[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]], 1.6, 400 + i, 14), { w: 1.1, seed: 410 + i, overshoot: 3 });
        typeText(c, String(i + 1), r.x + 4, r.y + 12, { size: 10, seed: 420 + i, color: '#6a5a4a' });
      }
    });
    for (let i = 0; i < rs.inv.length && i < SLOT.count; i++) {
      const r = slotRect(i);
      const item = rs.inv[i];
      const isHeld = item === held;
      const hov = hoveredId() === 'inv:' + item;
      if (isHeld) pencil(g, ellipseLoop(r.x + r.w / 2, r.y + r.h / 2, r.w / 2 + 3, r.h / 2 + 3), 50 + i, 1.8, RUST);
      if (isHeld && !keyboardMode && mouse.inside) continue;
      const pop = ease(enter(itemAt.get(item) ?? -9, 0, 0.3));
      g.save();
      g.translate(r.x + r.w / 2, r.y + r.h / 2 + 2 - (hov ? 2 : 0));
      g.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
      ITEMS[item].draw(g, t);
      g.restore();
    }
    // the message slip
    sprite(g, 'msg-slip', 0, 0, [MSG.x - 10, MSG.y - 10, MSG.w + 20, MSG.h + 20], (c) => {
      c.save();
      c.translate(MSG.x, MSG.y);
      c.rotate(-0.006);
      const pts: Pt[] = [[0, 0], [MSG.w, 2], [MSG.w - 2, MSG.h], [2, MSG.h - 2]];
      c.fillStyle = rgba(INK, 0.12);
      c.fill(pathOf(pts.map(([x, y]) => [x + 3, y + 3] as Pt)));
      c.fillStyle = SHEET;
      c.fill(pathOf(pts));
      inkPoly(c, pts, { w: 0.9, seed: 460, color: rgba(INK, 0.55) });
      c.restore();
    });
    if (message) {
      const hint = message.startsWith('Hint:');
      let size = 15;
      let lines = wrapType(message, MSG.w - 24, size);
      if (lines.length > 4) {
        size = 13;
        lines = wrapType(message, MSG.w - 24, size);
      }
      let left = Math.floor((t - messageAt) * 75);
      const lh = size + 3;
      const y0 = MSG.y + MSG.h / 2 - ((lines.length - 1) * lh) / 2 + size * 0.35;
      lines.forEach((line, i) => {
        if (left <= 0) return;
        const part = reduceMotion ? line : line.slice(0, left);
        left -= line.length + 1;
        typeText(g, part, MSG.x + 12, y0 + i * lh, { size, seed: 600 + i + message.length, color: hint ? '#3a4f63' : INK });
      });
    }
    for (const s of spots()) {
      if (s.id === 'hint') link(s, 'hint', 15);
      if (s.id === 'mute') link(s, sfx.isMuted ? 'sound: off' : 'sound: on', 15);
    }
  }

  function ellipseLoop(cx: number, cy: number, rx: number, ry: number): Pt[] {
    const pts: Pt[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = -1.9 + (i / 24) * Math.PI * 2.12;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return pts;
  }

  /** The thing's name on a little paper tag by the cursor. */
  function tooltip(): void {
    const id = hoveredId();
    if (!id || scene !== 'playing') return;
    const s = allSpots().find((x) => x.id === id);
    if (!s || id === 'hint' || id === 'mute' || id === 'back') return;
    let text = s.label;
    if (held) {
      const name = ITEMS[held].name.toLowerCase();
      if (id === 'inv:' + held) text = 'Put away the ' + name;
      else if (id.startsWith('inv:')) text = 'Combine ' + name + ' with ' + s.label.toLowerCase();
      else text = 'Use ' + name + ' on ' + s.label.toLowerCase();
    }
    text = text.toLowerCase();
    const size = 13;
    const w = typeWidth(text, size) + 16;
    const ax = keyboardMode ? s.x + s.w / 2 : mouse.x;
    const ay = keyboardMode ? s.y : mouse.y;
    const x = Math.max(28, Math.min(W - w - 28, ax + 18));
    const y = Math.max(58, Math.min(H - 30, ay - 40));
    g.save();
    g.translate(x, y);
    g.rotate(-0.012);
    const pts: Pt[] = [[0, 0], [w, 1], [w - 1, 22], [1, 21]];
    g.fillStyle = SHEET;
    g.fill(pathOf(pts));
    g.strokeStyle = rgba(INK, 0.6);
    g.lineWidth = 0.8;
    g.stroke(pathOf(pts));
    typeText(g, text, 8, 15, { size, seed: text.length });
    g.restore();
  }

  function drawPlaying(): void {
    drawRoom();
    drawHud();
    const focused = keyboardMode && focusId ? allSpots().find((s) => s.id === focusId) : null;
    if (focused) drawFocus(focused);
    tooltip();
    if (held && keyboardMode && focused) {
      g.save();
      g.translate(focused.x + focused.w / 2 + 26, focused.y + focused.h / 2 + 18);
      g.scale(0.8, 0.8);
      ITEMS[held].draw(g, t);
      g.restore();
    }
  }

  // --- title -----------------------------------------------------------------
  function titleWordsLayer(): HTMLCanvasElement {
    return cached(W, 290, (c) => {
      nibText(c, "THISTLEWICK'S", 44, 104, { size: 48, nib: 10.5, track: 5, seed: 21 });
      const tw = nibWidth('TOWER', 98, 18, 1.05);
      nibText(c, 'TOWER', 84, 206, { size: 98, nib: 21, track: 18, seed: 8, wide: 1.05 });
      // flourish rule under TOWER
      const fx = 70, fy = 228;
      const fl: Pt[] = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        fl.push([fx + u * (tw + 40), fy + Math.sin(u * Math.PI * 3) * 3 * (1 - u) + u * 4]);
      }
      inkLine(c, fl, { w: 2.6, taper: 0.45, wob: 0.4, seed: 9 });
      inkLine(c, [[fx + tw + 30, fy + 3], [fx + tw + 44, fy - 6], [fx + tw + 52, fy + 2], [fx + tw + 40, fy + 6]], { w: 1.4, taper: 0.4, seed: 10 });
      inkCircle(c, fx - 6, fy - 1, 3, { w: 1.4, seed: 11 });
      typeText(c, 'a midnight escape in three rooms', 88, 258, { size: 14, seed: 12, color: '#3a2a1e' });
    });
  }

  function drawTitle(): void {
    titleBg ??= titleLayer();
    titleWords ??= titleWordsLayer();
    g.drawImage(titleBg, 0, 0);
    if (!reduceMotion) smoke(g, t);
    titleCandle(g, reduceMotion ? 0 : t);
    titleClock(g, 0);
    g.drawImage(titleWords, 0, 0);

    // the menu: a torn note pinned to the page
    const hot = hoveredId();
    const wig = reduceMotion ? 0 : Math.sin((t - hotAt) * 18) * Math.exp(-(t - hotAt) * 5) * 0.017;
    const appear = ease(enter(sceneAt, 0.1, 0.4));
    g.save();
    g.translate(NOTE.x + NOTE.w / 2, NOTE.y);
    g.rotate(-0.025 + wig);
    g.translate(-(NOTE.x + NOTE.w / 2), -NOTE.y + (1 - appear) * 30);
    g.globalAlpha = appear;
    sprite(g, 'menu-note', 0, 0, [NOTE.x - 10, NOTE.y - 14, NOTE.w + 24, NOTE.h + 30], (c) => {
      const r = rng(77);
      const pts: Pt[] = [[NOTE.x, NOTE.y]];
      for (let x = NOTE.x + 8; x < NOTE.x + NOTE.w; x += 8) pts.push([x, NOTE.y + (r() - 0.5) * 3]);
      pts.push([NOTE.x + NOTE.w, NOTE.y + 2], [NOTE.x + NOTE.w - 2, NOTE.y + NOTE.h - 6]);
      for (let x = NOTE.x + NOTE.w - 6; x > NOTE.x; x -= 5) pts.push([x, NOTE.y + NOTE.h + (r() - 0.5) * 7]);
      pts.push([NOTE.x + 2, NOTE.y + NOTE.h - 2]);
      c.fillStyle = rgba(INK, 0.16);
      c.fill(pathOf(pts.map(([x, y]) => [x + 4, y + 4] as Pt)));
      c.fillStyle = SHEET;
      c.fill(pathOf(pts));
      for (let y = NOTE.y + 28; y < NOTE.y + NOTE.h - 6; y += 34) inkLine(c, [[NOTE.x + 6, y + 8], [NOTE.x + NOTE.w - 6, y + 8]], { w: 0.6, taper: 0.05, color: 'rgba(95,113,134,0.35)', seed: y });
      inkLine(c, [[NOTE.x + 26, NOTE.y + 4], [NOTE.x + 26, NOTE.y + NOTE.h - 4]], { w: 0.6, taper: 0.05, color: 'rgba(165,67,47,0.35)', seed: 5 });
      inkPoly(c, [[NOTE.x, NOTE.y], [NOTE.x + NOTE.w, NOTE.y + 2], [NOTE.x + NOTE.w - 2, NOTE.y + NOTE.h - 6]], { w: 0.8, seed: 78, color: rgba(INK, 0.55), open: true });
      // the pin
      wash(c, ellipsePath(NOTE.x + NOTE.w / 2, NOTE.y + 6, 5, 5), RUST, { alpha: 0.95, seed: 79, gran: 0 });
      inkCircle(c, NOTE.x + NOTE.w / 2, NOTE.y + 6, 5, { w: 1, seed: 80 });
      c.fillStyle = SHEET;
      c.fillRect(NOTE.x + NOTE.w / 2 - 2, NOTE.y + 3, 1.5, 1.5);
      typeText(c, 'things to do:', NOTE.x + 34, NOTE.y + 26, { size: 12, seed: 81, color: '#5a4a3a' });
    });
    const selected = hot ?? defaultAction();
    const key = ['menu', selected, hot, save.unlocked, sfx.isMuted].join(':');
    sprite(g, key, 0, 0, [NOTE.x - 10, NOTE.y - 14, NOTE.w + 24, NOTE.h + 30], (c) => {
      for (const m of menuRows()) {
        const x = NOTE.x + 44, y = m.y;
        typeText(c, m.text, x, y, { size: 20, seed: m.text.length * 5, bold: m.id === selected });
        if (m.id === selected) {
          pencil(c, [[x - 2, y + 5], [x + typeWidth(m.text, 20) + 4, y + 3]], 30 + m.text.length, 1.4);
        }
      }
      // rooms: a row of little ruled boxes with padlocks on the locked ones
      const ry = roomsY();
      typeText(c, 'rooms:', NOTE.x + 44, ry, { size: 20, seed: 41 });
      for (let i = 0; i < 3; i++) {
        const b = roomBox(i);
        const open = i < save.unlocked;
        const isHot = hot === 'room-' + (i + 1);
        inkPoly(c, wobbly([[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]], 1.4, 50 + i, 10), { w: isHot ? 1.8 : 1.1, seed: 52 + i, overshoot: 2 });
        if (open) {
          const n = ROMAN[i];
          nibText(c, n, b.x + b.w / 2 - nibWidth(n, 16, 1) / 2, b.y + 23, { size: 16, nib: 2.8, track: 1, seed: 60 + i, serif: false });
          if (isHot) pencil(c, ellipseLoop(b.x + b.w / 2, b.y + b.h / 2, b.w / 2 + 5, b.h / 2 + 5), 61 + i, 1.4);
        } else padlock(c, b.x + b.w / 2, b.y + b.h / 2 + 2, 70 + i);
      }
      const more = extras().find((s) => s.id === 'more')!;
      const mx = NOTE.x + 44, my = more.y + 21;
      typeText(c, 'more games', mx, my, { size: 20, seed: 43, bold: selected === 'more' });
      if (selected === 'more') {
        pencil(c, [[mx - 2, my + 5], [mx + typeWidth('more games', 20) + 4, my + 3]], 44, 1.4);
      }
      const snd = extras().find((s) => s.id === 'sound')!;
      const st = sfx.isMuted ? 'sound: off' : 'sound: on';
      typeText(c, st, snd.x + snd.w - 6, snd.y + 17, { size: 13, seed: 45, align: 'right', bold: hot === 'sound' });
      if (hot === 'sound') pencil(c, [[snd.x + snd.w - 6 - typeWidth(st, 13), snd.y + 21], [snd.x + snd.w - 4, snd.y + 20]], 46, 1.1);
    });
    const hand = menuRows().find((m) => m.id === selected) ?? (selected === 'more' ? { y: extras().find((s) => s.id === 'more')!.y + 21 } : null);
    if (hand) manicule(g, NOTE.x + 38 + (reduceMotion ? 0 : Math.sin(t * 5) * 2), hand.y - 6, 0.55, 3);
    g.restore();

    if (save.cleared) typeText(g, 'best: ' + save.best + ' points', NOTE.x + 40, NOTE.y + NOTE.h + 34, { size: 14, seed: 47 });
    typeText(g, '\u00a9 2008 nibworth press \u00b7 a flash arcade game', 936, 588, { size: 11, seed: 48, align: 'right', color: '#4a3a2c' });
    const focused = keyboardMode && focusId ? allSpots().find((s) => s.id === focusId) : null;
    if (focused) drawFocus(focused);
  }

  function padlock(c: CanvasRenderingContext2D, x: number, y: number, seed: number): void {
    const body: Pt[] = [[x - 7, y - 2], [x + 7, y - 2], [x + 7, y + 9], [x - 7, y + 9]];
    wash(c, pathOf(body), '#8a7a62', { alpha: 0.8, seed, gran: 0 });
    inkPoly(c, body, { w: 1.1, seed: seed + 1, overshoot: 1 });
    const sh: Pt[] = [];
    for (let i = 0; i <= 10; i++) sh.push([x - 4.5 + 9 * (i / 10), y - 2 - Math.sin((i / 10) * Math.PI) * 9]);
    inkLine(c, sh, { w: 1.5, taper: 0.05, seed: seed + 2 });
    c.fillStyle = INK;
    c.beginPath();
    c.arc(x, y + 3, 1.4, 0, 7);
    c.fill();
  }

  // --- cards -----------------------------------------------------------------
  function card(kind: 'story' | 'done'): void {
    g.fillStyle = rgba(PAPER, 0.6);
    g.fillRect(0, 0, W, H);
    const a = ease(enter(sceneAt, 0, 0.42));
    const x = 176, y = 52, w = 608, h = 490;
    g.save();
    g.translate(0, (1 - a) * 520);
    g.translate(480, 300);
    g.rotate(-0.012 + (1 - a) * 0.05);
    g.translate(-480, -300);
    sprite(g, 'card', 0, 0, [x - 20, y - 20, w + 40, h + 40], (c) => {
      const pts: Pt[] = [[x, y], [x + w, y + 3], [x + w - 3, y + h], [x + 2, y + h - 2]];
      c.fillStyle = rgba(INK, 0.2);
      c.filter = 'blur(5px)';
      c.fill(pathOf(pts.map(([px, py]) => [px + 6, py + 8] as Pt)));
      c.filter = 'none';
      c.fillStyle = SHEET;
      c.fill(pathOf(pts));
      wash(c, pathOf(pts), '#e3d3ac', { alpha: 0.4, seed: 901, gran: 0.08, edge: 8, dx: 0, dy: 0 });
      inkPoly(c, pts, { w: 0.9, seed: 902, color: rgba(INK, 0.6) });
      // tape at the top corners
      for (const [tx, ty, rot] of [[x + 40, y - 4, -0.5], [x + w - 40, y - 2, 0.45]] as Array<[number, number, number]>) {
        c.save();
        c.translate(tx, ty);
        c.rotate(rot);
        c.fillStyle = 'rgba(230,214,170,0.75)';
        c.fillRect(-26, -9, 52, 18);
        c.restore();
      }
    });
    const name = room().name;
    if (kind === 'story') {
      typeText(g, 'room ' + ROMAN[roomIdx] + ' of III', 480, y + 46, { size: 15, seed: 3, align: 'center', color: '#5a4a3a' });
      sprite(g, 'cardname:' + name, 0, 0, [x, y + 50, w, 70], (c) => {
        const tw = nibWidth(name.toUpperCase(), 40, 4);
        nibText(c, name.toUpperCase(), 480 - tw / 2, y + 104, { size: 40, nib: 7, track: 4, seed: 4 });
        pencil(c, [[480 - tw / 2, y + 116], [480 + tw / 2, y + 114]], 5, 1.2);
      });
      const lines = wrapType(room().intro, w - 110, 15);
      lines.forEach((line, i) => typeText(g, line, x + 55, y + 150 + i * 20, { size: 15, seed: 100 + i }));
      drawWren(g, x + 110, y + h - 14, 0.62, 'stand');
      const by = y + h - 40;
      typeText(g, 'begin', x + w - 150, by, { size: 22, seed: 7, bold: true });
      pencil(g, [[x + w - 152, by + 6], [x + w - 82, by + 4]], 8, 1.4);
      manicule(g, x + w - 160 + (reduceMotion ? 0 : Math.sin(t * 5) * 3), by - 7, 0.6, 5);
    } else {
      sprite(g, 'donename:' + name, 0, 0, [x, y + 20, w, 90], (c) => {
        const line = name + ' is open.';
        const tw = nibWidth(line.toUpperCase(), 34, 3);
        nibText(c, line.toUpperCase(), 480 - tw / 2, y + 84, { size: 34, nib: 6, track: 3, seed: 6 });
      });
      const lines = wrapType(room().outro, w - 140, 15);
      lines.forEach((line, i) => typeText(g, line, x + 70, y + 150 + i * 20, { size: 15, seed: 200 + i }));
      typeText(g, 'points so far: ' + score + '.  progress saved.', x + 70, y + 170 + lines.length * 20, { size: 15, seed: 209, color: '#3a4f63' });
      // the wax seal stamps in
      const st = enter(sceneAt, 0.45, 0.17);
      if (st > 0) {
        const k = 1 + (1 - st) * 0.9;
        g.save();
        g.translate(x + w - 130, y + h - 120);
        g.scale(k, k);
        g.rotate(0.2);
        g.globalAlpha = Math.min(1, st * 1.5);
        sprite(g, 'seal', 0, 0, [-60, -60, 120, 120], seal);
        g.restore();
      }
      drawWren(g, x + 100, y + h - 14, 0.55, 'wave');
      const by = y + h - 40;
      typeText(g, 'climb on', x + w - 300, by, { size: 22, seed: 9, bold: true });
      manicule(g, x + w - 310 + (reduceMotion ? 0 : Math.sin(t * 5) * 3), by - 7, 0.6, 5);
    }
    g.restore();
  }

  function seal(c: CanvasRenderingContext2D): void {
    const r = rng(33);
    const blob: Pt[] = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const rr = 40 + (r() - 0.5) * 9 + (i % 5 === 0 ? 6 : 0);
      blob.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    wash(c, pathOf(blob), RUST, { alpha: 0.95, seed: 34, gran: 0.25, edge: 3 });
    wash(c, ellipsePath(0, 0, 29, 29), '#7a2a1c', { alpha: 0.5, seed: 35, gran: 0.3 });
    inkPoly(c, blob, { w: 0.9, seed: 36, color: rgba(INK, 0.7), overshoot: 0.5 });
    inkCircle(c, 0, 0, 27, { w: 1.4, seed: 37, color: rgba('#f0d8c0', 0.6) });
    nibText(c, 'OT', -18, 13, { size: 30, nib: 5, track: 2, seed: 38, color: rgba('#f0d8c0', 0.75), serif: false });
  }

  // --- the roof --------------------------------------------------------------
  function drawWon(): void {
    wonBg ??= wonLayer();
    g.drawImage(wonBg, 0, 0);
    drawWren(g, 236, 474, 0.9, 'sit');
    sprite(g, 'won-title', 0, 0, [0, 0, 560, 80], (c) => nibText(c, 'THE ROOF', 34, 50, { size: 34, nib: 6, track: 4, seed: 71 }));
    const a = ease(enter(sceneAt, 0.15, 0.45));
    g.save();
    g.translate((1 - a) * 560, 0);
    g.translate(668, 290);
    g.rotate(0.016);
    g.translate(-668, -290);
    sprite(g, 'letter', 0, 0, [400, 40, 540, 520], (c) => {
      const x = 430, y = 62, w = 480, h = 470;
      const pts: Pt[] = [[x, y], [x + w, y + 2], [x + w - 2, y + h], [x + 2, y + h - 3]];
      c.fillStyle = rgba(INK, 0.25);
      c.filter = 'blur(5px)';
      c.fill(pathOf(pts.map(([px, py]) => [px + 6, py + 8] as Pt)));
      c.filter = 'none';
      c.fillStyle = SHEET;
      c.fill(pathOf(pts));
      wash(c, pathOf(pts), '#e3d3ac', { alpha: 0.35, seed: 72, gran: 0.08, edge: 8, dx: 0, dy: 0 });
      inkPoly(c, pts, { w: 0.9, seed: 73, color: rgba(INK, 0.6) });
      for (const fy of [y + h / 3, y + (2 * h) / 3]) inkLine(c, [[x + 4, fy], [x + w - 4, fy + 1]], { w: 0.6, color: rgba(INK, 0.18), seed: fy });
      const body = [
        'Dear Wren,',
        '',
        'every clockmaker must once find her way',
        'out of a stopped clock. You have.',
        '',
        'The shop and all its keys are yours now;',
        'I am off to chase the northern stars.',
        'Wind everything on Sundays.',
        '',
        '                       Fondly,',
        '                       Odo Thistlewick',
      ];
      body.forEach((line, i) => typeText(c, line, x + 30, y + 46 + i * 26, { size: 15, seed: 300 + i }));
      // pen corrections, as Odo would
      inkLine(c, [[x + 225, y + 198], [x + 303, y + 196]], { w: 1.3, seed: 74 });
      nibText(c, 'SOUTHERN', x + 230, y + 188, { size: 10, nib: 1.7, track: 1, seed: 76, serif: false, color: '#3a2a1e' });
      inkLine(c, [[x + 222, y + 192], [x + 226, y + 186], [x + 230, y + 192]], { w: 0.8, seed: 75 });
      inkLine(c, [[x + 260, y + 318], [x + 330, y + 310], [x + 356, y + 318]], { w: 1, seed: 77, taper: 0.5 });
      typeText(c, 'p.s. the cat is called Escapement.', x + 30, y + 350, { size: 13, seed: 78, color: '#3a4f63' });
      coffeeRing(c, x + w - 64, y + h - 46, 24, 79);
    });
    const stats: Array<[string, string]> = [['points', String(score)], ['hints', String(hintsUsed)], ['best', String(save.best)]];
    stats.forEach(([k, v], i) => typeText(g, k + ': ' + v, 462 + i * 150, 438, { size: 15, seed: 90 + i, bold: true }));
    g.restore();
    const b = spots()[0];
    if (enter(sceneAt, 0.8, 0.3) > 0) link(b, 'back to the title', 20);
    if (keyboardMode && focusId === b.id) drawFocus(b);
  }

  function drawSparks(): void {
    for (const p of sparks) {
      const k = Math.min(1, p.life * 2.2);
      const sp = Math.hypot(p.vx, p.vy) || 1;
      const dx = (p.vx / sp) * 9 * k, dy = (p.vy / sp) * 9 * k;
      inkLine(g, [[p.x - dx, p.y - dy], [p.x, p.y]], { w: 1.6 * k, taper: 0.4, wob: 0, seed: 1, color: rgba(INK, 0.8 * k) });
    }
  }

  function drawFade(): void {
    if (fade <= 0) return;
    g.fillStyle = rgba(PAPER, Math.min(1, fade));
    g.fillRect(0, 0, W, H);
  }

  function drawCursor(): void {
    if (!mouse.inside || keyboardMode) return;
    const over = scene === 'story' || scene === 'roomDone' || !!spotAt(mouse.x, mouse.y);
    if (held && scene === 'playing') {
      g.save();
      g.translate(mouse.x + 16, mouse.y + 22);
      g.rotate(reduceMotion ? 0 : Math.sin(t * 4) * 0.06);
      g.scale(0.85, 0.85);
      ITEMS[held].draw(g, t);
      g.restore();
    }
    handCursor(g, mouse.x, mouse.y, over);
  }

  function render(): void {
    g.save();
    switch (scene) {
      case 'title':
        drawTitle();
        break;
      case 'story':
        drawRoom();
        drawHud();
        card('story');
        break;
      case 'playing':
        drawPlaying();
        break;
      case 'roomDone':
        drawRoom();
        drawHud();
        card('done');
        break;
      case 'won':
        drawWon();
        break;
    }
    drawSparks();
    drawFade();
    drawCursor();
    g.restore();
    const wanted = mouse.inside && !keyboardMode ? 'none' : 'default';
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

