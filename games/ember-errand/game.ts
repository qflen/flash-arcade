import { Keyboard, SINGLE_PLAYER } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { LEVELS } from './levels';
import { EMBER_R, segCross, segDist, World, WORLD_H, WORLD_W, type LoseReason, type Move, type Rope, type Solid } from './physics';
import {
  drawAnchor,
  drawCord,
  drawEmber,
  drawGlow,
  drawHearth,
  drawIce,
  drawNeedle,
  drawPoolSurface,
  drawPuff,
  drawSpark,
  drawSpring,
  paintPoolBasin,
  paintSheet,
  paintThorns,
  paintVent,
  paintWall,
  paperFire,
  type Mood,
} from './art';
import { paintTitle, paintSelect, paintDesk, paintSplash, PATH, titleCords } from './scenes';
import { drawNote, drawTag, flameSlots, hitTag, invalidate, makeNote, makeTag, medallion, nudge, paintRail, updateTag, type Tag } from './ui';
import { canvas, clamp, INK, pencilText, tape, UI_FONT, paperPiece, cutOutline, type Pt } from './paper';

const SLUG = 'ember-errand';
const TITLE = 'Ember Errand';
const POINTS_PER_LEVEL = 100;
const POINTS_PER_SPARK = 50;

/** The level sheet sits right of the 64 px rail, scaled to fit with a margin of desk around it. */
const S = 0.9;
const OX = 80;
const OY = 44;
const SW = WORLD_W * S;
const SH = WORLD_H * S;
const STAGE_W = 960;
const STAGE_H = 600;

type Scene = 'splash' | 'title' | 'select' | 'playing' | 'won' | 'lost' | 'complete';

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
  kind: 'bit' | 'shard' | 'puff' | 'snow';
  rot: number;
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

