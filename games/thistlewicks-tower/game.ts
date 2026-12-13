import { Keyboard } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { ITEMS, findCombo, type ItemId } from './items';
import type { Api, Hotspot, Rect, RoomDef, RoomState, Sfx } from './types';
import { boards, cached, rng } from './art';
import {
  BODY_FONT, BRASS, CREAM, INK, ball, button as kitButton, clamp01, coinButton, easeOutBack, easeOutElastic, flat, hudText,
  letters, lettersWidth, panel, playButton, poly, slab, spring, starPath, sunburst, wobblyRect, wrapText,
} from './flash-art';
import { airship, clockTower, titleFrontLayer, titleSkyLayer, wonFrontLayer, wonSkyLayer } from './scenery';
import { blinkAt, drawWren, drawWrenCached, wrenBadge } from './wren';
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
const MUTE_COIN = { x: 912, y: 46, r: 26 };
const SPARK_COLORS = ['#ffcf2e', '#ff9f1c', '#ff5fa2', '#4fc3ff', '#7bd23a'];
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

interface Confetto {
  x: number;
  y: number;
  vy: number;
  rot: number;
  vr: number;
  flip: number;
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
  const confetti: Confetto[] = [];
  const hoverSprings = new Map<string, { v: number; x: number }>();
  const itemAt = new Map<ItemId, number>();
  const strips = new Map<string, HTMLCanvasElement>();
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sceneAt = 0;
  let viewAt = -10;
  let pressedId = '';
  let pressedAt = -10;
  let shownScore = 0;
  let irisX = W / 2;
  let irisY = H / 2;
  let muteHover = 0;
  const muteSpring = { v: 0, x: 0 };
  let lastHot: string | null = null;
  let titleCache: HTMLCanvasElement | null = null;

  function setScene(next: Scene): void {
    scene = next;
    sceneAt = t;
  }

  function room(): RoomDef {
    return ROOMS[roomIdx];
  }

  function freshRoom(i: number): RoomState {
    const init = ROOMS[i].initial();
    return { flags: init.flags, nums: init.nums, since: {}, view: 'main', inv: [] };
  }

  function play(kind: Sfx | 'combine' | 'win' | 'select' | 'whoosh' | 'pop' | 'hover'): void {
    switch (kind) {
      case 'pop':
        sfx.tone({ freq: 420, slideTo: 980, duration: 0.07, type: 'triangle', volume: 0.16 });
        break;
      case 'hover':
        sfx.tone({ freq: 1180, duration: 0.025, type: 'sine', volume: 0.05 });
        break;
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

  function burst(x: number, y: number, color?: string): void {
    const r = rng(Math.floor(t * 1000) + 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + r() * 0.5;
      const v = 90 + r() * 90;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.5 + r() * 0.3, color: color ?? SPARK_COLORS[i % SPARK_COLORS.length] });
    }
  }

