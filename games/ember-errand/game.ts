import { Keyboard, SINGLE_PLAYER } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { LEVELS } from './levels';
import { EMBER_R, segCross, segDist, World, WORLD_H, WORLD_W, type LoseReason, type Rope, type Solid } from './physics';
import {
  C,
  coinButton,
  drawAnchor,
  drawCord,
  drawEmber,
  drawHearth,
  drawIce,
  drawPool,
  drawSpark,
  drawSnore,
  drawSpring,
  drawStar,
  drawThorns,
  drawVent,
  drawWall,
  INK,
  keycap,
  levelTile,
  paintKnoll,
  paintLand,
  paintSky,
  pine,
  pointerArrow,
  woodSign,
  type Glyph,
  type Mood,
} from './art';
import { button, clamp01, easeOutBack, easeOutElastic, hudText, letters, lettersWidth, panel, playButton, spring, sunburst, wobblyRect, type Box, type LetterOpts } from './flash-art';

const SLUG = 'ember-errand';
const TITLE = 'Ember Errand';
const POINTS_PER_LEVEL = 100;
const POINTS_PER_SPARK = 50;

type Scene = 'title' | 'howto' | 'select' | 'playing' | 'won' | 'lost' | 'complete';

interface Save {
  unlocked: number;
  /** Best sparks per level index, -1 = not cleared. */
  sparks: number[];
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
  kind: 'dot' | 'shard' | 'steam' | 'star' | 'confetti';
  rot: number;
}

interface Floater {
  text: string;
  x: number;
  y: number;
  life: number;
}

/** `order` is fixed per target (anchor or block x), so keyboard cycling never reshuffles mid-swing. */
type Target = { kind: 'rope' | 'ice'; index: number; x: number; y: number; order: number };

const keyOf = (t: Target): string => `${t.kind}${t.index}`;

const LOSE_TEXT: Record<LoseReason, string> = {
  water: 'Fizzled out in meltwater',
  thorns: 'Snagged on frost thorns',
  fell: 'Lost in the deep snow',
  stuck: 'The ember ran out of road',
};

const LOSE_HEAD: Record<LoseReason, string> = {
  water: 'FIZZLE!',
  thorns: 'OUCH!',
  fell: 'WHOOPS!',
  stuck: 'STUCK!',
};

interface Circle {
  cx: number;
  cy: number;
  r: number;
}

const TITLE_PLAY: Circle = { cx: 868, cy: 318, r: 62 };
const TITLE_HOW: Box = { x: 786, y: 418, w: 164, h: 62 };
const TITLE_SOUND: Circle = { cx: 916, cy: 44, r: 25 };
const SELECT_BACK: Circle = { cx: 44, cy: 44, r: 25 };
const SELECT_SOUND: Circle = { cx: 916, cy: 44, r: 25 };
const SELECT_PLAY: Circle = { cx: 820, cy: 470, r: 54 };
const HUD_BACK: Circle = { cx: WORLD_W - 142, cy: 27, r: 19 };
const HUD_RESTART: Circle = { cx: WORLD_W - 94, cy: 27, r: 19 };
const HUD_SOUND: Circle = { cx: WORLD_W - 46, cy: 27, r: 19 };
const WON_NEXT: Box = { x: 282, y: 372, w: 150, h: 60 };
const WON_REPLAY: Box = { x: 444, y: 372, w: 132, h: 60 };
const WON_MAP: Box = { x: 588, y: 372, w: 92, h: 60 };
const LOST_RETRY: Box = { x: 318, y: 372, w: 190, h: 60 };
const LOST_MAP: Box = { x: 524, y: 372, w: 118, h: 60 };
const COMPLETE_MAP: Box = { x: 370, y: 448, w: 220, h: 62 };
const HOWTO_BACK: Box = { x: 690, y: 470, w: 150, h: 60 };