type NoteSprite = ReturnType<typeof makeNote>;

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const cv = document.createElement('canvas');
  cv.width = STAGE_W * dpr;
  cv.height = STAGE_H * dpr;
  cv.tabIndex = 0;
  cv.setAttribute('aria-label', `${TITLE} game canvas`);
  el.append(cv);
  cv.focus();
  const ctx = cv.getContext('2d')!;

  /** One full-stage offscreen layer, repainted only when the scene or level changes. */
  const layer = canvas(STAGE_W * dpr, STAGE_H * dpr);
  const lctx = layer.getContext('2d')!;
  let layerKey = '';
  function paintLayer(key: string, fn: (c: CanvasRenderingContext2D) => void): void {
    if (layerKey === key) return;
    layerKey = key;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fn(lctx);
  }

  const keys = new Keyboard();
  const p1 = keys.player(SINGLE_PLAYER);
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, sparks: [] });
  const save = store.load();
  save.unlocked = Math.max(1, Math.min(LEVELS.length, Math.floor(save.unlocked) || 1));
  if (!Array.isArray(save.sparks)) save.sparks = [];

  let scene: Scene = 'splash';
  let sceneTime = 0;
  let time = 0;
  let frame = 0;
  let levelIndex = Math.min(save.unlocked, LEVELS.length) - 1;
  let cursor = levelIndex;
  let world = new World(LEVELS[levelIndex]);
  let selKey = '';
  let stillTime = 0;
  let hearthLit = 0;
  let shake = 0;
  let springSquash = new Map<Solid, number>();
  let lastScore = 0;
  let help = false;
  let demo: { moves: Move[]; i: number; done: number } | null = null;
  let lostAt = { x: 0, y: 0 };
  const particles: Particle[] = [];
  const snow: Particle[] = [];
  for (let i = 0; i < 46; i++) snow.push(makeSnow(true));

  const pointer = { x: 0, y: 0, down: false, active: false };
  const notes = new Map<string, NoteSprite>();
  function note(key: string, make: () => NoteSprite): NoteSprite {
    let n = notes.get(key);
    if (!n) {
      n = make();
      notes.set(key, n);
    }
    return n;
  }

  // ------------------------------------------------------------ tags

  const titleTags: Tag[] = [
    makeTag('play', 'Light the way', 44, 286, { size: 22, h: 44, str: 18, color: '#f7efd9' }),
    makeTag('help', 'How to play', 52, 352, { str: 16, color: '#e9f0f5' }),
    makeTag('more', 'More games', 40, 414, { str: 16, color: '#f6e6df' }),
  ];
  const bellTitle = makeTag('sound', 'sound', 914, 6, { vertical: true, w: 46, h: 52, str: 10, icon: sfx.isMuted ? 'bell-off' : 'bell' });
  const selectTags: Tag[] = [
    makeTag('back', 'Title', 30, 14, { str: 12, size: 16, color: '#e9f0f5' }),
    makeTag('more', 'More games', 740, 14, { str: 12, size: 16, color: '#f6e6df' }),
  ];
  const bellSelect = makeTag('sound', 'sound', 914, 6, { vertical: true, w: 46, h: 52, str: 10, icon: sfx.isMuted ? 'bell-off' : 'bell' });
  const railTags: Tag[] = [
    makeTag('num', 'hearth', 32, 14, { vertical: true, w: 50, h: 66, str: 10, number: 1 }),
    makeTag('retry', 'retry', 32, 104, { vertical: true, w: 50, h: 60, str: 12, icon: 'retry' }),
    makeTag('solution', 'solution', 32, 188, { vertical: true, w: 52, h: 60, str: 12, icon: 'solution', color: '#e9f0f5' }),
    makeTag('menu', 'hearths', 32, 272, { vertical: true, w: 50, h: 60, str: 12, icon: 'menu' }),
    makeTag('sound', 'sound', 32, 356, { vertical: true, w: 50, h: 60, str: 12, icon: sfx.isMuted ? 'bell-off' : 'bell', color: '#f6e6df' }),
  ];
  let endTags: Tag[] = [];
  const allBells = [bellTitle, bellSelect, railTags[4]];

  let titleFocus = 0;

  function sceneTags(): Tag[] {
    switch (scene) {
      case 'title':
        return help ? [] : [...titleTags, bellTitle];
      case 'select':
        return [...selectTags, bellSelect];
      case 'playing':
        return railTags;
      case 'won':
      case 'lost':
      case 'complete':
        return [...railTags, ...endTags];
      default:
        return [];
    }
  }

  function toggleSound(): void {
    const muted = sfx.toggleMuted();
    for (const b of allBells) {
      b.icon = muted ? 'bell-off' : 'bell';
      invalidate(b);
      nudge(b, 4);
    }
    if (!muted) sfx.sequence([1568, 2093], 0.07, { type: 'sine', volume: 0.12 });
  }

  function rustle(): void {
    sfx.noise({ duration: 0.07, filterFreq: 2600, filterTo: 1200, volume: 0.07 });
  }

  function moreGames(): void {
    window.location.href = '../';
  }

  function pressTag(t: Tag): void {
    nudge(t, 5);
    rustle();
    switch (t.id) {
      case 'play':
        goSelect();
        break;
      case 'help':
        help = true;
        break;
      case 'more':
        moreGames();
        break;
      case 'sound':
        toggleSound();
        break;
      case 'back':
        setScene('title');
        break;
      case 'retry':
      case 'num':
        startLevel(levelIndex);
        break;
      case 'solution':
        startLevel(levelIndex);
        demo = { moves: [...LEVELS[levelIndex].solution].sort((a, b) => a[0] - b[0]), i: 0, done: 0 };
        break;
      case 'menu':
      case 'hearths':
        goSelect(levelIndex);
        break;
      case 'next':
        advance();
        break;
    }
  }

  // ------------------------------------------------------------ state

  function totalScore(): number {
    let s = 0;
    for (const sp of save.sparks) if (typeof sp === 'number' && sp >= 0) s += POINTS_PER_LEVEL + sp * POINTS_PER_SPARK;
    return s;
  }

  function persist(): void {
    store.save(save);
  }

  function setScene(next: Scene): void {
    scene = next;
    sceneTime = 0;
    if (next === 'title') help = false;
  }

  function goSelect(at?: number): void {
    cursor = at ?? Math.min(save.unlocked, LEVELS.length) - 1;
    setScene('select');
  }

  function startLevel(i: number): void {
    levelIndex = Math.max(0, Math.min(LEVELS.length - 1, i));
    cursor = levelIndex;
    world = new World(LEVELS[levelIndex]);
    selKey = '';
    stillTime = 0;
    hearthLit = 0;
    demo = null;
    springSquash = new Map();
    particles.length = 0;
    if (railTags[0].number !== levelIndex + 1) {
      railTags[0].number = levelIndex + 1;
      invalidate(railTags[0]);
    }
    setScene('playing');
  }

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

  function burst(x: number, y: number, n: number, color: string, speed: number, kind: Particle['kind'] = 'bit', gravity = 500): void {
    for (let i = 0; i < n && particles.length < 400; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const max = 0.5 + Math.random() * 0.6;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: max, max, size: 2 + Math.random() * 3, color, gravity, kind, rot: Math.random() * 6 });
    }
  }

  function puff(x: number, y: number, n: number, size = 9, rise = -40): void {
    for (let i = 0; i < n && particles.length < 400; i++) {
      const max = 0.9 + Math.random() * 0.6;
      particles.push({ x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 50, vy: rise - Math.random() * 40, life: max, max, size: size * (0.7 + Math.random() * 0.6), color: '', gravity: 0, kind: 'puff', rot: Math.floor(Math.random() * 3) });
    }
  }

  function makeSnow(anywhere: boolean): Particle {
    return { x: Math.random() * STAGE_W, y: anywhere ? Math.random() * STAGE_H : -10, vx: 0, vy: 16 + Math.random() * 22, life: 1, max: 1, size: 1.4 + Math.random() * 2.2, color: '', gravity: 0, kind: 'snow', rot: Math.random() * 6 };
  }

  function handleEvents(): void {
    for (const e of world.events) {
      switch (e.type) {
        case 'cut':
          sfx.noise({ duration: 0.06, filterFreq: 6500, filterTo: 2500, volume: 0.22 });
          sfx.tone({ freq: 900, slideTo: 1500, duration: 0.05, type: 'triangle', volume: 0.07 });
          burst(e.x, e.y, 10, INK.wool, 110, 'bit', 300);
          break;
        case 'shatter': {
          sfx.noise({ duration: 0.25, filterFreq: 6000, filterTo: 900, volume: 0.3 });
          sfx.sequence([2093, 1760, 2637], 0.04, { type: 'triangle', volume: 0.08 });
          const c = Math.cos(e.angle);
          const s = Math.sin(e.angle);
          const n = Math.min(26, Math.round((e.w * e.h) / 90) + 8);
          for (let i = 0; i < n && particles.length < 400; i++) {
            const lx = (Math.random() - 0.5) * e.w;
            const ly = (Math.random() - 0.5) * e.h;
            const max = 0.7 + Math.random() * 0.5;
            particles.push({ x: e.x + lx * c - ly * s, y: e.y + lx * s + ly * c, vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 180, life: max, max, size: 4 + Math.random() * 6, color: INK.ice, gravity: 900, kind: 'shard', rot: Math.random() * 6 });
          }
          shake = Math.max(shake, 3);
          break;
        }
        case 'spark':
          sfx.sequence([1318, 1760, 2349], 0.05, { type: 'sine', volume: 0.14 });
          burst(e.x, e.y, 12, INK.emberHeart, 150, 'bit', 120);
          break;
        case 'bounce': {
          sfx.tone({ freq: 140, slideTo: 420, duration: 0.16, type: 'sine', volume: 0.3 });
          sfx.noise({ duration: 0.05, filterFreq: 500, volume: 0.1 });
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
          break;
        }
        case 'thud':
          if (e.speed > 260) sfx.noise({ duration: 0.05, filterFreq: 700, volume: Math.min(0.22, e.speed / 3000) });
          burst(e.x, e.y + EMBER_R, 4, INK.ember, 60, 'bit', 300);
          break;
        case 'win':
          if (demo) {
            demo.done = time;
            hearthLit = 0.01;
            sfx.sequence([523, 659, 784], 0.09, { type: 'triangle', volume: 0.18 });
          } else onWin();
          break;
        case 'lose':
          if (demo) demo.done = time;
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
    burst(world.hearth.x, world.hearth.y - 10, 30, INK.ember, 240, 'bit', 200);
    sfx.noise({ duration: 0.5, filterFreq: 700, filterTo: 2400, volume: 0.16 });
    sfx.sequence([523, 659, 784, 1046], 0.09, { type: 'triangle', volume: 0.24 });
    const last = levelIndex + 1 >= LEVELS.length;
    endTags = [
      makeTag('next', last ? 'The last hearth...' : 'Next hearth', 430, 440, { size: 20, h: 40, str: 14, color: '#f7efd9' }),
      makeTag('retry', 'Replay', 640, 446, { size: 16, str: 12, color: '#e9f0f5' }),
      makeTag('hearths', 'Hearths', 250, 446, { size: 16, str: 12, color: '#f6e6df' }),
    ];
    setScene('won');
  }

  function onLose(reason: LoseReason, x: number, y: number): void {
    lostAt = { x: clamp(x, 20, WORLD_W - 20), y: clamp(y, 20, WORLD_H - 30) };
    if (reason === 'water') {
      sfx.noise({ duration: 0.6, filterFreq: 3000, filterTo: 400, volume: 0.3 });
      puff(lostAt.x, lostAt.y, 8, 10, -70);
    } else if (reason === 'thorns') {
      sfx.tone({ freq: 300, slideTo: 90, duration: 0.35, type: 'sawtooth', volume: 0.16 });
      burst(x, y, 20, INK.ember, 200);
      puff(lostAt.x, lostAt.y, 3, 7);
    } else {
      sfx.tone({ freq: 420, slideTo: 140, duration: 0.5, type: 'triangle', volume: 0.18 });
      puff(lostAt.x, lostAt.y, 6, 9);
    }
    shake = 4;
    if (demo) return;
    endTags = [
      makeTag('retry', 'Try again', 430, 360, { size: 20, h: 40, str: 14, color: '#f7efd9' }),
      makeTag('hearths', 'Hearths', 610, 366, { size: 16, str: 12, color: '#f6e6df' }),
    ];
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
    let bd = 13;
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

  function toStage(ev: PointerEvent): { x: number; y: number } {
    const rect = cv.getBoundingClientRect();
    return { x: ((ev.clientX - rect.left) / rect.width) * STAGE_W, y: ((ev.clientY - rect.top) / rect.height) * STAGE_H };
  }
  const toWorld = (p: { x: number; y: number }) => ({ x: (p.x - OX) / S, y: (p.y - OY) / S });
  const inSheet = (p: { x: number; y: number }) => p.x >= OX && p.x <= OX + SW && p.y >= OY && p.y <= OY + SH;

  const onPointerDown = (ev: PointerEvent) => {
    cv.focus();
    const p = toStage(ev);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = true;
    pointer.active = true;
    if (scene === 'splash') return setScene('title');
    if (scene === 'title' && help) {
      help = false;
      return;
    }
    for (const t of sceneTags()) {
      if (hitTag(t, p.x, p.y)) return pressTag(t);
    }
    if (scene === 'select') {
      const i = nodeAt(p.x, p.y);
      if (i >= 0 && i < save.unlocked) startLevel(i);
      else if (i >= 0) lockedBuzz();
      return;
    }
    if (scene === 'complete') return goSelect();
    if (scene === 'playing' && demo && inSheet(p)) return startLevel(levelIndex);
    if (scene === 'playing' && !demo && inSheet(p)) {
      const w = toWorld(p);
      const t = targetAt(w.x, w.y);
      if (t) act(t, t.kind === 'rope' ? ropeSegAt(world.ropes[t.index], w.x, w.y) : undefined);
    }
  };
  const onPointerMove = (ev: PointerEvent) => {
    const p = toStage(ev);
    pointer.active = true;
    if (pointer.down && scene === 'playing' && !demo) {
      const a = toWorld(pointer);
      const b = toWorld(p);
      cutAlong(a.x, a.y, b.x, b.y);
    }
    pointer.x = p.x;
    pointer.y = p.y;
    if (scene === 'playing' && inSheet(p)) {
      const w = toWorld(p);
      const t = targetAt(w.x, w.y);
      if (t) selKey = keyOf(t);
    }
    if (scene === 'select') {
      const i = nodeAt(p.x, p.y);
      if (i >= 0 && i !== cursor) {
        cursor = i;
        sfx.tone({ freq: 880, duration: 0.03, type: 'sine', volume: 0.04 });
      }
    }
  };
  const onPointerUp = () => {
    pointer.down = false;
  };
  const onPointerLeave = () => {
    pointer.active = false;
  };
  cv.addEventListener('pointerdown', onPointerDown);
  cv.addEventListener('pointermove', onPointerMove);
  cv.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('pointerup', onPointerUp);

  function nodeAt(x: number, y: number): number {
    for (let i = 0; i < PATH.length; i++) if (Math.hypot(PATH[i][0] - x, PATH[i][1] - 14 - y) < 34) return i;
    return -1;
  }

  /** Arrow navigation on the winding path: the nearest hearth roughly in the pressed direction. */
  function moveCursor(dx: number, dy: number): void {
    const [cx, cy] = PATH[cursor];
    let best = -1;
    let bs = Infinity;
    for (let i = 0; i < PATH.length; i++) {
      if (i === cursor) continue;
      const vx = PATH[i][0] - cx;
      const vy = PATH[i][1] - cy;
      const along = vx * dx + vy * dy;
      if (along <= 8) continue;
      const across = Math.abs(vx * dy - vy * dx);
      const score = along + across * 2.2;
      if (score < bs) {
        bs = score;
        best = i;
      }
    }
    if (best >= 0) {
      cursor = best;
      sfx.tone({ freq: 880, duration: 0.03, type: 'sine', volume: 0.05 });
    }
  }

  function lockedBuzz(): void {
    sfx.tone({ freq: 170, duration: 0.12, type: 'square', volume: 0.08 });
  }

  function advance(): void {
    if (levelIndex + 1 >= LEVELS.length) {
      endTags = [makeTag('hearths', 'Back to the hearths', 400, 470, { size: 18, str: 14, color: '#f7efd9' })];
      setScene('complete');
    } else startLevel(levelIndex + 1);
  }

  // ------------------------------------------------------------ update

  const loop: Loop = createLoop({
    update(dt) {
      time += dt;
      frame++;
      sceneTime += dt;
      if (keys.wasPressed('KeyM')) toggleSound();
      for (const t of sceneTags()) updateTag(t, dt, pointer.x, pointer.y, pointer.active);

      if (scene === 'splash') {
        if (sceneTime > 1.7 || p1.wasPressed('action') || keys.wasPressed('Escape')) setScene('title');
      } else if (scene === 'title') {
        if (help) {
          if (p1.wasPressed('action') || keys.wasPressed('Escape')) help = false;
        } else {
          if (p1.wasPressed('up')) titleFocus = (titleFocus + titleTags.length - 1) % titleTags.length;
          if (p1.wasPressed('down')) titleFocus = (titleFocus + 1) % titleTags.length;
          titleTags.forEach((t, i) => (t.focus = i === titleFocus && titleFocus > 0));
          if (p1.wasPressed('action')) {
            sfx.sequence([392, 523, 659], 0.08, { type: 'triangle', volume: 0.2 });
            pressTag(titleTags[titleFocus]);
          }
        }
      } else if (scene === 'select') {
        if (p1.wasPressed('left')) moveCursor(-1, 0);
        if (p1.wasPressed('right')) moveCursor(1, 0);
        if (p1.wasPressed('up')) moveCursor(0, -1);
        if (p1.wasPressed('down')) moveCursor(0, 1);
        if (p1.wasPressed('action')) {
          if (cursor < save.unlocked) startLevel(cursor);
          else lockedBuzz();
        }
        if (keys.wasPressed('Escape')) setScene('title');
      } else if (scene === 'playing') {
        const list = targets();
        if (demo) {
          while (demo.i < demo.moves.length && demo.moves[demo.i][0] <= world.tick) world.apply(demo.moves[demo.i++]);
          if (demo.done && time - demo.done > 1.6) startLevel(levelIndex);
        } else if (list.length) {
          let k = list.findIndex((t) => keyOf(t) === selKey);
          if (k < 0) k = 0;
          if (p1.wasPressed('left') || p1.wasPressed('up')) k = (k + list.length - 1) % list.length;
          if (p1.wasPressed('right') || p1.wasPressed('down') || keys.wasPressed('Tab')) k = (k + 1) % list.length;
          selKey = keyOf(list[k]);
          if (p1.wasPressed('action')) act(list[k]);
        }
        if (keys.wasPressed('KeyR')) startLevel(levelIndex);
        else if (keys.wasPressed('Escape')) goSelect(levelIndex);
        else if (scene === 'playing') {
          world.step();
          handleEvents();
          const v = Math.hypot(world.ember.x - world.prev.x, world.ember.y - world.prev.y) / dt;
          stillTime = v < 8 ? stillTime + dt : 0;
          if (frame % 9 === 0 && world.outcome === 'running') burst(world.ember.x + (Math.random() - 0.5) * 8, world.ember.y - EMBER_R, 1, INK.ember, 30, 'bit', -60);
        }
        if (hearthLit > 0) hearthLit = Math.min(1, hearthLit + dt * 2.5);
      } else if (scene === 'won') {
        hearthLit = Math.min(1, hearthLit + dt * 2.5);
        world.step();
        world.events.length = 0;
        if (sceneTime > 0.5) {
          if (p1.wasPressed('action')) advance();
          else if (keys.wasPressed('KeyR')) startLevel(levelIndex);
          else if (keys.wasPressed('Escape')) goSelect(levelIndex);
        }
      } else if (scene === 'lost') {
        world.step();
        world.events.length = 0;
        if (sceneTime > 0.35 && (p1.wasPressed('action') || keys.wasPressed('KeyR'))) startLevel(levelIndex);
        else if (keys.wasPressed('Escape')) goSelect(levelIndex);
      } else if (scene === 'complete') {
        if (sceneTime > 0.6 && (p1.wasPressed('action') || keys.wasPressed('Escape'))) goSelect();
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind !== 'puff') p.rot += dt * 4;
      }
      if (scene === 'playing' || scene === 'won' || scene === 'lost') {
        for (const v of world.def.vents ?? []) {
          if (Math.random() < 0.05 + v[2] / 3000) {
            const max = 1.6 * Math.min(1, v[3] / 380);
            particles.push({ x: v[0] + 8 + Math.random() * (v[2] - 16), y: v[1] + v[3] - 16, vx: (Math.random() - 0.5) * 12, vy: -95 - Math.random() * 60, life: max, max, size: 6 + Math.random() * 6, color: '', gravity: 0, kind: 'puff', rot: Math.floor(Math.random() * 3) });
          }
        }
      }
      for (const s of snow) {
        s.y += s.vy * dt;
        s.x += Math.sin(time * 0.8 + s.rot) * 10 * dt;
        s.rot += dt * 0.7;
        if (s.y > STAGE_H + 5) Object.assign(s, makeSnow(false));
      }
      for (const [k, v] of springSquash) springSquash.set(k, Math.max(0, v - dt * 5));
      shake = Math.max(0, shake - dt * 20);
      keys.endFrame();
    },
    render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (scene === 'splash') {
        paintLayer('splash', paintSplash);
        ctx.drawImage(layer, 0, 0, STAGE_W, STAGE_H);
        ctx.fillStyle = `rgba(243,241,234,${clamp((sceneTime - 1.35) * 3, 0, 1)})`;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      } else if (scene === 'title') drawTitle();
      else if (scene === 'select') drawSelect();
      else {
        paintLayer(`level${levelIndex}`, paintLevel);
        ctx.drawImage(layer, 0, 0, STAGE_W, STAGE_H);
        ctx.save();
        ctx.beginPath();
        ctx.rect(OX, OY, SW, SH);
        ctx.clip();
        ctx.translate(OX, OY);
        ctx.scale(S, S);
        if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        drawWorld();
        ctx.restore();
        drawHud();
        if (scene === 'won') drawWon();
        if (scene === 'lost') drawLost();
        if (scene === 'complete') drawComplete();
      }
      drawSnow();
      if (pointer.active && scene !== 'splash') drawNeedle(ctx, pointer.x, pointer.y, time, pointer.down);
    },
  });

  // ------------------------------------------------------------ painting

  function paintLevel(c: CanvasRenderingContext2D): void {
    paintDesk(c, levelIndex);
    paintRail(c, 0, 0, 64, STAGE_H);
    c.save();
    c.shadowColor = 'rgba(20,30,45,0.35)';
    c.shadowBlur = 8;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 4;
    c.fillStyle = INK.paper;
    c.fillRect(OX, OY, SW, SH);
    c.restore();
    c.save();
    c.beginPath();
    c.rect(OX, OY, SW, SH);
    c.clip();
    c.translate(OX, OY);
    c.scale(S, S);
    const def = world.def;
    paintSheet(c, def, levelIndex, LEVELS.length);
    (def.vents ?? []).forEach((v, i) => paintVent(c, v, levelIndex * 50 + i));
    (def.pools ?? []).forEach((z, i) => paintPoolBasin(c, z, levelIndex * 60 + i));
    (def.thorns ?? []).forEach((z, i) => paintThorns(c, z, levelIndex * 70 + i));
    for (const s of world.solids) if (s.kind === 'wall') paintWall(c, s, levelIndex * 100 + s.index * 7 + 1);
    c.restore();
    const r = levelIndex * 13;
    tape(c, OX + 18, OY + 6, 52, -0.6 + (r % 5) * 0.04, r + 1, 18);
    tape(c, OX + SW - 16, OY + 8, 50, 0.65, r + 2, 18);
    tape(c, OX + SW - 20, OY + SH - 6, 48, -0.55, r + 3, 18);
    tape(c, OX + 14, OY + SH - 8, 44, 0.6, r + 4, 18);
    const name = world.def.name;
    c.font = `bold 18px ${UI_FONT}`;
    const nw = c.measureText(name).width + 34;
    const strip: Pt[] = cutOutline([[OX + 6, 7], [OX + 6 + nw, 5], [OX + 8 + nw, 35], [OX + 4, 37]], r + 7, 0.8, 16);
    paperPiece(c, strip, '#fbf8ef', { grain: 1, shadow: 0.9 });
    c.fillStyle = '#4a3222';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillText(name, OX + 22, 21);
    tape(c, OX + 10, 12, 24, -0.8, r + 9, 11);
  }

  // ------------------------------------------------------------ world

  function drawParticles(): void {
    for (const p of particles) {
      const a = p.life / p.max;
      if (p.kind === 'puff') {
        drawPuff(ctx, p.x, p.y, p.size * (1.5 - a * 0.5), Math.min(1, a * 1.6) * 0.9, p.rot);
      } else if (p.kind === 'shard') {
        ctx.globalAlpha = Math.min(1, a * 1.5);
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
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.globalAlpha = Math.min(1, a * 1.5);
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawWorld(): void {
    const def = world.def;
    const showEmber = scene !== 'won' && !(scene === 'lost' && world.loseReason === 'water');
    if (showEmber) drawGlow(ctx, world.ember.x, world.ember.y, 160);
    (def.pools ?? []).forEach((z, i) => drawPoolSurface(ctx, z, frame, levelIndex * 60 + i));

    const list = scene === 'playing' && !demo ? targets() : [];
    const sel = list.find((t) => keyOf(t) === selKey) ?? list[0];
    const pulse = 0.5 + Math.sin(time * 6) * 0.5;

    for (const s of world.solids) if (s.alive && s.kind === 'spring') drawSpring(ctx, s, springSquash.get(s) ?? 0);
    for (const s of world.solids) {
      if (s.kind !== 'ice' || !s.alive) continue;
      const isSel = sel?.kind === 'ice' && sel.index === s.index;
      drawIce(ctx, s, isSel ? 0.5 + pulse * 0.5 : 0, time);
    }
    drawHearth(ctx, world.hearth.x, world.hearth.y, hearthLit, frame);
    world.sparks.forEach((sp, i) => {
      if (!sp.taken) drawSpark(ctx, sp.x, sp.y, frame, i * 2.1);
    });

    for (const r of world.ropes) {
      const isSel = sel?.kind === 'rope' && sel.index === r.index;
      const last = r.nodes.length - 1;
      if (r.cutAt < 0) drawCord(ctx, r.nodes, 0, last, isSel ? pulse : 0, r.index + levelIndex * 5);
      else {
        drawCord(ctx, r.nodes, 0, r.cutAt, 0, r.index + levelIndex * 5);
        drawCord(ctx, r.nodes, r.cutAt + 1, last, 0, r.index + levelIndex * 5 + 50);
      }
    }
    for (const r of world.ropes) drawAnchor(ctx, r.anchor.x, r.anchor.y);

    if (showEmber) {
      const vx = world.ember.x - world.prev.x;
      const vy = world.ember.y - world.prev.y;
      const sp = Math.hypot(vx, vy);
      const swinging = world.liveRopes.length > 0 && sp > 4;
      const mood: Mood = scene === 'lost' ? 'worried' : swinging || sp > 9 ? 'wince' : 'brave';
      drawEmber(ctx, world.ember.x, world.ember.y, vx, vy, frame, world.roll, mood);
    }
    if (scene === 'lost' && world.loseReason !== 'thorns') drawWisp(lostAt.x, lostAt.y - 10, sceneTime);
    drawParticles();

    if (sel && scene === 'playing') {
      const label = sel.kind === 'rope' ? 'space: snip' : 'space: crack';
      const n = note(`lbl${label}`, () => makeNote([{ text: label, size: 13 }], 96, 3, '#fbf8ef'));
      const lx = clamp(sel.x, 70, WORLD_W - 70);
      const ly = Math.max(10, sel.y - 62 - pulse * 2);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.scale(0.8, 0.8);
      drawNote(ctx, n, 0, 0, Math.sin(time * 2) * 0.04, false);
      ctx.restore();
    }
  }

  function drawWisp(x: number, y: number, t: number): void {
    ctx.save();
    ctx.strokeStyle = `rgba(110,115,125,${clamp(1.4 - t * 0.5, 0, 0.7)})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const h = Math.min(70, t * 90);
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      const px = x + Math.sin(k * 7 + t * 3) * 7 * k;
      const py = y - k * h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawSnow(): void {
    for (const s of snow) {
      ctx.fillStyle = 'rgba(60,80,100,0.18)';
      ctx.beginPath();
      ctx.arc(s.x + 0.8, s.y + 1.1, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(): void {
    for (const t of railTags) drawTag(ctx, t);
    const def = world.def;
    const total = world.sparks.length;
    flameSlots(ctx, STAGE_W - 16 - total * 30 + 15, 22, world.sparksTaken, total, frame);
    pencilText(ctx, `score ${totalScore()}`, STAGE_W - 30 - total * 30, 23, 15, -0.02, 'right', 'rgba(250,250,245,0.92)');
    if (demo) {
      const n = note('demo', () => makeNote([{ text: 'Watch closely...', size: 16 }, { text: 'R or click to take over', size: 11, color: '#6a6055' }], 200, 8, '#fff4dc'));
      drawNote(ctx, n, OX + SW / 2, OY + 10, -0.02);
      return;
    }
    if (scene === 'playing') {
      const hintAlpha = clamp(6 - sceneTime, 0, 1);
      if (def.hint && hintAlpha > 0) {
        const n = note(`hint${levelIndex}`, () => makeNote([{ text: def.hint!, size: 15 }], 40 + def.hint!.length * 7.6, 20 + levelIndex));
        ctx.globalAlpha = hintAlpha;
        drawNote(ctx, n, OX + SW / 2, OY + SH - 66, 0.012);
        ctx.globalAlpha = 1;
      }
      let tip = '';
      if (stillTime > 3.5 && world.canAct === false) tip = 'Stuck? Press R (or the retry tag)';
      else if (stillTime > 5) tip = 'Arrows pick a cord or ice, Space snips it, R restarts';
      if (tip) {
        const n = note(`tip${tip}`, () => makeNote([{ text: tip, size: 14 }], 40 + tip.length * 7.2, 5, '#fff4dc'));
        drawNote(ctx, n, OX + SW / 2, OY + 12, -0.015);
      }
    }
  }

  function drawWon(): void {
    const a = Math.min(1, sceneTime * 3);
    ctx.fillStyle = `rgba(111,143,168,${0.28 * a})`;
    ctx.fillRect(OX, OY, SW, SH);
    const last = levelIndex + 1 >= LEVELS.length;
    const m = medallion(world.sparksTaken, world.sparks.length, last ? 'All lit!' : 'Hearth lit!');
    const t = clamp(sceneTime / 0.7, 0, 1);
    const bounce = t < 1 ? 1 - Math.abs(Math.cos(t * Math.PI * 2.2)) * (1 - t) * 0.6 : 1;
    const y = -360 + (80 + 360) * Math.min(1, t * 1.6) * (t < 0.62 ? 1 : bounce);
    const sc = 0.95;
    ctx.save();
    ctx.translate(OX + SW / 2, y);
    ctx.rotate(Math.sin(time * 1.7) * 0.025);
    ctx.drawImage(m, (-m.width / 4) * sc, 0, (m.width / 2) * sc, (m.height / 2) * sc);
    ctx.restore();
    tackAt(OX + SW / 2, y + 22);
    if (sceneTime > 0.45) {
      for (const tg of endTags) drawTag(ctx, tg);
      pencilText(ctx, `+${lastScore}  ·  total ${totalScore()}`, OX + SW / 2, 540, 17, -0.02, 'center', 'rgba(60,56,50,0.9)');
      pencilText(ctx, 'space: next   ·   R: replay   ·   esc: hearths', OX + SW / 2, 566, 13, 0.01, 'center');
    }
  }

  function tackAt(x: number, y: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(30,30,40,0.25)';
    ctx.beginPath();
    ctx.arc(x + 3, y + 4, 6, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 6.5);
    g.addColorStop(0, '#ffd0c0');
    g.addColorStop(0.4, '#d0483a');
    g.addColorStop(1, '#6e1a14');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLost(): void {
    const a = Math.min(1, sceneTime * 3);
    ctx.globalAlpha = a;
    const reason = LOSE_TEXT[world.loseReason ?? 'fell'];
    const n = note(`lost${reason}`, () => makeNote([{ text: reason, size: 24, color: '#7c2424' }, { text: 'Space or R: try again   ·   Esc: hearths', size: 13, color: '#6a6055' }], 420, 77));
    drawNote(ctx, n, OX + SW / 2, 214 - (1 - a) * 20, -0.025);
    ctx.globalAlpha = 1;
    if (sceneTime > 0.25) for (const t of endTags) drawTag(ctx, t);
  }

  function drawComplete(): void {
    ctx.fillStyle = `rgba(111,143,168,${Math.min(0.35, sceneTime)})`;
    ctx.fillRect(OX, OY, SW, SH);
    const got = save.sparks.reduce((s, v) => s + Math.max(0, v ?? 0), 0);
    const all = LEVELS.reduce((s, l) => s + (l.sparks?.length ?? 0), 0);
    const n = note(`done${got}${totalScore()}`, () =>
      makeNote(
        [
          { text: 'The Frostwood is warm again', size: 28, color: '#7c2424' },
          { text: `All ${LEVELS.length} hearths lit  ·  ${got}/${all} sparks`, size: 18 },
          { text: `Final score ${totalScore()}`, size: 24 },
          { text: 'Space: back to the hearths', size: 13, color: '#6a6055' },
        ],
        520,
        99,
      ),
    );
    drawNote(ctx, n, OX + SW / 2, 150, 0.015);
    for (let i = 0; i < 5; i++) drawHearth(ctx, OX + 140 + i * 150, 420 + (i % 2) * 14, 1, frame + i * 5, 0.7);
    for (const t of endTags) drawTag(ctx, t);
  }

  // ------------------------------------------------------------ title and hearth path

  function drawTitle(): void {
    paintLayer('title', paintTitle);
    ctx.drawImage(layer, 0, 0, STAGE_W, STAGE_H);
    const sway = Math.sin(time * 1.3) * 8;
    const ex = 484 + sway;
    const ey = 392 - Math.abs(sway) * 0.15;
    drawGlow(ctx, ex, ey, 320);
    drawHearth(ctx, 820, 488, 0, frame, 1.25);
    for (const c of titleCords(ex, ey)) drawCord(ctx, c, 0, c.length - 1, 0, 7 + c.length, 1.25);
    drawEmber(ctx, ex, ey, Math.cos(time * 1.3) * 1.2, 0, frame, sway * 0.6, 'brave', 3.3);
    for (const t of titleTags) drawTag(ctx, t);
    drawTag(ctx, bellTitle);
    if (help) {
      ctx.fillStyle = 'rgba(111,143,168,0.3)';
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      const n = note('help', () =>
        makeNote(
          [
            { text: 'How to play', size: 26, color: '#7c2424' },
            { text: 'Carry the ember to every cold brazier.', size: 15 },
            { text: 'Arrows / Tab pick a red cord or an ice block.', size: 15 },
            { text: 'Space snips the cord or cracks the ice.', size: 15 },
            { text: 'Or click them, or drag the needle across cords.', size: 15 },
            { text: 'Fungus bounces, steam lifts, meltwater puts you out.', size: 15 },
            { text: 'R restarts  ·  Esc goes back  ·  M mutes', size: 15 },
            { text: 'click or press Space to close', size: 12, color: '#6a6055' },
          ],
          470,
          31,
        ),
      );
      drawNote(ctx, n, STAGE_W / 2, 100, -0.012);
    }
  }

  function drawSelect(): void {
    paintLayer(`select${save.unlocked}:${save.sparks.join(',')}`, (c) => paintSelect(c, save.unlocked, save.sparks, LEVELS.map((l) => l.sparks?.length ?? 0)));
    ctx.drawImage(layer, 0, 0, STAGE_W, STAGE_H);
    for (let i = 0; i < LEVELS.length; i++) {
      const best = typeof save.sparks[i] === 'number' ? save.sparks[i] : -1;
      if (best >= 0) {
        const [x, y] = PATH[i];
        const step = Math.floor((frame + i * 4) / 6);
        drawGlow(ctx, x, y - 14, 46, 0.6);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(0.42, 0.42);
        ctx.translate(0, 8);
        drawFlames(step, i);
        ctx.restore();
      }
    }
    const [cx, cy] = PATH[cursor];
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -time * 25;
    ctx.strokeStyle = cursor < save.unlocked ? 'rgba(232,96,30,0.9)' : 'rgba(90,100,115,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 6, 36, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const bob = Math.abs(Math.sin(time * 4)) * 8;
    drawEmber(ctx, cx, cy - 54 - bob, 0, 0, frame, 0, cursor < save.unlocked ? 'happy' : 'worried', 0.85);
    const lv = LEVELS[cursor];
    const best = typeof save.sparks[cursor] === 'number' ? save.sparks[cursor] : -1;
    const locked = cursor >= save.unlocked;
    const sub = locked ? 'frozen shut: light the hearths before it' : best >= 0 ? `lit  ·  best ${best}/${lv.sparks?.length ?? 0} sparks` : 'still cold';
    const n = note(`sel${cursor}:${sub}`, () => makeNote([{ text: `${cursor + 1}. ${lv.name}`, size: 18 }, { text: sub, size: 12, color: '#6a6055' }], 300, 40 + cursor));
    drawNote(ctx, n, 480, 524, 0.01);
    for (const t of selectTags) drawTag(ctx, t);
    drawTag(ctx, bellSelect);
  }

  function drawFlames(step: number, i: number): void {
    for (const [dx, r, h, lean, s] of [[-14, 11, 40, -3, 0], [14, 11, 44, 4, 2], [0, 15, 54, (step % 2) * 3 - 1, 4]] as const) {
      ctx.save();
      ctx.translate(dx, 0);
      paperFire(ctx, 0, 0, r, h, lean, 900 + ((step + s + i) % 5) * 3, false);
      ctx.restore();
    }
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
    cv.removeEventListener('pointerdown', onPointerDown);
    cv.removeEventListener('pointermove', onPointerMove);
    cv.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('pointerup', onPointerUp);
    cv.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