  function spawnConfetto(anywhere: boolean): void {
    confetti.push({
      x: Math.random() * W,
      y: anywhere ? Math.random() * -H : -20,
      vy: 60 + Math.random() * 80,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 8,
      flip: Math.random() * 6,
      color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
    });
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
      burst(480, 220);
      burst(420, 200);
    },
  };

  function labelOf(h: Hotspot): string {
    return typeof h.label === 'function' ? h.label(rs) : h.label;
  }

  /** Every clickable thing in the current scene, in keyboard order. */
  function spots(): Spot[] {
    switch (scene) {
      case 'title': {
        // buttons live in the right third, so the square icon crop (x 180-780) holds only title and hero
        if (save.unlocked <= 1) return [{ id: 'new', x: 806, y: 222, w: 128, h: 128, label: 'New game' }];
        const n = save.unlocked;
        const list: Spot[] = [
          { id: 'new', x: 796, y: 334, w: 148, h: 56, label: 'New game' },
          { id: 'continue', x: 816, y: 152, w: 108, h: 108, label: `Continue: Room ${n}` },
        ];
        for (let i = 0; i < n; i++) list.push({ id: `room-${i + 1}`, x: 870 - (n * 54 - 8) / 2 + i * 54, y: 450, w: 46, h: 54, label: ROOMS[i].name });
        return list;
      }
      case 'story':
        return [{ id: 'begin', x: 0, y: 0, w: W, h: H, label: 'Begin' }];
      case 'roomDone':
        return [{ id: 'next', x: 0, y: 0, w: W, h: H, label: 'Continue' }];
      case 'won':
        return [{ id: 'again', x: 520, y: 520, w: 240, h: 62, label: 'Back to title' }];
      case 'playing': {
        const view = room().views[rs.view] ?? [];
        const list: Spot[] = view.filter((h) => !h.when || h.when(rs)).map((h) => ({ id: h.id, x: h.x, y: h.y, w: h.w, h: h.h, label: labelOf(h) }));
        if (rs.view !== 'main') list.push({ id: 'back', x: 400, y: 376, w: 160, h: 44, label: 'Step back' });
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
    setScene('story');
    fade = reduceMotion ? 0 : 1;
    irisX = W / 2;
    irisY = 220;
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
      for (let i = 0; i < 70; i++) spawnConfetto(true);
      save.cleared = true;
      save.best = Math.max(save.best, score);
      play('win');
    } else {
      setScene('roomDone');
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
        say(roomIdx === 0 ? 'Right. The stair door is locked. Let\'s see what the master left lying about.' : `${room().name}. Let's have a look around.`);
        play('click');
        return;
      case 'roomDone':
        startRoom(roomIdx + 1, score);
        return;
      case 'won':
        setScene('title');
        fade = reduceMotion ? 0 : 1;
        irisX = W / 2;
        irisY = H / 2;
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
          itemAt.set(combo.out, t);
          const r = slotRect(rs.inv.length - 1);
          burst(r.x + r.w / 2, r.y + r.h / 2);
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
    if (scene === 'title' && Math.hypot(p.x - MUTE_COIN.x, p.y - MUTE_COIN.y) < MUTE_COIN.r + 4) {
      sfx.toggleMuted();
      play('pop');
      return;
    }
    const s = spotAt(p.x, p.y);
    if (s) {
      pressedId = s.id;
      pressedAt = t;
      activate(s.id);
    }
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
    if (hot !== lastHot && hot && !keyboardMode && (scene === 'title' || scene === 'won')) play('hover');
    lastHot = hot;
    for (const s of spots()) {
      let sp = hoverSprings.get(s.id);
      if (!sp) hoverSprings.set(s.id, (sp = { v: 0, x: 0 }));
    }
    for (const [id, sp] of hoverSprings) spring(sp, id === hot ? 1 : 0, dt);
    muteHover = spring(muteSpring, scene === 'title' && mouse.inside && Math.hypot(mouse.x - MUTE_COIN.x, mouse.y - MUTE_COIN.y) < MUTE_COIN.r + 4 ? 1 : 0, dt);
    if (scene === 'won' && !reduceMotion && confetti.length < 90 && Math.random() < dt * 30) spawnConfetto(false);
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.y += c.vy * dt;
      c.x += Math.sin(t * 2 + c.rot) * 20 * dt;
      c.rot += c.vr * dt;
      c.flip += dt * 6;
      if (c.y > H + 20 || scene !== 'won') confetti.splice(i, 1);
    }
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
  function hov(id: string): number {
    return hoverSprings.get(id)?.x ?? 0;
  }

  function hoveredId(): string | null {
    if (keyboardMode) return focusId;
    if (!mouse.inside) return null;
    return spotAt(mouse.x, mouse.y)?.id ?? null;
  }

  /** 0..1 entrance progress for something that should pop in `delay` s after `since`. */
  function enter(since: number, delay: number, dur = 0.3): number {
    if (reduceMotion) return 1;
    return clamp01((t - since - delay) / dur);
  }

  function popScale(p: number): number {
    return p >= 1 ? 1 : easeOutBack(p, 2.4);
  }

  function candy(s: Spot, label: string, color: string, appear = 1): void {
    if (appear <= 0) return;
    g.save();
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    g.translate(cx, cy);
    const k = popScale(appear);
    g.scale(k, k);
    g.translate(-cx, -cy);
    kitButton(g, s, label, { color, ink: INK, hover: hov(s.id), pressed: pressedId === s.id && t - pressedAt < 0.12, seed: s.x + s.y });
    g.restore();
  }

  function drawFocusRing(s: Spot): void {
    g.save();
    g.lineJoin = 'round';
    const p = wobblyRect(s.x - 4, s.y - 4, s.w + 8, s.h + 8, 10, 0, 1);
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.stroke(p);
    g.strokeStyle = BRASS;
    g.lineWidth = 4;
    g.setLineDash([12, 8]);
    g.lineDashOffset = -t * 30;
    g.stroke(p);
    g.restore();
    // a bouncing arrow over the focused thing
    const ax = s.x + s.w / 2, ay = Math.max(16, s.y - 14 - Math.abs(Math.sin(t * 6)) * 8);
    flat(g, poly([ax - 11, ay - 14, ax + 11, ay - 14, ax, ay]), BRASS, 3);
  }

  /** The hand-lettered two-line logo, sized so THISTLEWICK'S fits the square icon crop. */
  function titleLetters(cg: CanvasRenderingContext2D, appear: number, time: number): void {
    const base = { ink: INK, weight: 27, outline: 9, depth: 14, tracking: -6, time };
    const w1 = lettersWidth('THISTLEWICK\'S', { size: 100, fill: BRASS, ...base });
    const s1 = Math.min(84, (590 / w1) * 100);
    letters(cg, 'THISTLEWICK\'S', 480, 70, { size: s1, fill: BRASS, seed: 21, appear, ...base });
    letters(cg, 'TOWER', 480, 178, { size: 112, fill: '#ff9f1c', seed: 8, appear: clamp01(appear * 1.25 - 0.1), ...base, depth: 16 });
  }

  function drawTitle(): void {
    const since = sceneAt;
    g.drawImage(titleSkyLayer(), 0, 0);
    sunburst(g, 480, 360, 760, 20, '#fff6d8', reduceMotion ? 0 : t * 0.15, 0.32);
    g.drawImage(titleFrontLayer(), 0, 0);
    const look = mouse.inside && !keyboardMode ? clamp01((mouse.x - 100) / 860) * 2 - 1 : 0.6;
    clockTower(g, t, look, blinkAt(t, 3.3));
    // the hero, centred in the square crop
    const lx = mouse.inside && !keyboardMode ? Math.max(-1, Math.min(1, (mouse.x - 480) / 300)) : 0.15;
    const ly = mouse.inside && !keyboardMode ? Math.max(-1, Math.min(1, (mouse.y - 360) / 200)) : 0;
    const hop = enter(since, 0.05, 0.5);
    const land = reduceMotion ? 0 : hop < 1 ? -0.18 * Math.sin(hop * Math.PI) : 0;
    drawWrenCached(g, 480, 590, 1.0, { t, blink: blinkAt(t), lookX: lx, lookY: ly, mouth: 0.45, key: true, squash: land });
    // the hand-lettered title
    const appear = enter(since, 0, 0.6);
    if (appear < 1) titleLetters(g, appear, reduceMotion ? 0 : t);
    else {
      titleCache ??= cached(W, 270, (cg) => titleLetters(cg, 1, 0));
      g.drawImage(titleCache, 0, reduceMotion ? 0 : Math.sin(t * 2.4) * 3);
    }

    // right third: play, new game, rooms
    for (const s of spots()) {
      const k = s.id === 'new' ? 0 : s.id === 'continue' ? 1 : 2 + Number(s.id.slice(5));
      const a = enter(since, 0.35 + k * 0.06, 0.3);
      const round = (s.id === 'continue') || (s.id === 'new' && save.unlocked <= 1);
      if (round) {
        g.save();
        const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
        const sc = a >= 1 ? 1 : easeOutElastic(a);
        g.translate(cx, cy);
        g.scale(sc, sc);
        g.rotate(Math.sin(t * 2.2) * 0.03 * hov(s.id));
        playButton(g, 0, 0, s.w / 2 - 4, '#7bd23a', hov(s.id), INK);
        g.restore();
        hudText(g, s.id === 'new' ? 'PLAY' : `ROOM ${save.unlocked}`, cx, s.y + s.h + 22, 22, '#ffffff', INK, 'center');
      } else if (s.id === 'new') candy(s, 'NEW GAME', '#ff9f1c', a);
      else {
        const n = Number(s.id.slice(5));
        candy(s, String(n), ['#4fc3ff', '#ff5fa2', '#8a5cff'][n - 1], a);
      }
    }
    if (save.unlocked > 1) hudText(g, 'ROOMS', 870, 430, 16, CREAM, INK, 'center');
    if (save.cleared) {
      flat(g, starPath(806, 556, 16), BRASS, 3);
      hudText(g, `BEST ${save.best}`, 828, 556, 18, '#ffffff', INK, 'left');
    }
    coinButton(g, MUTE_COIN.x, MUTE_COIN.y, MUTE_COIN.r, sfx.isMuted ? 'mute' : 'sound', muteHover);
  }

  /** A story or room-cleared card: a stitched parchment that drops in, with a drawn button. */
  function card(kicker: string, title: string, body: string, footer: string): void {
    g.fillStyle = 'rgba(43,21,8,0.42)';
    g.fillRect(0, 0, W, H);
    const a = enter(sceneAt, 0, 0.38);
    const drop = (1 - easeOutBack(a, 1.6)) * -560;
    g.save();
    g.translate(0, drop);
    panel(g, { x: 190, y: 52, w: 580, h: 476 }, { color: CREAM, ink: INK, tilt: -0.012, seed: 7 });
    hudText(g, kicker, 480, 104, 18, '#ff9f1c', INK, 'center');
    letters(g, title, 480, 156, { size: Math.min(50, (500 / lettersWidth(title, { size: 100, fill: '#4fc3ff', tracking: -4 })) * 100), fill: '#4fc3ff', ink: INK, tracking: -4, depth: 10, seed: 5 });
    g.fillStyle = INK;
    g.font = `bold 16px ${BODY_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    let y = 214;
    for (const line of wrapText(g, body, 500)) {
      g.fillText(line, 480, y);
      y += line ? 23 : 10;
    }
    const bob = reduceMotion ? 0 : Math.sin(t * 4) * 0.25 + 0.25;
    kitButton(g, { x: 380, y: 452, w: 200, h: 58 }, footer, { color: '#7bd23a', ink: INK, hover: bob, seed: 4 });
    g.restore();
  }

  function drawRoom(): void {
    room().draw(g, rs, t);
    if (rs.view !== 'main') {
      const a = enter(viewAt, 0, 0.26);
      g.save();
      if (a < 1) {
        const k = 0.6 + 0.4 * easeOutBack(a, 2);
        g.translate(480, 220);
        g.scale(k, k);
        g.translate(-480, -220);
      }
      room().drawCloseup(g, rs, t);
      const back = spots().find((s) => s.id === 'back');
      if (back) candy(back, 'BACK', '#ff9f1c');
      g.restore();
    }
  }

  function drawUi(): void {
    // caption shelf: Wren's badge and her speech bubble
    boardsStrip(SCENE_H, INV_Y - SCENE_H, '#c98a4b', 1);
    const age = t - messageAt;
    const hint = message.startsWith('Hint:');
    const talking = message && age < Math.min(2.2, message.length * 0.03) ? 0.2 + 0.5 * Math.abs(Math.sin(t * 13)) : 0.3;
    wrenBadge(g, 34, 466, 24, t, talking);
    if (message) {
      const a = enter(messageAt, 0, 0.18);
      g.save();
      const k = 0.92 + 0.08 * popScale(a);
      g.translate(72, 467);
      g.scale(k, k);
      g.translate(-72, -467);
      const bub = wobblyRect(72, 444, 878, 46, 14, 1, 3);
      g.fillStyle = hint ? '#c8efff' : CREAM;
      g.fill(bub);
      g.fill(poly([76, 458, 60, 470, 76, 474]));
      g.lineWidth = 3;
      g.lineJoin = 'round';
      g.strokeStyle = INK;
      g.stroke(bub);
      g.fillStyle = hint ? '#c8efff' : CREAM;
      g.fillRect(70, 458, 10, 18);
      g.beginPath();
      g.moveTo(73, 457); g.lineTo(58, 470); g.lineTo(73, 477);
      g.stroke();
      let size = 16;
      g.font = `bold ${size}px ${BODY_FONT}`;
      let lines = wrapText(g, message, 850);
      if (lines.length > 2) {
        size = 13;
        g.font = `bold ${size}px ${BODY_FONT}`;
        lines = wrapText(g, message, 860);
      }
      const lh = size + 3;
      g.fillStyle = INK;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const y0 = 467 - ((Math.min(3, lines.length) - 1) * lh) / 2;
      lines.slice(0, 3).forEach((line, i) => g.fillText(line, 90, y0 + i * lh + 1));
      g.restore();
    }

    // the inventory shelf
    boardsStrip(INV_Y, H - INV_Y, '#b8743a', 2);
    g.fillStyle = BRASS;
    g.fillRect(0, INV_Y, W, 6);
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(0, INV_Y); g.lineTo(W, INV_Y);
    g.moveTo(0, INV_Y + 6); g.lineTo(W, INV_Y + 6);
    g.stroke();
    for (let i = 0; i < SLOT.count; i++) {
      const r = slotRect(i);
      const item = rs.inv[i];
      const isHeld = !!item && item === held;
      const hv = item ? hov(`inv:${item}`) : 0;
      g.save();
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      g.translate(cx, cy - (isHeld ? 4 : 0));
      g.scale(1 + hv * 0.06, 1 + hv * 0.06);
      g.translate(-cx, -cy);
      g.fillStyle = 'rgba(43,21,8,0.3)';
      g.fill(wobblyRect(r.x + 3, r.y + 6, r.w - 4, r.h - 6, 12, 1, i + 1));
      slab(g, r.x, r.y + 2, r.w - 4, r.h - 6, isHeld ? '#ffe36b' : item ? CREAM : '#9c5a2a', { r: 12, line: 3, wobble: 1, seed: i + 1, shade: item ? 0.1 : 0.2 });
      ball(g, r.x + 12, r.y + 13, 9, 9, BRASS, { line: 2, gloss: false, shade: 0 });
      g.fillStyle = INK;
      g.font = `900 13px ${BODY_FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), r.x + 12, r.y + 14);
      if (item && !(isHeld && !keyboardMode && mouse.inside)) {
        g.save();
        g.translate(r.x + r.w / 2 - 2, r.y + r.h / 2 + 2);
        const born = itemAt.get(item) ?? -9;
        const pop = enter(born, 0, 0.3);
        g.scale(popScale(pop), popScale(pop));
        ITEMS[item].draw(g, t);
        g.restore();
      }
      g.restore();
    }
    for (const s of spots()) {
      if (s.id !== 'hint' && s.id !== 'mute') continue;
      const cx = s.x + s.w / 2;
      coinButton(g, cx, s.y + 30, 25, s.id === 'hint' ? 'hint' : sfx.isMuted ? 'mute' : 'sound', hov(s.id), s.id === 'hint' ? '#4fc3ff' : BRASS);
      hudText(g, s.id === 'hint' ? 'HINT' : sfx.isMuted ? 'MUTED' : 'SOUND', cx, s.y + 70, 15, '#ffffff', INK, 'center');
    }
    if (rs.view !== 'main') return;
    // room plate and score
    slab(g, W - 262, 6, 252, 36, CREAM, { r: 10, line: 3, wobble: 1, seed: 9, shade: 0.12 });
    hudText(g, room().name.toUpperCase(), W - 248, 25, 15, '#ff9f1c', INK, 'left');
    flat(g, starPath(W - 92, 24, 11), BRASS, 2.5);
    hudText(g, String(Math.round(shownScore)), W - 76, 25, 17, '#ffffff', INK, 'left');
  }

  function boardsStrip(y: number, h: number, wood: string, seed: number): void {
    const key = `${y}:${h}:${wood}`;
    let c = strips.get(key);
    if (!c) {
      c = cached(W, h, (cg) => {
        boards(cg, 0, 0, W, h, wood, false, h > 60 ? 35 : 27, seed);
      });
      strips.set(key, c);
    }
    g.drawImage(c, 0, y);
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(0, y); g.lineTo(W, y);
    g.stroke();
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
    g.font = `bold 15px ${BODY_FONT}`;
    const w = g.measureText(text).width + 26;
    const x = Math.max(6, Math.min(W - w - 6, ax - w / 2));
    const y = Math.max(6, ay - 48);
    g.fillStyle = 'rgba(43,21,8,0.3)';
    g.fill(wobblyRect(x + 3, y + 4, w, 30, 10, 0, 2));
    slab(g, x, y, w, 30, '#ffe36b', { r: 10, line: 3, shade: 0.1, seed: 2 });
    g.fillStyle = INK;
    g.font = `bold 15px ${BODY_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x + w / 2, y + 16);
  }

  function drawPlaying(): void {
    drawRoom();
    const id = keyboardMode ? focusId : null;
    const focused = id ? spots().find((s) => s.id === id) : null;
    if (focused) drawFocusRing(focused);
    drawUi();
    tooltip();
    if (held) {
      const f = keyboardMode ? focused : null;
      const x = f ? f.x + f.w / 2 + 26 : mouse.x + 20;
      const y = f ? f.y + f.h / 2 + 18 : mouse.y + 20;
      if (f || mouse.inside) {
        g.save();
        g.translate(x, y);
        g.rotate(Math.sin(t * 5) * 0.08);
        g.scale(0.8, 0.8);
        ITEMS[held].draw(g, t);
        g.restore();
        if (!f) {
          flat(g, starPath(mouse.x, mouse.y, 7, 0.45, 4, 0), '#ffffff', 2.5);
        }
      }
    }
  }

  function drawWon(): void {
    g.drawImage(wonSkyLayer(), 0, 0);
    sunburst(g, 150, 640, 900, 22, '#fff6d8', reduceMotion ? 0 : t * 0.12, 0.35);
    ball(g, 150, 600, 110, 110, '#ffcf2e', { line: 5, shade: 0.08, gloss: false });
    airship(g, 260 - ((t * 6) % 400) * 0.4, 120 + Math.sin(t * 0.7) * 6, 0.8, t);
    g.drawImage(wonFrontLayer(), 0, 0);
    const hopPh = reduceMotion ? 0.5 : (t * 1.4) % 1;
    const hop = Math.max(0, Math.sin(hopPh * Math.PI * 2)) * 26;
    const sq = reduceMotion ? 0 : hopPh > 0.5 && hopPh < 0.62 ? -0.2 : hop > 2 ? 0.12 : 0;
    drawWren(g, 160, 530 - hop, 0.78, { t, blink: blinkAt(t), lookX: 0.6, lookY: -0.3, mouth: 0.8, wave: true, letter: true, squash: sq });

    letters(g, 'YOU ESCAPED!', 640, 66, { size: 62, fill: ['#ffcf2e', '#ff9f1c', '#ff5fa2', '#4fc3ff', '#7bd23a'], ink: INK, tracking: -5, depth: 14, seed: 12, appear: enter(sceneAt, 0, 0.6), time: reduceMotion ? 0 : t });
    const a = enter(sceneAt, 0.2, 0.4);
    g.save();
    g.translate((1 - easeOutBack(a, 1.6)) * 700, 0);
    panel(g, { x: 360, y: 126, w: 560, h: 370 }, { color: CREAM, ink: INK, tilt: 0.014, seed: 4 });
    g.fillStyle = INK;
    g.font = `bold 17px ${BODY_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const letter =
      'Tied to the weathervane is an envelope with your name on it:\n' +
      '"Dear Wren, every clockmaker must once find her way out of a stopped clock. You have. ' +
      'The shop and all its keys are yours now; I am off to chase the southern stars. Wind everything on Sundays. Fondly, Odo Thistlewick."';
    let y = 172;
    for (const line of wrapText(g, letter, 490)) {
      g.fillText(line, 640, y);
      y += line ? 25 : 10;
    }
    const stats: Array<[string, string]> = [['SCORE', String(score)], ['HINTS', String(hintsUsed)], ['BEST', String(save.best)]];
    stats.forEach(([k, v], i) => {
      const sx = 470 + i * 170;
      const pop = popScale(enter(sceneAt, 0.6 + i * 0.12, 0.25));
      g.save();
      g.translate(sx, 440);
      g.scale(pop, pop);
      hudText(g, k, 0, -16, 15, '#ff9f1c', INK, 'center');
      hudText(g, v, 0, 12, 26, '#ffffff', INK, 'center');
      g.restore();
    });
    g.restore();
    const appearBtn = enter(sceneAt, 0.8, 0.3);
    for (const s of spots()) candy(s, 'BACK TO TITLE', '#7bd23a', appearBtn);
    for (const c of confetti) {
      g.save();
      g.translate(c.x, c.y);
      g.rotate(c.rot);
      g.scale(1, Math.cos(c.flip));
      flat(g, poly([-6, -3, 6, -3, 6, 3, -6, 3]), c.color, 2);
      g.restore();
    }
  }

  function drawSparks(): void {
    for (const p of sparks) {
      const k = Math.min(1, p.life * 2.5);
      flat(g, starPath(p.x, p.y, 7 * k, 0.45, 5, p.life * 4), p.color, 2);
    }
  }

  function drawIris(): void {
    if (fade <= 0) return;
    const r = (1 - Math.min(1, fade)) * 620;
    g.save();
    g.beginPath();
    g.rect(0, 0, W, H);
    g.arc(irisX, irisY, Math.max(0.1, r), 0, Math.PI * 2, true);
    g.fillStyle = INK;
    g.fill('evenodd');
    g.restore();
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
        card(`ROOM ${roomIdx + 1} OF 3`, room().name, room().intro, 'BEGIN');
        break;
      case 'playing':
        drawPlaying();
        break;
      case 'roomDone':
        drawRoom();
        drawUi();
        card('ESCAPED!', `${room().name} solved`, `${room().outro}\n\nScore so far: ${score}. Progress saved.`, 'CLIMB ON');
        break;
      case 'won':
        drawWon();
        break;
    }
    drawSparks();
    drawIris();
    g.restore();
    const hover = !keyboardMode && mouse.inside ? spotAt(mouse.x, mouse.y) : null;
    const overCoin = scene === 'title' && mouse.inside && Math.hypot(mouse.x - MUTE_COIN.x, mouse.y - MUTE_COIN.y) < MUTE_COIN.r + 4;
    const wanted = scene === 'playing' && held && mouse.inside ? 'none' : (hover && scene !== 'story' && scene !== 'roomDone') || overCoin ? 'pointer' : 'default';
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