const inCircle = (c: Circle, x: number, y: number, pad = 4) => Math.hypot(x - c.cx, y - c.cy) <= c.r + pad;
const inBox = (b: Box, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W * dpr;
  canvas.height = WORLD_H * dpr;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', `${TITLE} game canvas`);
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Static layers are painted once (or once per level) and blitted every frame. */
  function layer(paint?: (g: CanvasRenderingContext2D) => void): { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } {
    const c = document.createElement('canvas');
    c.width = WORLD_W * dpr;
    c.height = WORLD_H * dpr;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    paint?.(g);
    return { canvas: c, g };
  }
  const skyLayer = layer(paintSky);
  const landLayer = layer((g) => paintLand(g, { soft: true }));
  /** Menus: sky + bold land in one opaque layer; the title adds its knoll on a transparent one. */
  const menuLayer = layer((g) => {
    paintSky(g);
    paintLand(g, { ground: false });
  });
  const titleBack = layer((g) => {
    paintLand(g, { ground: false });
    paintKnoll(g);
    pine(g, 150, 540, 170, '#3fae6a', INK);
  });
  /** Per level: sky, land, thorns, walls and pegs in one opaque layer. */
  const levelLayer = layer();
  const selectLayer = layer();
  let selectKey = '';

  interface Sprite {
    c: HTMLCanvasElement;
    w: number;
    h: number;
    ox: number;
    oy: number;
  }
  const sprites = new Map<string, Sprite>();
  /** Small cached bitmaps for props that repeat unchanged every frame. Paint around (0, 0). */
  function sprite(key: string, w: number, h: number, ox: number, oy: number, paint: (g: CanvasRenderingContext2D) => void): Sprite {
    let s = sprites.get(key);
    if (!s) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * dpr);
      c.height = Math.ceil(h * dpr);
      const g = c.getContext('2d')!;
      g.scale(dpr, dpr);
      g.translate(ox, oy);
      paint(g);
      s = { c, w, h, ox, oy };
      sprites.set(key, s);
    }
    return s;
  }
  function blit(s: Sprite, x: number, y: number, scale = 1, rot = 0, target = ctx): void {
    if (scale === 1 && rot === 0) {
      target.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h);
      return;
    }
    target.save();
    target.translate(x, y);
    target.rotate(rot);
    target.scale(scale, scale);
    target.drawImage(s.c, -s.ox, -s.oy, s.w, s.h);
    target.restore();
  }
  /** Bubble lettering, rendered once per text and style. */
  function bubble(target: CanvasRenderingContext2D, text: string, x: number, y: number, o: LetterOpts): void {
    const key = `L:${text}:${o.size}:${String(o.fill)}:${o.seed}:${o.tracking}:${o.weight}:${o.depth}`;
    const w = lettersWidth(text, o) + o.size * 1.4;
    const h = o.size * 2.4;
    const s = sprite(key, w, h, w / 2, h * 0.45, (g) => letters(g, text, 0, 0, { ...o, align: 'center', appear: undefined, time: undefined }));
    target.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h);
  }
  function star(x: number, y: number, r: number, filled: boolean, rot = 0, scale = 1, target = ctx): void {
    const s = sprite(`star:${r}:${filled}`, r * 2 + 10, r * 2 + 10, r + 5, r + 5, (g) => drawStar(g, 0, 0, r, filled));
    blit(s, x, y, scale, rot, target);
  }
  function coin(c: Circle, glyph: Glyph, hover: number): void {
    const s = sprite(`coin:${glyph}:${c.r}`, c.r * 2 + 12, c.r * 2 + 16, c.r + 6, c.r + 6, (g) => coinButton(g, 0, 0, c.r, glyph, 0));
    blit(s, c.cx, c.cy, 1 + hover * 0.12, hover * 0.08);
  }
  function spark(x: number, y: number, t: number): void {
    const bob = reduceMotion ? 0 : Math.sin(t * 3 + x * 0.05) * 2.5;
    ctx.fillStyle = 'rgba(255,207,46,0.3)';
    ctx.beginPath();
    ctx.arc(x, y + bob, 19 + Math.sin(t * 5 + x) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    const s = sprite('spark', 44, 44, 22, 22, (g) => drawSpark(g, 0, 0, 0, false));
    blit(s, x, y + bob, 1, reduceMotion ? 0 : Math.sin(t * 2 + x) * 0.18);
  }
  function hearth(hx: number, hy: number, lit: number, t: number, wake: number, look: { x: number; y: number }, scale = 1): void {
    if (lit > 0 || wake > 0.5) {
      drawHearth(ctx, hx, hy, lit, t, wake, look, scale);
      return;
    }
    const s = sprite(`hearth:${scale}`, 140 * scale, 100 * scale, 70 * scale, 44 * scale, (g) => drawHearth(g, 0, 0, 0, 0, 0, { x: 0, y: 0 }, scale, false));
    blit(s, hx, hy);
    drawSnore(ctx, hx, hy, t, scale);
  }

  const keys = new Keyboard();
  const p1 = keys.player(SINGLE_PLAYER);
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, sparks: [] });
  const save = store.load();
  save.unlocked = Math.max(1, Math.min(LEVELS.length, Math.floor(save.unlocked) || 1));
  if (!Array.isArray(save.sparks)) save.sparks = [];

  let scene: Scene = 'title';
  let sceneTime = 0;
  let irisTime = 1;
  let irisAt = { x: WORLD_W / 2, y: WORLD_H / 2 };
  let time = 0;
  let levelIndex = Math.min(save.unlocked, LEVELS.length) - 1;
  let cursor = levelIndex;
  let world = new World(LEVELS[levelIndex]);
  let selKey = '';
  let stillTime = 0;
  let hearthLit = 0;
  let shake = 0;
  let springSquash = new Map<Solid, number>();
  let lastScore = 0;
  let titleFocus = 0;
  let hoverId = '';
  const hovers = new Map<string, { v: number; x: number }>();
  const emberSquash = { v: 0, x: 0 };
  let blinkAt = 2 + Math.random() * 3;
  let blinkUntil = 0;
  const particles: Particle[] = [];
  const floaters: Floater[] = [];

  const pointer = { x: 0, y: 0, down: false, lastX: 0, lastY: 0, active: false };

  function totalScore(): number {
    let s = 0;
    for (const sp of save.sparks) if (typeof sp === 'number' && sp >= 0) s += POINTS_PER_LEVEL + sp * POINTS_PER_SPARK;
    return s;
  }

  function persist(): void {
    store.save(save);
  }

  function setScene(next: Scene): void {
    if (next !== 'won' && next !== 'lost' && next !== 'complete' && !(next === 'playing' && scene === 'playing')) {
      irisTime = 0;
      irisAt = next === 'playing' ? { x: world.ember.x, y: world.ember.y } : { x: WORLD_W / 2, y: WORLD_H / 2 };
    }
    scene = next;
    sceneTime = 0;
  }

  function buildLevelLayer(): void {
    const g = levelLayer.g;
    g.drawImage(skyLayer.canvas, 0, 0, WORLD_W, WORLD_H);
    g.drawImage(landLayer.canvas, 0, 0, WORLD_W, WORLD_H);
    for (const z of world.def.thorns ?? []) drawThorns(g, z);
    for (const s of world.solids) if (s.kind === 'wall') drawWall(g, s);
    for (const r of world.ropes) drawAnchor(g, r.anchor.x, r.anchor.y);
  }

  function startLevel(i: number): void {
    levelIndex = Math.max(0, Math.min(LEVELS.length - 1, i));
    cursor = levelIndex;
    world = new World(LEVELS[levelIndex]);
    buildLevelLayer();
    selKey = '';
    stillTime = 0;
    hearthLit = 0;
    springSquash = new Map();
    particles.length = 0;
    floaters.length = 0;
    setScene('playing');
  }
  buildLevelLayer();

  function targets(): Target[] {
    const list: Target[] = [];
    for (const r of world.ropes) {
      if (!r.attached) continue;
      const mid = r.nodes[Math.floor(r.nodes.length / 2)];
      list.push({ kind: 'rope', index: r.index, x: mid.x, y: mid.y, order: r.anchor.x });
    }
    for (const s of world.solids) if (s.kind === 'ice' && s.alive) list.push({ kind: 'ice', index: s.index, x: s.cx, y: s.cy, order: s.cx });
    return list.sort((a, b) => a.order - b.order || a.index - b.index);
  }

  function act(t: Target, seg?: number): void {
    if (t.kind === 'rope') world.cut(t.index, seg);
    else world.shatter(t.index);
  }

  function burst(x: number, y: number, n: number, color: string, speed: number, kind: Particle['kind'] = 'dot', gravity = 500): void {
    for (let i = 0; i < n && particles.length < 400; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const max = 0.5 + Math.random() * 0.6;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: max, max, size: 3 + Math.random() * 3, color, gravity, kind, rot: Math.random() * 6 });
    }
  }

  function kickEmber(amount: number): void {
    if (reduceMotion) return;
    emberSquash.x = Math.min(emberSquash.x, -amount);
    emberSquash.v = 0;
  }

  function pop(): void {
    sfx.tone({ freq: 520, slideTo: 880, duration: 0.07, type: 'sine', volume: 0.12 });
  }

  function toggleSound(): void {
    sfx.toggleMuted();
    pop();
  }

  function handleEvents(): void {
    for (const e of world.events) {
      switch (e.type) {
        case 'cut':
          sfx.noise({ duration: 0.08, filterFreq: 5000, filterTo: 1800, volume: 0.25 });
          sfx.tone({ freq: 1300, slideTo: 700, duration: 0.07, type: 'triangle', volume: 0.12 });
          burst(e.x, e.y, 8, C.rope, 120, 'dot', 300);
          break;
        case 'shatter': {
          sfx.noise({ duration: 0.25, filterFreq: 6000, filterTo: 900, volume: 0.3 });
          sfx.sequence([2093, 1760, 2637], 0.04, { type: 'triangle', volume: 0.08 });
          const c = Math.cos(e.angle);
          const s = Math.sin(e.angle);
          const n = Math.min(22, Math.round((e.w * e.h) / 110) + 7);
          for (let i = 0; i < n && particles.length < 400; i++) {
            const lx = (Math.random() - 0.5) * e.w;
            const ly = (Math.random() - 0.5) * e.h;
            const max = 0.7 + Math.random() * 0.5;
            particles.push({
              x: e.x + lx * c - ly * s,
              y: e.y + lx * s + ly * c,
              vx: (Math.random() - 0.5) * 220,
              vy: -Math.random() * 180,
              life: max,
              max,
              size: 6 + Math.random() * 7,
              color: C.ice,
              gravity: 900,
              kind: 'shard',
              rot: Math.random() * 6,
            });
          }
          shake = Math.max(shake, 3);
          break;
        }
        case 'spark':
          sfx.sequence([1318, 1760, 2349], 0.05, { type: 'sine', volume: 0.14 });
          burst(e.x, e.y, 7, C.flame, 170, 'star', 200);
          floaters.push({ text: `+${POINTS_PER_SPARK}`, x: e.x, y: e.y - 10, life: 0.9 });
          break;
        case 'bounce': {
          sfx.tone({ freq: 180, slideTo: 520, duration: 0.18, type: 'sine', volume: 0.3 });
          let best: Solid | null = null;
          let bd = Infinity;
          for (const s of world.solids) {
            if (s.kind !== 'spring') continue;
            const d = Math.hypot(s.cx - e.x, s.cy - e.y);
            if (d < bd) {
              bd = d;
              best = s;
            }
          }
          if (best) springSquash.set(best, 1);
          kickEmber(0.3);
          break;
        }
        case 'thud':
          if (e.speed > 260) sfx.noise({ duration: 0.06, filterFreq: 600, volume: Math.min(0.25, e.speed / 3000) });
          if (e.speed > 140) kickEmber(Math.min(0.32, e.speed / 1600));
          burst(e.x, e.y + EMBER_R, 3, C.snow, 60, 'dot', 300);
          break;
        case 'win':
          onWin();
          break;
        case 'lose':
          onLose(e.reason, e.x, e.y);
          break;
      }
    }
    world.events.length = 0;
  }

  function onWin(): void {
    const i = levelIndex;
    const prev = typeof save.sparks[i] === 'number' ? save.sparks[i] : -1;
    save.sparks[i] = Math.max(prev, world.sparksTaken);
    for (let k = 0; k < LEVELS.length; k++) if (typeof save.sparks[k] !== 'number') save.sparks[k] = -1;
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, i + 2));
    persist();
    lastScore = POINTS_PER_LEVEL + world.sparksTaken * POINTS_PER_SPARK;
    hearthLit = 0.01;
    burst(world.hearth.x, world.hearth.y - 20, 18, C.flame, 260, 'star', 300);
    burst(world.hearth.x, world.hearth.y - 20, 14, C.flameOuter, 220, 'dot', 300);
    sfx.sequence([523, 659, 784, 1046], 0.09, { type: 'triangle', volume: 0.25 });
    sfx.noise({ duration: 0.7, filterFreq: 900, filterTo: 300, volume: 0.12, delay: 0.05 });
    setScene('won');
  }

  function onLose(reason: LoseReason, x: number, y: number): void {
    if (reason === 'water') {
      sfx.noise({ duration: 0.6, filterFreq: 3000, filterTo: 400, volume: 0.3 });
      for (let i = 0; i < 12; i++) particles.push({ x: x + (Math.random() - 0.5) * 24, y, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 60, life: 1.2, max: 1.2, size: 8 + Math.random() * 8, color: '#ffffff', gravity: -20, kind: 'steam', rot: 0 });
    } else if (reason === 'thorns') {
      sfx.tone({ freq: 300, slideTo: 90, duration: 0.35, type: 'sawtooth', volume: 0.18 });
      burst(x, y, 16, C.flameShade, 200);
    } else {
      sfx.tone({ freq: 400, slideTo: 120, duration: 0.5, type: 'triangle', volume: 0.2 });
    }
    shake = 5;
    setScene('lost');
  }

  function cutAlong(ax: number, ay: number, bx: number, by: number): void {
    for (const r of world.ropes) {
      if (!r.attached) continue;
      for (let i = 0; i < r.nodes.length - 1; i++) {
        if (segCross({ x: ax, y: ay }, { x: bx, y: by }, r.nodes[i], r.nodes[i + 1])) {
          world.cut(r.index, i);
          break;
        }
      }
    }
  }

  function targetAt(x: number, y: number): Target | null {
    const list = targets();
    for (const t of list) {
      if (t.kind !== 'ice') continue;
      const s = world.solids.find((q) => q.kind === 'ice' && q.index === t.index)!;
      const c = Math.cos(-s.angle);
      const sn = Math.sin(-s.angle);
      const lx = (x - s.cx) * c - (y - s.cy) * sn;
      const ly = (x - s.cx) * sn + (y - s.cy) * c;
      if (Math.abs(lx) <= s.w / 2 + 6 && Math.abs(ly) <= s.h / 2 + 6) return t;
    }
    let best: Target | null = null;
    let bd = 12;
    for (const t of list) {
      if (t.kind !== 'rope') continue;
      const r = world.ropes[t.index];
      for (let i = 0; i < r.nodes.length - 1; i++) {
        const d = segDist({ x, y }, r.nodes[i], r.nodes[i + 1]);
        if (d < bd) {
          bd = d;
          best = t;
        }
      }
    }
    return best;
  }

  function ropeSegAt(r: Rope, x: number, y: number): number {
    let best = Math.floor(r.nodes.length / 2);
    let bd = Infinity;
    for (let i = 0; i < r.nodes.length - 1; i++) {
      const d = segDist({ x, y }, r.nodes[i], r.nodes[i + 1]);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  function toWorld(ev: PointerEvent): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - rect.left) / rect.width) * WORLD_W, y: ((ev.clientY - rect.top) / rect.height) * WORLD_H };
  }

  /** The clickable UI object under the pointer in the current scene, by id. */
  function uiAt(x: number, y: number): string {
    if (scene === 'playing' || scene === 'won' || scene === 'lost' || scene === 'complete') {
      if (inCircle(HUD_BACK, x, y, 2)) return 'hudback';
      if (inCircle(HUD_RESTART, x, y, 2)) return 'restart';
      if (inCircle(HUD_SOUND, x, y, 2)) return 'sound';
    }
    switch (scene) {
      case 'title':
        if (inCircle(TITLE_PLAY, x, y)) return 'play';
        if (inBox(TITLE_HOW, x, y)) return 'how';
        if (inCircle(TITLE_SOUND, x, y)) return 'sound';
        return '';
      case 'howto':
        return inBox(HOWTO_BACK, x, y) ? 'howback' : '';
      case 'select': {
        if (inCircle(SELECT_BACK, x, y)) return 'back';
        if (inCircle(SELECT_SOUND, x, y)) return 'sound';
        if (inCircle(SELECT_PLAY, x, y)) return 'go';
        const i = tileAt(x, y);
        return i >= 0 ? `tile${i}` : '';
      }
      case 'won':
        if (inBox(WON_NEXT, x, y)) return 'next';
        if (inBox(WON_REPLAY, x, y)) return 'replay';
        if (inBox(WON_MAP, x, y)) return 'map';
        return '';
      case 'lost':
        if (inBox(LOST_RETRY, x, y)) return 'retry';
        if (inBox(LOST_MAP, x, y)) return 'map';
        return '';
      case 'complete':
        return inBox(COMPLETE_MAP, x, y) ? 'map' : '';
      case 'playing':
        return '';
    }
  }

  function openSelect(): void {
    sfx.sequence([392, 523, 659], 0.08, { type: 'triangle', volume: 0.2 });
    cursor = Math.min(save.unlocked, LEVELS.length) - 1;
    setScene('select');
  }

  const onPointerDown = (ev: PointerEvent) => {
    canvas.focus();
    const p = toWorld(ev);
    pointer.x = pointer.lastX = p.x;
    pointer.y = pointer.lastY = p.y;
    pointer.down = true;
    pointer.active = true;
    const ui = uiAt(p.x, p.y);
    if (ui === 'sound') return toggleSound();
    if (ui === 'hudback') return setScene('select');
    if (ui === 'restart') return startLevel(levelIndex);
    if (scene === 'title') {
      if (ui === 'how') {
        pop();
        return setScene('howto');
      }
      setScene('select');
      cursor = Math.min(save.unlocked, LEVELS.length) - 1;
      return;
    }
    if (scene === 'howto') return setScene('title');
    if (scene === 'select') {
      if (ui === 'back') return setScene('title');
      if (ui === 'go') {
        if (cursor < save.unlocked) startLevel(cursor);
        return;
      }
      const i = tileAt(p.x, p.y);
      if (i >= 0 && i < save.unlocked) startLevel(i);
      else if (i >= 0) cursor = i;
      return;
    }
    if (scene === 'won') {
      if (ui === 'replay') return startLevel(levelIndex);
      if (ui === 'map') return setScene('select');
      return advance();
    }
    if (scene === 'lost') {
      if (ui === 'map') return setScene('select');
      return startLevel(levelIndex);
    }
    if (scene === 'complete') return setScene('select');
    if (scene === 'playing') {
      const t = targetAt(p.x, p.y);
      if (t) act(t, t.kind === 'rope' ? ropeSegAt(world.ropes[t.index], p.x, p.y) : undefined);
    }
  };
  const onPointerMove = (ev: PointerEvent) => {
    const p = toWorld(ev);
    pointer.active = true;
    if (pointer.down && scene === 'playing') cutAlong(pointer.x, pointer.y, p.x, p.y);
    pointer.lastX = pointer.x;
    pointer.lastY = pointer.y;
    pointer.x = p.x;
    pointer.y = p.y;
    const ui = uiAt(p.x, p.y);
    if (ui !== hoverId && ui && !ui.startsWith('tile')) sfx.tone({ freq: 880, duration: 0.03, type: 'square', volume: 0.04 });
    hoverId = ui;
    if (scene === 'title') {
      if (ui === 'play') titleFocus = 0;
      if (ui === 'how') titleFocus = 1;
    }
    if (scene === 'playing') {
      const t = targetAt(p.x, p.y);
      if (t) selKey = keyOf(t);
    }
    if (scene === 'select') {
      const i = tileAt(p.x, p.y);
      if (i >= 0) cursor = i;
    }
  };
  const onPointerUp = () => {
    pointer.down = false;
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  const TILE = { cols: 5, w: 82, h: 82, gap: 12, left: 40, top: 112 };
  function tileRect(i: number): [number, number, number, number] {
    const col = i % TILE.cols;
    const row = Math.floor(i / TILE.cols);
    return [TILE.left + col * (TILE.w + TILE.gap), TILE.top + row * (TILE.h + TILE.gap), TILE.w, TILE.h];
  }
  function tileAt(x: number, y: number): number {
    for (let i = 0; i < LEVELS.length; i++) {
      const [tx, ty, tw, th] = tileRect(i);
      if (x >= tx && x <= tx + tw && y >= ty && y <= ty + th) return i;
    }
    return -1;
  }

  function advance(): void {
    if (levelIndex + 1 >= LEVELS.length) setScene('complete');
    else startLevel(levelIndex + 1);
  }

  /** Which UI object the keyboard currently points at (it gets the hover pop too). */
  function focusId(): string {
    if (scene === 'title') return titleFocus === 0 ? 'play' : 'how';
    if (scene === 'select') return `tile${cursor}`;
    if (scene === 'won') return 'next';
    if (scene === 'lost') return 'retry';
    if (scene === 'complete') return 'map';
    if (scene === 'howto') return 'howback';
    return '';
  }

  function hov(id: string): number {
    return hovers.get(id)?.x ?? 0;
  }

  const loop: Loop = createLoop({
    update(dt) {
      time += dt;
      sceneTime += dt;
      irisTime += dt;
      if (keys.wasPressed('KeyM')) sfx.toggleMuted();

      if (scene === 'title') {
        if (p1.wasPressed('up') || p1.wasPressed('down') || p1.wasPressed('left') || p1.wasPressed('right')) {
          titleFocus = 1 - titleFocus;
          sfx.tone({ freq: 660, duration: 0.04, type: 'square', volume: 0.06 });
        }
        if (p1.wasPressed('action')) {
          if (titleFocus === 0) openSelect();
          else {
            pop();
            setScene('howto');
          }
        }
      } else if (scene === 'howto') {
        if (p1.wasPressed('action') || keys.wasPressed('Escape')) {
          pop();
          setScene('title');
        }
      } else if (scene === 'select') {
        const cols = TILE.cols;
        let moved = false;
        if (p1.wasPressed('left')) (cursor = Math.max(0, cursor - 1)), (moved = true);
        if (p1.wasPressed('right')) (cursor = Math.min(LEVELS.length - 1, cursor + 1)), (moved = true);
        if (p1.wasPressed('up')) (cursor = Math.max(0, cursor - cols)), (moved = true);
        if (p1.wasPressed('down')) (cursor = Math.min(LEVELS.length - 1, cursor + cols)), (moved = true);
        if (moved) sfx.tone({ freq: 660, duration: 0.04, type: 'square', volume: 0.06 });
        if (p1.wasPressed('action')) {
          if (cursor < save.unlocked) startLevel(cursor);
          else sfx.tone({ freq: 160, duration: 0.12, type: 'square', volume: 0.1 });
        }
        if (keys.wasPressed('Escape')) setScene('title');
      } else if (scene === 'playing') {
        const list = targets();
        if (list.length) {
          let k = list.findIndex((t) => keyOf(t) === selKey);
          if (k < 0) k = 0;
          if (p1.wasPressed('left') || p1.wasPressed('up')) k = (k + list.length - 1) % list.length;
          if (p1.wasPressed('right') || p1.wasPressed('down') || keys.wasPressed('Tab')) k = (k + 1) % list.length;
          selKey = keyOf(list[k]);
          if (p1.wasPressed('action')) act(list[k]);
        }
        if (keys.wasPressed('KeyR')) startLevel(levelIndex);
        else if (keys.wasPressed('Escape')) setScene('select');
        else {
          world.step();
          handleEvents();
          const v = Math.hypot(world.ember.x - world.prev.x, world.ember.y - world.prev.y) / dt;
          stillTime = v < 8 ? stillTime + dt : 0;
          if (Math.random() < 0.12) {
            particles.push({ x: world.ember.x + (Math.random() - 0.5) * 10, y: world.ember.y - 18, vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 40, life: 0.5, max: 0.5, size: 3 + Math.random() * 2.5, color: Math.random() < 0.5 ? C.flame : C.flameOuter, gravity: -30, kind: 'dot', rot: 0 });
          }
        }
      } else if (scene === 'won') {
        hearthLit = Math.min(1, hearthLit + dt * 2.5);
        if (sceneTime > 0.4) {
          if (p1.wasPressed('action')) advance();
          else if (keys.wasPressed('KeyR')) startLevel(levelIndex);
          else if (keys.wasPressed('Escape')) setScene('select');
        }
      } else if (scene === 'lost') {
        if (sceneTime > 0.3 && (p1.wasPressed('action') || keys.wasPressed('KeyR'))) startLevel(levelIndex);
        else if (keys.wasPressed('Escape')) setScene('select');
      } else if (scene === 'complete') {
        if (sceneTime > 0.6 && p1.wasPressed('action')) setScene('select');
        if (!reduceMotion && Math.random() < 0.5 && particles.length < 300) {
          const colors = [C.flame, C.flameOuter, C.pink, C.sky, C.lime];
          particles.push({ x: Math.random() * WORLD_W, y: -10, vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 80, life: 6, max: 6, size: 7 + Math.random() * 5, color: colors[Math.floor(Math.random() * colors.length)], gravity: 20, kind: 'confetti', rot: Math.random() * 6 });
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0 || p.y > WORLD_H + 40) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += dt * 4;
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        floaters[i].life -= dt;
        floaters[i].y -= 50 * dt;
        if (floaters[i].life <= 0) floaters.splice(i, 1);
      }
      if (scene === 'playing' || scene === 'won' || scene === 'lost') {
        for (const v of world.def.vents ?? []) {
          if (Math.random() < 0.05 + v[2] / 4000) {
            const max = 1.6;
            particles.push({ x: v[0] + v[2] * (0.2 + Math.random() * 0.6), y: v[1] + v[3] - 16, vx: (Math.random() - 0.5) * 16, vy: -110 - Math.random() * 80, life: max * Math.min(1, v[3] / 400), max, size: 9 + Math.random() * 8, color: '#ffffff', gravity: 0, kind: 'steam', rot: 0 });
          }
        }
      }
      for (const [k, v] of springSquash) springSquash.set(k, Math.max(0, v - dt * 5));
      shake = Math.max(0, shake - dt * 25);
      spring(emberSquash, 0, dt, 520, 14);
      if (time > blinkAt) {
        blinkUntil = time + 0.12;
        blinkAt = time + 2 + Math.random() * 3;
      }
      const focus = pointer.active && hoverId ? hoverId : focusId();
      for (const id of new Set([...hovers.keys(), focus])) {
        if (!id) continue;
        let s = hovers.get(id);
        if (!s) hovers.set(id, (s = { v: 0, x: 0 }));
        spring(s, id === focus || (scene === 'select' && id === `tile${cursor}`) ? 1 : 0, dt);
      }
      keys.endFrame();
    },
    render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (scene === 'title') drawTitle();
      else if (scene === 'howto') drawHowTo();
      else if (scene === 'select') drawSelect();
      else {
        ctx.drawImage(levelLayer.canvas, 0, 0, WORLD_W, WORLD_H);
        ctx.save();
        if (shake > 0 && !reduceMotion) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        drawWorld();
        ctx.restore();
        drawHud();
        if (scene === 'won') drawWon();
        if (scene === 'lost') drawLost();
        if (scene === 'complete') drawComplete();
      }
      drawIris();
    },
  });

  function drawIris(): void {
    const d = 0.32;
    if (reduceMotion || irisTime >= d) return;
    const k = clamp01(irisTime / d);
    const r = 8 + k * k * 1150;
    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.rect(-20, -20, WORLD_W + 40, WORLD_H + 40);
    ctx.arc(irisAt.x, irisAt.y, r, 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.restore();
  }

  function drawParticles(): void {
    ctx.save();
    ctx.lineJoin = 'round';
    for (const p of particles) {
      const a = p.life / p.max;
      if (p.kind === 'steam') {
        ctx.globalAlpha = Math.min(0.75, a * 1.2);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = C.snowInk;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.5 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'shard') {
        ctx.globalAlpha = Math.min(1, a * 2);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(-p.size / 2, 0);
        ctx.lineTo(0, -p.size / 2);
        ctx.lineTo(p.size / 2, p.size / 3);
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'star') {
        ctx.globalAlpha = 1;
        const s = p.size * (a < 0.3 ? a / 0.3 : 1);
        star(p.x, p.y, 8, true, p.rot, s / 8);
      } else if (p.kind === 'confetti') {
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.rot * 1.3));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = INK;
        ctx.strokeRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.globalAlpha = 1;
        const s = p.size * Math.min(1, a * 1.6) * 0.5;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
        ctx.fill();
        if (s > 1.6) {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    for (const f of floaters) {
      ctx.globalAlpha = Math.min(1, f.life * 3);
      hudText(ctx, f.text, f.x, f.y, 20, C.flame, INK, 'center');
    }
    ctx.globalAlpha = 1;
  }

  function emberLook(): { lookX: number; lookY: number; speed: number } {
    const vx = world.ember.x - world.prev.x;
    const vy = world.ember.y - world.prev.y;
    const speed = Math.hypot(vx, vy);
    if (speed > 1.2) return { lookX: vx / speed, lookY: vy / speed, speed };
    const dx = world.hearth.x - world.ember.x;
    const dy = world.hearth.y - world.ember.y;
    const d = Math.hypot(dx, dy) || 1;
    return { lookX: dx / d, lookY: dy / d, speed };
  }

  function drawWorld(): void {
    const def = world.def;
    for (const v of def.vents ?? []) drawVent(ctx, v, time);
    for (const z of def.pools ?? []) drawPool(ctx, z, time);

    const list = scene === 'playing' ? targets() : [];
    const sel = list.find((t) => keyOf(t) === selKey) ?? list[0];
    const pulse = 0.5 + Math.sin(time * 6) * 0.5;

    for (const r of world.ropes) {
      const isSel = sel?.kind === 'rope' && sel.index === r.index;
      const last = r.nodes.length - 1;
      if (r.cutAt < 0) drawCord(ctx, r.nodes, 0, last, isSel ? 0.4 + pulse * 0.6 : 0);
      else {
        drawCord(ctx, r.nodes, 0, r.cutAt, 0);
        drawCord(ctx, r.nodes, r.cutAt + 1, last, 0);
      }
    }
    for (const s of world.solids) {
      if (s.kind !== 'spring' || !s.alive) continue;
      const sq = springSquash.get(s) ?? 0;
      if (sq > 0) drawSpring(ctx, s, sq, time);
      else {
        const span = s.w + 40;
        const sp = sprite(`spring:${s.w}:${s.h}`, span, span, span / 2, span / 2, (g) => drawSpring(g, { ...s, cx: 0, cy: 0, angle: 0 }, 0, 0));
        blit(sp, s.cx, s.cy, 1, s.angle);
      }
    }
    for (const s of world.solids) {
      if (s.kind !== 'ice' || !s.alive) continue;
      const isSel = sel?.kind === 'ice' && sel.index === s.index;
      drawIce(ctx, s, isSel ? 0.4 + pulse * 0.6 : 0, time + s.index);
    }
    const ex = world.ember.x;
    const ey = world.ember.y;
    const hd = Math.hypot(ex - world.hearth.x, ey - world.hearth.y);
    const wake = scene === 'playing' && hd < 230 ? 1 : 0;
    hearth(world.hearth.x, world.hearth.y, hearthLit, time, wake, { x: Math.max(-1, Math.min(1, (ex - world.hearth.x) / 120)), y: Math.max(-1, Math.min(1, (ey - world.hearth.y - 10) / 120)) });
    for (const sp of world.sparks) if (!sp.taken) spark(sp.x, sp.y, time);

    if (sel && scene === 'playing') {
      const ax = sel.x;
      const ay = Math.max(70, sel.y - 18);
      pointerArrow(ctx, ax, ay, time, 16);
      if (levelIndex < 5 || stillTime > 5) {
        const label = sel.kind === 'rope' ? 'CUT' : 'SMASH';
        const lx = Math.max(8, Math.min(WORLD_W - 170, ax + 20));
        const ly = Math.max(52, ay - 44);
        const kw = keycap(ctx, lx, ly, 'SPACE', 30);
        hudText(ctx, label, lx + kw + 8, ly + 13, 17, '#ffffff', INK, 'left');
      }
    }

    if (scene !== 'won') {
      const look = emberLook();
      let mood: Mood = 'calm';
      if (scene === 'lost') mood = 'worried';
      else if (world.ember.y - world.prev.y > 7) mood = 'scared';
      else if (hd < 150) mood = 'happy';
      if (!(scene === 'lost' && world.loseReason === 'water')) {
        drawEmber(ctx, ex, ey, {
          t: time,
          roll: world.roll,
          vx: world.ember.x - world.prev.x,
          lookX: look.lookX,
          lookY: look.lookY,
          blink: time < blinkUntil ? 1 : 0,
          mood,
          squash: emberSquash.x,
        });
      }
    }
    drawParticles();
  }

  function sparkRow(cx: number, y: number, got: number, total: number, r: number, stamp?: number): void {
    const gap = r * 2.5;
    for (let i = 0; i < total; i++) {
      const x = cx + (i - (total - 1) / 2) * gap;
      const filled = i < got;
      if (stamp !== undefined && filled) {
        const k = clamp01(stamp - i * 0.6);
        star(x, y, r, false);
        if (k > 0) star(x, y, r, true, (1 - k) * 0.6, easeOutBack(k, 3));
      } else star(x, y, r, filled);
    }
  }

  function drawHud(): void {
    const def = world.def;
    hudText(ctx, `${levelIndex + 1}`, 16, 27, 26, C.flame, INK, 'left');
    ctx.save();
    ctx.font = '900 26px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    const nw = ctx.measureText(`${levelIndex + 1}`).width;
    ctx.restore();
    hudText(ctx, def.name, 16 + nw + 12, 28, 19, '#ffffff', INK, 'left');
    sparkRow(WORLD_W / 2, 26, world.sparksTaken, world.sparks.length, 13);
    hudText(ctx, `${totalScore()}`, WORLD_W - 172, 28, 20, '#ffffff', INK, 'right');
    coin(HUD_BACK, 'back', hov('hudback'));
    coin(HUD_RESTART, 'restart', hov('restart'));
    coin(HUD_SOUND, soundGlyph(), hov('sound'));
    if (scene === 'playing') {
      const hintAlpha = Math.max(0, Math.min(1, 6 - sceneTime));
      if (def.hint && hintAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = hintAlpha;
        ctx.font = '900 17px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
        const hw = ctx.measureText(def.hint).width + 40;
        const y = WORLD_H - 50 + (reduceMotion ? 0 : (1 - easeOutBack(clamp01(sceneTime / 0.35))) * 60);
        const tag = wobblyRect(WORLD_W / 2 - hw / 2, y, hw, 38, 10, 1, 9);
        ctx.fillStyle = 'rgba(30,16,48,0.3)';
        ctx.translate(4, 5);
        ctx.fill(tag);
        ctx.translate(-4, -5);
        ctx.fillStyle = C.cream;
        ctx.fill(tag);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = INK;
        ctx.stroke(tag);
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(def.hint, WORLD_W / 2, y + 20);
        ctx.restore();
      }
      if (stillTime > 3.5 && world.canAct === false) hudText(ctx, 'Stuck? Press R to try again', WORLD_W / 2, 74, 18, C.flame, INK, 'center');
      else if (stillTime > 5) hudText(ctx, 'Arrows pick a target, Space acts, R restarts', WORLD_W / 2, 74, 17, '#ffffff', INK, 'center');
    }
  }

  function soundGlyph(): Glyph {
    return sfx.isMuted ? 'mute' : 'sound';
  }

  function slideIn(delay = 0): number {
    if (reduceMotion) return 0;
    return (1 - easeOutBack(clamp01((sceneTime - delay) / 0.38), 1.9)) * -520;
  }

  function drawWon(): void {
    if (!reduceMotion && sceneTime < 0.3) return;
    ctx.save();
    ctx.translate(0, slideIn(0.3));
    panel(ctx, { x: 262, y: 130, w: 436, h: 326 }, { tilt: -0.015, seed: 4 });
    bubble(ctx, 'HEARTH LIT!', WORLD_W / 2, 190, { size: 50, fill: C.flame, seed: 31, tracking: -4 });
    sparkRow(WORLD_W / 2, 262, world.sparksTaken, world.sparks.length, 24, reduceMotion ? 9 : (sceneTime - 0.6) * 5);
    hudText(ctx, `+${lastScore}`, WORLD_W / 2 - 14, 322, 26, C.lime, INK, 'right');
    hudText(ctx, `Total ${totalScore()}`, WORLD_W / 2 + 4, 323, 19, '#ffffff', INK, 'left');
    button(ctx, WON_NEXT, 'NEXT', { color: C.lime, hover: hov('next'), seed: 2, labelSize: 22 });
    button(ctx, WON_REPLAY, 'REPLAY', { color: C.sky, hover: hov('replay'), seed: 5, labelSize: 18 });
    button(ctx, WON_MAP, 'MAP', { color: C.pink, hover: hov('map'), seed: 8, labelSize: 20 });
    if (!pointer.active || !hoverId) pointerArrow(ctx, WON_NEXT.x + WON_NEXT.w / 2, WON_NEXT.y - 4, time, 14);
    ctx.restore();
  }

  function drawLost(): void {
    const reason = world.loseReason ?? 'fell';
    ctx.save();
    ctx.translate(0, slideIn());
    panel(ctx, { x: 290, y: 150, w: 380, h: 306 }, { tilt: 0.015, seed: 6 });
    drawEmber(ctx, WORLD_W / 2, 186, { r: 30, t: time, mood: 'worried', lookY: 0.6, blink: time < blinkUntil ? 1 : 0 });
    bubble(ctx, LOSE_HEAD[reason], WORLD_W / 2, 270, { size: 46, fill: C.sky, seed: 17, tracking: -4 });
    hudText(ctx, LOSE_TEXT[reason], WORLD_W / 2, 334, 19, '#ffffff', INK, 'center');
    button(ctx, LOST_RETRY, 'TRY AGAIN', { color: C.lime, hover: hov('retry'), seed: 3, labelSize: 19 });
    button(ctx, LOST_MAP, 'MAP', { color: C.pink, hover: hov('map'), seed: 8, labelSize: 20 });
    if (!pointer.active || !hoverId) pointerArrow(ctx, LOST_RETRY.x + LOST_RETRY.w / 2, LOST_RETRY.y - 4, time, 14);
    ctx.restore();
  }

  function drawComplete(): void {
    ctx.save();
    ctx.translate(0, slideIn());
    panel(ctx, { x: 190, y: 96, w: 580, h: 440 }, { tilt: -0.01, seed: 9 });
    bubble(ctx, 'FROSTWOOD', WORLD_W / 2, 166, { size: 58, fill: C.sky, seed: 41, tracking: -5 });
    bubble(ctx, 'IS WARM!', WORLD_W / 2, 242, { size: 58, fill: C.flame, seed: 43, tracking: -5 });
    const hop = reduceMotion ? 0 : Math.abs(Math.sin(time * 4)) * 22;
    const land = reduceMotion ? 0 : Math.max(0, 0.25 - Math.abs(Math.sin(time * 4))) * -1.2;
    ctx.fillStyle = 'rgba(30,16,48,0.22)';
    ctx.beginPath();
    ctx.ellipse(300, 420, 40, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    drawEmber(ctx, 300, 378 - hop, { r: 38, t: time, mood: 'happy', arms: Math.sin(time * 8), squash: land, blink: time < blinkUntil ? 1 : 0 });
    const got = save.sparks.reduce((s, v) => s + Math.max(0, v ?? 0), 0);
    const all = LEVELS.reduce((s, l) => s + (l.sparks?.length ?? 0), 0);
    hudText(ctx, `All ${LEVELS.length} hearths lit`, 380, 318, 22, '#ffffff', INK, 'left');
    star(396, 362, 15, true);
    hudText(ctx, `${got} / ${all} sparks`, 420, 364, 22, C.flame, INK, 'left');
    hudText(ctx, `Final score ${totalScore()}`, 380, 408, 22, C.lime, INK, 'left');
    button(ctx, COMPLETE_MAP, 'BACK TO MAP', { color: C.lime, hover: hov('map'), seed: 4, labelSize: 19 });
    ctx.restore();
    drawParticles();
  }

  function drawTitle(): void {
    const t = time;
    const st = reduceMotion ? 9 : sceneTime;
    ctx.drawImage(skyLayer.canvas, 0, 0, WORLD_W, WORLD_H);
    sunburst(ctx, 480, 330, 760, 20, '#ffffff', reduceMotion ? 0 : t * 0.15, 0.26);
    ctx.drawImage(titleBack.canvas, 0, 0, WORLD_W, WORLD_H);

    // left third: the sleepy brazier waiting for its ember, under a pine
    hearth(86, 486, 0, t, 0, { x: 0, y: 0 }, 1.15);
    spark(196, 300, t);
    spark(742, 250, t + 1.3);

    // the hero
    const bob = reduceMotion ? 0 : Math.sin(t * 3.4) * 4;
    ctx.fillStyle = 'rgba(30,16,48,0.22)';
    ctx.beginPath();
    ctx.ellipse(480, 496, 92 - bob, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    const dx = pointer.active ? (pointer.x - 480) / 400 : Math.sin(t * 0.7) * 0.5;
    const dy = pointer.active ? (pointer.y - 380) / 300 : 0.1;
    drawEmber(ctx, 480, 398 + bob, {
      r: 88,
      t,
      mood: 'happy',
      lookX: Math.max(-1, Math.min(1, dx)),
      lookY: Math.max(-1, Math.min(1, dy)),
      blink: t < blinkUntil ? 1 : 0,
      arms: reduceMotion ? 0.3 : 0.3 + Math.sin(t * 5) * 0.5,
      squash: reduceMotion ? 0 : Math.sin(t * 3.4) * 0.03,
      line: 10,
    });

    // the title, dropped in letter by letter
    const appear = clamp01(st / 0.55);
    const line1: LetterOpts = { size: 88, fill: C.ember, seed: 12, tracking: -6, depth: 14 };
    const line2: LetterOpts = { size: 88, fill: C.flame, seed: 27, tracking: -6, depth: 14 };
    if (appear < 1) {
      letters(ctx, 'EMBER', 480, 78, { ...line1, appear });
      letters(ctx, 'ERRAND', 480, 184, { ...line2, appear: clamp01(appear * 1.25 - 0.25) });
    } else {
      bubble(ctx, 'EMBER', 480, 78, line1);
      bubble(ctx, 'ERRAND', 480, 184, line2);
    }

    // right third: buttons
    const popIn = (d: number) => (reduceMotion ? 1 : easeOutElastic(clamp01((st - d) / 0.4)));
    const pp = popIn(0.3);
    if (pp > 0) {
      ctx.save();
      ctx.translate(TITLE_PLAY.cx, TITLE_PLAY.cy);
      ctx.scale(pp, pp);
      playButton(ctx, 0, 0, TITLE_PLAY.r, C.lime, hov('play'), INK);
      ctx.restore();
    }
    const hp = popIn(0.4);
    if (hp > 0) {
      ctx.save();
      ctx.translate(TITLE_HOW.x + TITLE_HOW.w / 2, TITLE_HOW.y + TITLE_HOW.h / 2);
      ctx.scale(hp, hp);
      button(ctx, { x: -TITLE_HOW.w / 2, y: -TITLE_HOW.h / 2, w: TITLE_HOW.w, h: TITLE_HOW.h }, 'HOW TO PLAY', { color: C.sky, hover: hov('how'), seed: 6, labelSize: 16 });
      ctx.restore();
    }
    if (st > 0.6) {
      if (titleFocus === 0) pointerArrow(ctx, TITLE_PLAY.cx, TITLE_PLAY.cy - TITLE_PLAY.r - 10, t, 18);
      else pointerArrow(ctx, TITLE_HOW.x + TITLE_HOW.w / 2, TITLE_HOW.y - 6, t, 16);
    }
    coin(TITLE_SOUND, soundGlyph(), hov('sound'));
  }

  function drawHowTo(): void {
    ctx.drawImage(menuLayer.canvas, 0, 0, WORLD_W, WORLD_H);
    ctx.save();
    ctx.translate(0, slideIn());
    panel(ctx, { x: 100, y: 40, w: 760, h: 520 }, { tilt: -0.008, seed: 12 });
    bubble(ctx, 'HOW TO PLAY', WORLD_W / 2, 98, { size: 46, fill: C.ember, seed: 3, tracking: -4 });
    // goal: ember -> brazier
    drawEmber(ctx, 196, 196, { r: 24, t: time, mood: 'happy', lookX: 1, blink: time < blinkUntil ? 1 : 0 });
    pointerArrowRight(250, 190);
    drawHearth(ctx, 330, 200, 1, time, 0, { x: 0, y: 0 }, 0.6);
    hudText(ctx, 'Get the ember into the brazier', 400, 196, 20, '#ffffff', INK, 'left');
    // controls
    const row = (y: number, caps: string[], label: string) => {
      let x = 160;
      for (const c of caps) x += keycap(ctx, x, y - 20, c, 40) + 8;
      hudText(ctx, label, 400, y, 20, '#ffffff', INK, 'left');
    };
    row(282, ['LEFT', 'RIGHT'], 'Pick a cord or an ice block');
    row(340, ['SPACE'], 'Cut it, or smash the ice');
    row(398, ['R'], 'Restart the level');
    let x = 160;
    x += keycap(ctx, x, 436, 'ESC', 40) + 8;
    keycap(ctx, x, 436, 'M', 40);
    hudText(ctx, 'Map / sound on and off', 400, 456, 20, '#ffffff', INK, 'left');
    hudText(ctx, 'Mouse: click or swipe across cords', 160, 512, 18, C.flame, INK, 'left');
    button(ctx, HOWTO_BACK, 'GOT IT!', { color: C.lime, hover: hov('howback'), seed: 7, labelSize: 22 });
    ctx.restore();
  }

  function pointerArrowRight(x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    pointerArrow(ctx, 0, 30, time, 18);
    ctx.restore();
  }

  function tileState(i: number): { state: 'locked' | 'open' | 'cleared'; best: number } {
    const best = typeof save.sparks[i] === 'number' ? save.sparks[i] : -1;
    return { state: i >= save.unlocked ? 'locked' : best >= 0 ? 'cleared' : 'open', best: Math.max(0, best) };
  }

  function drawTile(g: CanvasRenderingContext2D, i: number, hover: number, pop = 1): void {
    const [x, y, w, h] = tileRect(i);
    const { state, best } = tileState(i);
    g.save();
    g.translate(x + w / 2, y + h / 2);
    g.scale(pop, pop);
    levelTile(g, { x: -w / 2, y: -h / 2, w, h }, i + 1, state, best, LEVELS[i].sparks?.length ?? 0, hover, (s, tx, ty, size) =>
      bubble(g, s, tx, ty, { size, fill: '#ffffff', seed: i + 3, tracking: -8, weight: 28, outline: 9, depth: 8, wobble: 0.06 }),
    );
    g.restore();
  }

  /** The map's background, heading and resting tiles, repainted only when progress changes. */
  function buildSelectLayer(): void {
    const key = `${save.unlocked}:${save.sparks.join(',')}`;
    if (key === selectKey) return;
    selectKey = key;
    const g = selectLayer.g;
    g.drawImage(menuLayer.canvas, 0, 0, WORLD_W, WORLD_H);
    bubble(g, 'PICK A HEARTH', 268, 62, { size: 40, fill: C.flame, seed: 9, tracking: -4 });
    for (let i = 0; i < LEVELS.length; i++) drawTile(g, i, 0);
  }

  function drawSelect(): void {
    const entering = !reduceMotion && sceneTime < 0.6;
    if (entering) {
      ctx.drawImage(menuLayer.canvas, 0, 0, WORLD_W, WORLD_H);
      bubble(ctx, 'PICK A HEARTH', 268, 62, { size: 40, fill: C.flame, seed: 9, tracking: -4 });
      for (let i = 0; i < LEVELS.length; i++) {
        const pop = easeOutBack(clamp01((sceneTime - i * 0.012) / 0.25), 2);
        if (pop > 0) drawTile(ctx, i, i === cursor ? hov(`tile${i}`) : 0, pop);
      }
    } else {
      buildSelectLayer();
      ctx.drawImage(selectLayer.canvas, 0, 0, WORLD_W, WORLD_H);
      drawTile(ctx, cursor, hov(`tile${cursor}`));
    }
    const [cx, cy, cw] = tileRect(cursor);
    pointerArrow(ctx, cx + cw / 2, cy - 2, time, 15);

    // the sign for the picked hearth
    const sign: Box = { x: 540, y: 122, w: 380, h: 232 };
    blit(sprite('sign', sign.w + 20, sign.h + 30, 8, 16, (g) => woodSign(g, { x: 0, y: 0, w: sign.w, h: sign.h }, 3)), sign.x, sign.y);
    const lv = LEVELS[cursor];
    const locked = cursor >= save.unlocked;
    bubble(ctx, `LEVEL ${cursor + 1}`, sign.x + sign.w / 2, sign.y + 56, { size: 40, fill: locked ? C.locked : C.flame, seed: 5 + cursor, tracking: -4 });
    if (locked) {
      hudText(ctx, `Clear level ${save.unlocked} to unlock`, sign.x + sign.w / 2, sign.y + 130, 20, '#ffffff', INK, 'center');
    } else {
      hudText(ctx, lv.name, sign.x + sign.w / 2, sign.y + 118, 24, '#ffffff', INK, 'center');
      sparkRow(sign.x + sign.w / 2, sign.y + 172, tileState(cursor).best, lv.sparks?.length ?? 0, 20);
    }
    hudText(ctx, `Score ${totalScore()}`, 600, 470, 24, '#ffffff', INK, 'left');
    ctx.fillStyle = 'rgba(30,16,48,0.22)';
    ctx.beginPath();
    ctx.ellipse(612, 418, 30, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = reduceMotion ? 0 : Math.sin(time * 3.4) * 3;
    drawEmber(ctx, 612, 390 + bob, { r: 26, t: time, mood: locked ? 'worried' : 'happy', lookX: 1, lookY: 0.3, blink: time < blinkUntil ? 1 : 0, arms: 0.2 });
    if (!locked) playButton(ctx, SELECT_PLAY.cx, SELECT_PLAY.cy, SELECT_PLAY.r, C.lime, hov('go'), INK);
    coin(SELECT_BACK, 'back', hov('back'));
    coin(SELECT_SOUND, soundGlyph(), hov('sound'));
  }

  loop.start();

  const clearHooks = exposeTestHooks(SLUG, () => ({
    state: scene,
    score: totalScore(),
    level: levelIndex + 1,
    unlocked: save.unlocked,
    sparks: world.sparksTaken,
    outcome: world.outcome,
    levelTick: world.tick,
    lastActionTick: world.lastAction,
    targets: scene === 'playing' ? targets().map(keyOf) : [],
    selected: selKey,
    ticks: loop.ticks,
  }));

  cleanup = () => {
    loop.stop();
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
