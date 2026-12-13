import { Keyboard } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { LEVELS } from './levels';
import { SOLUTIONS } from './solutions';
import { frames, type Frame } from './solver';
import { HEROES, IDLE, TILE, World, starsFor, type Cause, type PadInput, type Who, type WorldEvent } from './world';
import {
  INK, PAL, clamp01, easeOutBack, easeOutCubic, gauge, gemIcon, glow, keyCap, lamp, lcd, lcdWidth, padlock, painted, plate, rgba, rivet,
  rng, spring, stamp, stencil, stencilWidth, textWidth, toggleSwitch, typed, wrapLines,
} from './art';
import { POSE, bakeArt, drawHero, type HeroPose } from './heroes';
import {
  CHAPTER_NAMES, VIEW_H, VIEW_W, buildStatic, drawCrate, drawDoor, drawExit, drawGem, drawHazardRun, drawHazards, drawLever,
  drawPlate, drawPlatform, drawTrack, mossDecal, type StaticLayers,
} from './render';
import { H, HUD, W, WALL_Y, buildFrame, buildHudPlate, buildIronWall, buildTitle } from './scenes';

const SLUG = 'volt-and-moss';

type Scene = 'title' | 'howto' | 'select' | 'playing' | 'paused' | 'cleared' | 'complete';

interface Save {
  unlocked: number;
  stars: number[];
  times: number[];
}

const KEYS: Record<Who, { left: string; right: string; jump: string; use: string }> = {
  volt: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', use: 'KeyS' },
  moss: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', use: 'ArrowDown' },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'dust' | 'spark' | 'leaf' | 'ring' | 'glint' | 'chip';
  grav: number;
  spin: number;
}

interface HeroFx extends HeroPose {
  blinkT: number;
  dustT: number;
  sqV: number;
}

interface Btn {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  act: () => void;
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1);
};

const TITLE_ITEMS = [
  { id: 'play', label: 'PLAY' },
  { id: 'how', label: 'HOW TO PLAY' },
  { id: 'walk', label: 'WALKTHROUGH' },
];
const PLATE_X = 800;
const PLATE_W = 140;
const PLATE_Y = (i: number) => 268 + i * 62;

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Volt & Moss');
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const keys = new Keyboard();
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, stars: [], times: [] });
  let save = store.load();

  let scene: Scene = 'title';
  let levelIndex = Math.min(save.unlocked, LEVELS.length) - 1;
  let cursor = levelIndex;
  let titleSel = 0;
  let walkPick = false;
  let world = new World(LEVELS[levelIndex]);
  let layers: StaticLayers | null = null;
  let deaths = 0;
  let deathTimer = 0;
  let clearTimer = 0;
  let sceneTime = 0;
  let wipeT = 9;
  let t = 0;
  let shake = 0;
  let flash = 0;
  let flashColor = '#fff';
  let hintTime = 0;
  let lastCause: Cause = 'tar';
  let demo: Generator<Frame, void, void> | null = null;
  let demoDone = false;
  let result = { stars: 0, time: 0, gems: 0, total: 0, best: false, revealed: 0 };
  const particles: Particle[] = [];
  const overlay: Particle[] = [];
  const prev = new Map<object, { x: number; y: number }>();
  const fx: Record<Who, HeroFx> = { volt: newFx(1), moss: newFx(-1) };
  const titleFx: Record<Who, { blinkT: number; blink: boolean; hop: number; phase: number }> = {
    volt: { blinkT: 2.2, blink: false, hop: 0, phase: 0.6 },
    moss: { blinkT: 3.1, blink: false, hop: 0, phase: 2.4 },
  };
  /** Moss tufts left where Moss walked, per level (max 40 each), kept for the session. */
  const decals = new Map<number, Map<string, [number, number]>>();
  const title = buildTitle(dpr);
  const frameLayer = buildFrame(dpr);
  const hudPlate = buildHudPlate(dpr);
  const ironWall = buildIronWall(dpr);
  const art = new Map<string, ReturnType<typeof bakeArt>>();
  const hover = new Map<string, { v: number; x: number }>();
  const mouse = { x: -1, y: -1, active: 0 };
  let click: { x: number; y: number } | null = null;
  let hoverId = '';

  function newFx(facing: number): HeroFx {
    return { ...POSE, facing, blinkT: 2 + Math.random() * 2, dustT: 0, sqV: 0 };
  }

  function heroArt(who: Who, scale: number, blink = false, grin = false): ReturnType<typeof bakeArt> {
    const key = who + scale + (blink ? 'b' : '') + (grin ? 'g' : '');
    let a = art.get(key);
    if (!a) {
      a = bakeArt(who, scale, dpr, { blink, grin, look: who === 'volt' ? [1, 0.1] : [-1, 0] });
      art.set(key, a);
    }
    return a;
  }

  function blitArt(a: ReturnType<typeof bakeArt>, x: number, y: number, sx = 1, sy = 1, rot = 0): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.drawImage(a.c, -a.ax, -a.ay, a.c.width / dpr, a.c.height / dpr);
    ctx.restore();
  }

  const totalStars = () => save.stars.reduce((a, b) => a + (b || 0), 0);

  function go(next: Scene): void {
    scene = next;
    sceneTime = 0;
    wipeT = reduce ? 9 : 0;
  }

  function startLevel(i: number, fresh = true, watch = false): void {
    levelIndex = i;
    world = new World(LEVELS[i]);
    demo = watch ? frames(world, SOLUTIONS[i]) : null;
    demoDone = false;
    layers = buildStatic(world, dpr, i);
    const d = decals.get(i);
    if (d) {
      const g = layers.base.getContext('2d')!;
      g.save();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const [x, y] of d.values()) mossDecal(g, x, y, x * 7 + y);
      g.restore();
    }
    prev.clear();
    particles.length = 0;
    overlay.length = 0;
    fx.volt = newFx(1);
    fx.moss = newFx(-1);
    deathTimer = 0;
    clearTimer = 0;
    if (fresh) {
      deaths = 0;
      hintTime = 0;
    }
    go('playing');
  }

  function pad(who: Who): PadInput {
    const k = KEYS[who];
    return {
      left: keys.isDown(k.left),
      right: keys.isDown(k.right),
      jump: keys.isDown(k.jump),
      jumpPressed: keys.wasPressed(k.jump),
      usePressed: keys.wasPressed(k.use),
    };
  }

  const confirm = () => keys.anyPressed(['Enter', 'Space', 'NumpadEnter']);
  const back = () => keys.anyPressed(['Escape']);

  // ------------------------------------------------------------ pointer

  const toCanvas = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const onMove = (e: PointerEvent) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = 3;
  };
  const onDown = (e: PointerEvent) => {
    onMove(e);
    click = toCanvas(e);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);

  const hit = (b: Btn, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  const toggleSound = () => {
    sfx.toggleMuted();
    clack();
  };
  const moreGames = () => {
    clack();
    location.href = '../';
  };

  function tileBox(i: number): { x: number; y: number; w: number; h: number } {
    return { x: 256 + (i % 5) * 124, y: 128 + Math.floor(i / 5) * 100, w: 108, h: 86 };
  }

  const SLAB = { w: 560, h: 410 };
  const slabPos = () => ({ x: (W - SLAB.w) / 2, y: (H - SLAB.h) / 2 + 8 });
  const PAUSE = { w: 380, h: 430 };

  function buttons(): Btn[] {
    switch (scene) {
      case 'title':
        return [
          ...TITLE_ITEMS.map((it, i): Btn => ({ id: it.id, x: PLATE_X, y: PLATE_Y(i), w: PLATE_W, h: 48, act: () => titleAct(i) })),
          { id: 'sound', x: 878, y: 540, w: 56, h: 40, act: toggleSound },
          { id: 'more', x: 22, y: 546, w: 124, h: 30, act: moreGames },
        ];
      case 'howto':
        return [{ id: 'gotit', x: 716, y: 528, w: 190, h: 52, act: () => { clack(); go('title'); } }, { id: 'sound', x: 900, y: 40, w: 48, h: 40, act: toggleSound }];
      case 'select': {
        const out: Btn[] = LEVELS.map((_d, i) => ({ id: 'tile' + i, ...tileBox(i), act: () => pickLevel(i) }));
        out.push(
          { id: 'back', x: 24, y: 22, w: 110, h: 44, act: () => { clack(); go('title'); } },
          { id: 'sound', x: 878, y: 24, w: 56, h: 40, act: toggleSound },
          { id: 'more', x: 22, y: 568, w: 124, h: 30, act: moreGames },
        );
        return out;
      }
      case 'cleared': {
        const { x, y } = slabPos();
        return [
          { id: 'next', x: x + 40, y: y + 326, w: 210, h: 50, act: () => nextLevel() },
          { id: 'replay', x: x + 270, y: y + 326, w: 130, h: 50, act: () => startLevel(levelIndex) },
          { id: 'map', x: x + 420, y: y + 326, w: 100, h: 50, act: () => toMap(Math.min(levelIndex + 1, LEVELS.length - 1)) },
        ];
      }
      case 'paused': {
        const x = (W - PAUSE.w) / 2 + 70;
        const y = (H - PAUSE.h) / 2;
        const mk = (id: string, i: number, act: () => void): Btn => ({ id, x, y: y + 104 + i * 64, w: PAUSE.w - 110, h: 50, act });
        return [
          mk('resume', 0, () => { scene = 'playing'; }),
          mk('restart', 1, () => startLevel(levelIndex, false)),
          mk('watch', 2, () => startLevel(levelIndex, false, true)),
          mk('quit', 3, () => toMap(levelIndex)),
          { id: 'hudsound', x: 904, y: 3, w: 38, h: 34, act: () => sfx.toggleMuted() },
        ];
      }
      case 'playing':
        return [
          { id: 'hudsound', x: 904, y: 3, w: 38, h: 34, act: () => sfx.toggleMuted() },
          { id: 'hudpause', x: 860, y: 3, w: 38, h: 34, act: () => { if (world.status === 'playing') scene = 'paused'; } },
        ];
      case 'complete':
        return [{ id: 'finmap', x: W - 236, y: H - 96, w: 200, h: 52, act: () => toMap(0) }];
    }
  }

  function focusedId(): string {
    switch (scene) {
      case 'title': return TITLE_ITEMS[titleSel].id;
      case 'select': return 'tile' + cursor;
      case 'howto': return 'gotit';
      case 'cleared': return 'next';
      case 'paused': return 'resume';
      case 'complete': return 'finmap';
      default: return '';
    }
  }

  const hov = (id: string) => hover.get(id)?.x ?? 0;

  function updatePointer(dt: number): void {
    const list = buttons();
    const over = mouse.active > 0 ? list.find((b) => hit(b, mouse.x, mouse.y)) : undefined;
    const id = over?.id ?? '';
    if (id && id !== hoverId) {
      tick();
      const ti = TITLE_ITEMS.findIndex((it) => it.id === id);
      if (scene === 'title' && ti >= 0) titleSel = ti;
      if (scene === 'select' && id.startsWith('tile')) cursor = Number(id.slice(4));
    }
    hoverId = id;
    canvas.style.cursor = id ? 'pointer' : 'default';
    const focus = focusedId();
    for (const b of list) {
      let s = hover.get(b.id);
      if (!s) hover.set(b.id, (s = { v: 0, x: 0 }));
      spring(s, b.id === hoverId || b.id === focus ? 1 : 0, dt, 380, 16);
    }
    if (click) {
      const c = click;
      click = null;
      const b = list.find((bb) => hit(bb, c.x, c.y));
      if (b) b.act();
    }
  }

  // ------------------------------------------------------------ sound

  /** A tiny metal tick for focus changes. */
  function tick(): void {
    sfx.noise({ duration: 0.02, filterFreq: 4200, volume: 0.05 });
  }

  /** A toggle switch or bolted plate being thrown. */
  function clack(): void {
    sfx.noise({ duration: 0.035, filterFreq: 2600, volume: 0.14 });
    sfx.tone({ freq: 190, slideTo: 120, duration: 0.05, type: 'square', volume: 0.05 });
  }

  /** The hum and clunk of a breaker closing. */
  function breaker(): void {
    sfx.noise({ duration: 0.06, filterFreq: 900, volume: 0.22 });
    sfx.tone({ freq: 100, duration: 0.25, type: 'sawtooth', volume: 0.05, delay: 0.05 });
    sfx.tone({ freq: 200, duration: 0.25, type: 'triangle', volume: 0.05, delay: 0.05 });
  }

  // ------------------------------------------------------------ menu actions

  function titleAct(i: number): void {
    titleSel = i;
    if (i === 0) openSelect(false);
    else if (i === 1) openHowTo();
    else openSelect(true);
  }

  function openSelect(walk: boolean): void {
    walkPick = walk;
    go('select');
    cursor = Math.min(save.unlocked, LEVELS.length) - 1;
    breaker();
  }

  function openHowTo(): void {
    clack();
    go('howto');
  }

  function pickLevel(i: number): void {
    cursor = i;
    if (i < save.unlocked) {
      breaker();
      startLevel(i, true, walkPick);
    } else {
      sfx.tone({ freq: 90, duration: 0.18, type: 'sawtooth', volume: 0.1 });
      sfx.noise({ duration: 0.04, filterFreq: 1800, volume: 0.12 });
    }
  }

  function nextLevel(): void {
    if (levelIndex + 1 >= LEVELS.length) {
      go('complete');
      overlay.length = 0;
      sfx.sequence([392, 523, 659, 784, 659, 784, 1046], 0.13, { type: 'triangle', volume: 0.14 });
      sfx.tone({ freq: 98, duration: 1.2, type: 'sawtooth', volume: 0.05 });
    } else startLevel(levelIndex + 1);
  }

  function toMap(at: number): void {
    walkPick = false;
    go('select');
    particles.length = 0;
    overlay.length = 0;
    cursor = at;
  }

  // ------------------------------------------------------------ particles

  function emit(x: number, y: number, n: number, o: Partial<Particle> & { speed?: number; spread?: number; dir?: number; colors?: string[] }, into = particles): void {
    for (let i = 0; i < n && into.length < 500; i++) {
      const a = (o.dir ?? -Math.PI / 2) + (Math.random() - 0.5) * (o.spread ?? Math.PI * 2);
      const sp = (o.speed ?? 120) * (0.4 + Math.random() * 0.8);
      const max = (o.max ?? 0.6) * (0.6 + Math.random() * 0.6);
      into.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: max, max,
        size: (o.size ?? 3) * (0.6 + Math.random() * 0.8),
        color: o.colors ? o.colors[Math.floor(Math.random() * o.colors.length)] : (o.color ?? '#fff'),
        kind: o.kind ?? 'dust', grav: o.grav ?? 300, spin: (Math.random() - 0.5) * 10,
      });
    }
  }

  function updateParticles(list: Particle[], dt: number): void {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.vy += p.grav * dt;
      if (p.kind === 'leaf' || p.kind === 'dust') {
        p.vx *= 0.96;
        if (p.kind === 'leaf') p.vy = Math.min(p.vy, 60);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  /** Flash-style effects: additive sparks and glints, soft dust, painted leaves and paint chips. */
  function drawParticles(list: Particle[]): void {
    ctx.save();
    ctx.lineCap = 'round';
    for (const p of list) {
      const k = p.life / p.max;
      switch (p.kind) {
        case 'dust': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = rgba(p.color, 0.45 * k);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.6 - k * 0.6), 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'spark': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(p.color, Math.min(1, k * 1.6));
          ctx.lineWidth = Math.max(0.8, p.size * 0.35);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
          ctx.stroke();
          break;
        }
        case 'leaf':
        case 'chip': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin * (p.max - p.life));
          ctx.globalAlpha = Math.min(1, k * 2);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          if (p.kind === 'leaf') ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
          else ctx.rect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 0.7;
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 'ring': {
          ctx.globalCompositeOperation = 'lighter';
          const g = 1 - k;
          ctx.strokeStyle = rgba(p.color, 0.8 * k);
          ctx.lineWidth = 3 * k + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + g * 28, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'glint': {
          ctx.globalCompositeOperation = 'lighter';
          const s = p.size * (0.4 + k);
          ctx.strokeStyle = rgba(p.color, Math.min(1, k * 1.5));
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(p.x - s, p.y);
          ctx.lineTo(p.x + s, p.y);
          ctx.moveTo(p.x, p.y - s);
          ctx.lineTo(p.x, p.y + s);
          ctx.stroke();
          ctx.fillStyle = rgba(p.color, 0.5 * k);
          ctx.beginPath();
          ctx.arc(p.x, p.y, s * 0.35, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ world events -> juice

  function onEvent(e: WorldEvent): void {
    switch (e.type) {
      case 'jump': {
        const f = fx[e.who];
        f.squash = 0.26;
        f.sqV = 0;
        if (e.who === 'volt') {
          emit(e.x, e.y, 6, { kind: 'spark', colors: [PAL.spark, PAL.live, '#ffffff'], speed: 170, dir: Math.PI / 2, spread: 2.4, max: 0.25, grav: 0, size: 3 });
          sfx.tone({ freq: 220, slideTo: 520, duration: 0.1, type: 'square', volume: 0.06 });
          sfx.noise({ duration: 0.05, filterFreq: 5000, volume: 0.04 });
        } else {
          emit(e.x, e.y, 3, { kind: 'leaf', colors: [PAL.leaf, PAL.leafDark, '#9ad45a'], speed: 80, dir: Math.PI / 2, spread: 2.6, max: 0.8, grav: 120, size: 3.5 });
          sfx.tone({ freq: 180, slideTo: 380, duration: 0.12, type: 'triangle', volume: 0.13 });
        }
        break;
      }
      case 'land': {
        if (e.speed < 160) break;
        const k = Math.min(1, e.speed / 800);
        const f = fx[e.who];
        f.squash = -0.12 - 0.2 * k;
        f.sqV = 0;
        emit(e.x, e.y, 3 + Math.floor(k * 4), { kind: 'dust', color: '#b8a888', speed: 80 * k + 30, dir: -Math.PI / 2, spread: Math.PI * 0.9, max: 0.45, grav: -10, size: 3 });
        if (e.speed > 700) shake = Math.max(shake, 3);
        sfx.noise({ duration: 0.06, filterFreq: 400 + k * 300, volume: 0.08 + k * 0.1 });
        if (e.who === 'volt') sfx.tone({ freq: 520, slideTo: 300, duration: 0.07, type: 'triangle', volume: 0.04 });
        break;
      }
      case 'gem': {
        const col = e.who === 'volt' ? '#ffe878' : '#b8ff8a';
        emit(e.x, e.y, 8, { kind: 'spark', colors: [col, '#ffffff'], speed: 160, max: 0.4, grav: 60, size: 3 });
        emit(e.x, e.y, 1, { kind: 'ring', color: col, speed: 0, max: 0.4, grav: 0, size: 6 });
        emit(e.x, e.y, 3, { kind: 'glint', color: '#ffffff', speed: 40, max: 0.5, grav: 0, size: 6 });
        const base = e.who === 'volt' ? 880 : 660;
        const step = Math.pow(2, (Math.min(e.count, 12) - 1) / 12);
        sfx.sequence([base * step, base * step * 1.5], 0.06, { type: e.who === 'volt' ? 'square' : 'triangle', volume: 0.08 });
        break;
      }
      case 'die': {
        lastCause = e.cause;
        if (e.who === 'volt') {
          emit(e.x, e.y, 18, { kind: 'spark', colors: [PAL.spark, PAL.live, '#ffffff'], speed: 280, max: 0.5, grav: 200, size: 3 });
          emit(e.x, e.y, 6, { kind: 'chip', colors: ['#ffd55a', '#1e1e22', '#b8c0c6'], speed: 220, max: 1, grav: 600, size: 4 });
        } else {
          emit(e.x, e.y, 16, { kind: 'leaf', colors: [PAL.leaf, PAL.leafDark, '#9ad45a', '#c07a4a'], speed: 240, max: 1.1, grav: 300, size: 4 });
        }
        const cause = e.cause === 'electric' ? PAL.live : e.cause === 'thorns' ? PAL.thorn : PAL.tarSheen;
        emit(e.x, e.y, 1, { kind: 'ring', color: cause, speed: 0, max: 0.5, grav: 0, size: 8 });
        shake = 7;
        flash = 0.3;
        flashColor = e.cause === 'electric' ? '#bff8ff' : e.cause === 'thorns' ? '#e0c8ff' : '#6a5a7a';
        sfx.noise({ duration: 0.45, filterFreq: 2400, filterTo: 200, volume: 0.3 });
        sfx.tone({ freq: e.cause === 'electric' ? 60 : 420, slideTo: e.cause === 'electric' ? 55 : 60, duration: 0.5, type: 'sawtooth', volume: 0.12 });
        break;
      }
      case 'lever':
        emit(e.x, e.y, 6, { kind: 'spark', colors: [PAL.live, '#ffffff'], speed: 120, max: 0.22, grav: 0, size: 2.5 });
        sfx.noise({ duration: 0.04, filterFreq: 2200, volume: 0.18 });
        sfx.tone({ freq: e.on ? 110 : 80, duration: 0.12, type: 'sawtooth', volume: 0.06, delay: 0.02 });
        break;
      case 'plate':
        sfx.tone({ freq: e.down ? 160 : 220, slideTo: e.down ? 110 : 300, duration: 0.09, type: 'triangle', volume: 0.18 });
        sfx.noise({ duration: 0.03, filterFreq: 1400, volume: 0.08 });
        if (e.down) emit(e.x, e.y, 4, { kind: 'dust', color: '#b8a888', speed: 50, dir: -Math.PI / 2, spread: 2.6, max: 0.35, grav: -20 });
        break;
      case 'door':
        sfx.noise({ duration: 0.4, filterFreq: e.open ? 300 : 1100, filterTo: e.open ? 1100 : 300, volume: 0.12 });
        sfx.tone({ freq: e.open ? 70 : 90, slideTo: e.open ? 110 : 60, duration: 0.35, type: 'sawtooth', volume: 0.04 });
        break;
      case 'exit':
        if (e.on) {
          sfx.tone({ freq: e.who === 'volt' ? 1046 : 784, duration: 0.12, type: 'triangle', volume: 0.1 });
          const ex = world.exits[e.who];
          emit(ex.x + TILE / 2, ex.y + TILE, 5, { kind: 'glint', color: e.who === 'volt' ? '#bff4ff' : '#d0ffb0', speed: 50, max: 0.6, grav: -30, size: 5 });
        }
        break;
      case 'push':
        emit(e.x, e.y, 1, { kind: 'dust', color: '#a89070', speed: 30, dir: -Math.PI / 2, spread: 2, max: 0.35, grav: -10 });
        sfx.noise({ duration: 0.05, filterFreq: 300, volume: 0.06 });
        break;
      case 'thud':
        emit(e.x, e.y, 7, { kind: 'dust', color: '#a89070', speed: 70, dir: -Math.PI / 2, spread: 2.8, max: 0.45, grav: -10, size: 4 });
        emit(e.x, e.y, 3, { kind: 'chip', color: '#a8743a', speed: 90, dir: -Math.PI / 2, spread: 2, max: 0.6, grav: 500, size: 3 });
        sfx.noise({ duration: 0.12, filterFreq: 260, volume: 0.25 });
        shake = Math.max(shake, 4);
        break;
      case 'clear':
        break;
    }
  }

  function onCleared(): void {
    const gems = world.gemsTaken;
    const stars = starsFor(world.def, world.time, gems, world.gemTotal);
    const i = levelIndex;
    const best = (save.stars[i] ?? 0) < stars || !save.times[i] || world.time < save.times[i];
    const next = { ...save, stars: [...save.stars], times: [...save.times] };
    next.stars[i] = Math.max(next.stars[i] ?? 0, stars);
    next.times[i] = next.times[i] ? Math.min(next.times[i], world.time) : world.time;
    next.unlocked = Math.max(next.unlocked, Math.min(LEVELS.length, i + 2));
    save = next;
    store.save(save);
    result = { stars, time: world.time, gems, total: world.gemTotal, best, revealed: 0 };
    scene = 'cleared';
    sceneTime = 0;
    breaker();
    sfx.sequence([392, 523, 659, 784], 0.1, { type: 'triangle', volume: 0.12 });
  }

  // ------------------------------------------------------------ update

  function stepFx(f: HeroFx, dt: number): void {
    const s = { v: f.sqV, x: f.squash };
    spring(s, 0, dt, 420, 14);
    f.sqV = s.v;
    f.squash = s.x;
    f.blinkT -= dt;
    f.blink = f.blinkT < 0.12 ? 1 : 0;
    if (f.blinkT < 0) f.blinkT = 2 + Math.random() * 3;
  }

  function updateHeroFx(dt: number): void {
    for (const who of HEROES) {
      const f = fx[who];
      const p = world.players[who];
      const o = world.players[who === 'volt' ? 'moss' : 'volt'];
      stepFx(f, dt);
      f.facing = p.facing;
      f.air = !p.grounded;
      f.vy = p.vy;
      f.push = p.pushing;
      f.run = Math.abs(p.vx) > 20 ? p.runTime : 0;
      f.happy += ((p.atExit ? 1 : 0) - f.happy) * Math.min(1, dt * 8);
      f.shock = world.status === 'dead' ? 1 : 0;
      const lx = f.run > 0 ? 1 : Math.max(-1, Math.min(1, ((o.x - p.x) / 120) * p.facing));
      const ly = f.run > 0 ? 0 : Math.max(-1, Math.min(1, (o.y - p.y) / 120));
      f.lookX += (lx - f.lookX) * Math.min(1, dt * 10);
      f.lookY += (ly - f.lookY) * Math.min(1, dt * 10);
      if (p.grounded && Math.abs(p.vx) > 120 && p.alive) {
        f.dustT -= dt;
        if (f.dustT <= 0) {
          f.dustT = 0.16;
          if (who === 'volt') emit(p.x + p.w / 2 - p.facing * 8, p.y + p.h - 2, 1, { kind: 'dust', color: '#a89878', speed: 25, dir: -Math.PI / 2 - p.facing * 0.8, spread: 0.6, max: 0.4, grav: -20, size: 2.5 });
          else emit(p.x + p.w / 2 - p.facing * 8, p.y + p.h - 4, 1, { kind: 'leaf', colors: [PAL.leaf, PAL.leafDark], speed: 20, dir: -Math.PI / 2, spread: 1, max: 0.6, grav: 80, size: 2 });
        }
      }
      if (who === 'moss' && p.alive && p.grounded && Math.abs(p.vx) > 20) growMoss(p.x + p.w / 2, p.y + p.h + 1);
    }
  }

  function growMoss(px: number, py: number): void {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    if (world.tileAt(tx, ty) !== '#' || world.tileAt(tx, ty - 1) !== '.') return;
    let d = decals.get(levelIndex);
    if (!d) decals.set(levelIndex, (d = new Map()));
    const key = tx + ',' + ty;
    if (d.has(key) || d.size >= 40) return;
    const x = tx * TILE + TILE / 2;
    const y = ty * TILE;
    d.set(key, [x, y]);
    if (layers) {
      const g = layers.base.getContext('2d')!;
      g.save();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      mossDecal(g, x, y, x * 7 + y);
      g.restore();
    }
  }

  function updateTitleFx(dt: number): void {
    for (const who of HEROES) {
      const f = titleFx[who];
      f.blinkT -= dt;
      f.blink = f.blinkT < 0.13;
      if (f.blinkT < 0) f.blinkT = 2.5 + Math.random() * 3;
      f.phase = (f.phase + dt) % 4.2;
      f.hop = !reduce && f.phase < 0.42 ? Math.sin((f.phase / 0.42) * Math.PI) * 18 : 0;
    }
  }

  function ambient(dt: number): void {
    if (Math.random() < dt * 4) {
      const x = Math.floor(Math.random() * 30);
      const y = Math.floor(Math.random() * 18);
      if (world.tileAt(x, y) === 'E') emit(x * TILE + Math.random() * TILE, y * TILE + 6, 2, { kind: 'spark', colors: [PAL.spark, PAL.live], speed: 110, dir: -Math.PI / 2, spread: 1.6, max: 0.22, grav: 200, size: 2.5 });
    }
  }

  function snapshot(): void {
    for (const who of HEROES) prev.set(world.players[who], { x: world.players[who].x, y: world.players[who].y });
    for (const c of world.crates) prev.set(c, { x: c.x, y: c.y });
    for (const p of world.platforms) prev.set(p, { x: p.x, y: p.y });
  }

  function update(dt: number): void {
    t += dt;
    sceneTime += dt;
    wipeT += dt;
    mouse.active = Math.max(0, mouse.active - dt);
    shake = Math.max(0, shake - dt * 30);
    flash = Math.max(0, flash - dt);
    if (keys.wasPressed('KeyM')) toggleSound();
    updatePointer(dt);

    switch (scene) {
      case 'title': {
        updateTitleFx(dt);
        const dy = (keys.anyPressed(['ArrowDown', 'KeyS']) ? 1 : 0) - (keys.anyPressed(['ArrowUp', 'KeyW']) ? 1 : 0);
        if (dy) {
          const n = Math.max(0, Math.min(TITLE_ITEMS.length - 1, titleSel + dy));
          if (n !== titleSel) {
            titleSel = n;
            tick();
          }
        }
        if (keys.wasPressed('KeyH')) openHowTo();
        else if (confirm()) titleAct(titleSel);
        break;
      }
      case 'howto':
        updateTitleFx(dt);
        if (confirm() || back() || keys.wasPressed('KeyH')) {
          clack();
          go('title');
        }
        break;
      case 'select': {
        const dx = (keys.anyPressed(['ArrowRight', 'KeyD']) ? 1 : 0) - (keys.anyPressed(['ArrowLeft', 'KeyA']) ? 1 : 0);
        const dy = (keys.anyPressed(['ArrowDown', 'KeyS']) ? 1 : 0) - (keys.anyPressed(['ArrowUp', 'KeyW']) ? 1 : 0);
        if (dx || dy) {
          const next = Math.max(0, Math.min(LEVELS.length - 1, cursor + dx + dy * 5));
          if (next !== cursor) {
            cursor = next;
            tick();
          }
        }
        if (confirm()) pickLevel(cursor);
        else if (back()) go('title');
        break;
      }
      case 'playing': {
        if (back() || keys.wasPressed('KeyP')) {
          scene = 'paused';
          clack();
          break;
        }
        if (keys.wasPressed('KeyR') && world.status === 'playing') {
          startLevel(levelIndex, false);
          break;
        }
        if (keys.wasPressed('KeyH') && !demo) {
          startLevel(levelIndex, false, true);
          break;
        }
        if (demo && (confirm() || keys.wasPressed('KeyH'))) {
          startLevel(levelIndex, false);
          break;
        }
        hintTime += dt;
        snapshot();
        let input: Frame = { volt: IDLE, moss: IDLE };
        if (demo) {
          const next = demo.next();
          if (next.done) demoDone = true;
          else input = next.value;
        } else if (world.status === 'playing') input = { volt: pad('volt'), moss: pad('moss') };
        world.step(input);
        for (const e of world.events) onEvent(e);
        updateHeroFx(dt);
        ambient(dt);
        if (demoDone && world.status === 'playing') startLevel(levelIndex, false);
        if (world.status === 'dead') {
          deathTimer += dt;
          if (deathTimer > 1.1) {
            deaths++;
            startLevel(levelIndex, false);
          }
        } else if (world.status === 'cleared') {
          clearTimer += dt;
          if (clearTimer === dt) {
            for (const who of HEROES) {
              const ex = world.exits[who];
              emit(ex.x + TILE / 2, ex.y + 10, 16, { kind: 'spark', colors: [PAL.spark, PAL.live, '#ffffff', '#b8ff8a'], speed: 240, max: 0.7, grav: 260, size: 3 });
              emit(ex.x + TILE / 2, ex.y + 20, 1, { kind: 'ring', color: who === 'volt' ? PAL.live : '#8cff78', speed: 0, max: 0.6, grav: 0, size: 10 });
            }
          }
          if (clearTimer > 0.9) {
            if (demo) startLevel(levelIndex, false);
            else onCleared();
          }
        }
        break;
      }
      case 'paused':
        if (back() || confirm() || keys.wasPressed('KeyP')) scene = 'playing';
        else if (keys.wasPressed('KeyR')) startLevel(levelIndex, false);
        else if (keys.wasPressed('KeyH')) startLevel(levelIndex, false, true);
        else if (keys.wasPressed('KeyQ')) toMap(levelIndex);
        break;
      case 'cleared': {
        for (const who of HEROES) stepFx(fx[who], dt);
        const want = Math.min(result.stars, Math.floor((sceneTime - 0.45) / 0.35) + 1);
        if (want > result.revealed && sceneTime > 0.45) {
          result.revealed = want;
          sfx.noise({ duration: 0.07, filterFreq: 1800, volume: 0.25 });
          sfx.tone({ freq: 520 * Math.pow(1.26, want - 1), duration: 0.16, type: 'triangle', volume: 0.12 });
          const { x, y } = slabPos();
          const sx = x + SLAB.w / 2 + (want - 2) * 84;
          emit(sx, y + 128, 10, { kind: 'spark', colors: [PAL.spark, '#ffffff', PAL.amber], speed: 200, max: 0.45, grav: 200, size: 3 }, overlay);
          emit(sx, y + 128, 1, { kind: 'ring', color: PAL.amber, speed: 0, max: 0.4, grav: 0, size: 18 }, overlay);
          if (!reduce) shake = Math.max(shake, 3);
        }
        if (sceneTime > 0.4) {
          if (confirm()) nextLevel();
          else if (keys.wasPressed('KeyR')) startLevel(levelIndex);
          else if (back()) toMap(Math.min(levelIndex + 1, LEVELS.length - 1));
        }
        break;
      }
      case 'complete':
        updateTitleFx(dt);
        if (Math.random() < dt * 8) emit(Math.random() * W, -10, 1, { kind: 'leaf', colors: [PAL.leaf, PAL.leafDark, '#9ad45a'], speed: 30, dir: Math.PI / 2, spread: 1, max: 6, grav: 40, size: 4 }, overlay);
        if (sceneTime > 0.6 && (confirm() || back())) toMap(0);
        break;
    }
    if (reduce) shake = 0;
    updateParticles(particles, dt);
    updateParticles(overlay, dt);
    keys.endFrame();
  }

  // ------------------------------------------------------------ shared UI pieces

  /**
   * A bolted enamel plate button. Hover or focus pushes it in 2 px and lights its indicator lamp;
   * the focused plate's lamp blinks.
   */
  function plateButton(id: string, x: number, y: number, w: number, h: number, label: string, o: { primary?: boolean; key?: string; lampSide?: 'left' | 'none'; size?: number } = {}): void {
    const k = clamp01(hov(id));
    const push = k * 2;
    const focused = focusedId() === id;
    plate(ctx, x, y + push, w, h, { base: o.primary ? '#7a5a3a' : '#55606a', seed: x + y, rust: 2, line: 2, bevel: 1 - k * 1.6 });
    const inner = new Path2D();
    inner.roundRect(x + 13, y + 9 + push, w - 26, h - 18, 3);
    painted(ctx, inner, o.primary ? '#c8483a' : '#f0e6cc', o.primary ? '#8a2a20' : '#cfc2a0', x, y + push, x, y + h + push);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke(inner);
    const size = o.size ?? Math.min(18, (w - 34) / Math.max(4, label.length * 0.82));
    stamp(ctx, label, x + w / 2, y + h / 2 + 1 + push, { size, align: 'center', color: o.primary ? '#f6eed8' : '#2a2a2a', track: 1.5 });
    if (o.lampSide !== 'none') {
      const on = k > 0.5 && (!focused || hoverId === id || Math.floor(t * 3) % 2 === 0);
      lamp(ctx, x - 12, y + h / 2, 5, '#7dff8a', on || (focused && Math.floor(t * 3) % 2 === 0));
    }
    if (o.key) keyCap(ctx, x + w - 2, y + 2 + push, o.key, o.key.length > 1 ? 10 + o.key.length * 7 : 22, 20);
  }

  /** A riveted iron slab with corner brackets and a centre jewel, bolted over the scene. */
  function slab(x: number, y: number, w: number, h: number, seed: number, jewel: string = PAL.live): void {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x + 8, y + 10, w, h);
    plate(ctx, x, y, w, h, { base: '#4e5860', seed, rust: 6, line: 2.6, r: 6, screws: false });
    const inner = new Path2D();
    inner.roundRect(x + 16, y + 16, w - 32, h - 32, 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke(inner);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 17, y + 17, w - 32, h - 32, 4);
    ctx.stroke();
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      const p = new Path2D();
      p.moveTo(cx, cy);
      p.lineTo(cx + sx * 46, cy);
      p.lineTo(cx + sx * 46, cy + sy * 10);
      p.lineTo(cx + sx * 10, cy + sy * 10);
      p.lineTo(cx + sx * 10, cy + sy * 46);
      p.lineTo(cx, cy + sy * 46);
      p.closePath();
      painted(ctx, p, '#e0b860', '#7a5a20', cx, cy, cx + sx * 46, cy + sy * 46);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke(p);
      rivet(ctx, cx + sx * 5.5, cy + sy * 5.5, 2.4, true, cx + cy);
      rivet(ctx, cx + sx * 36, cy + sy * 5, 1.6);
      rivet(ctx, cx + sx * 5, cy + sy * 36, 1.6);
    }
    // the centre jewel on its brass bezel
    const jx = x + w / 2;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(jx, y, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    const bz = new Path2D();
    bz.ellipse(jx, y, 20, 10, 0, 0, Math.PI * 2);
    painted(ctx, bz, '#f0d080', '#8a6420', jx - 20, y - 10, jx + 20, y + 10);
    lamp(ctx, jx, y, 6.5, jewel, true);
  }

  function soundSwitch(id: string, x: number, y: number, w: number, h: number): void {
    toggleSwitch(ctx, x, y, w, h - 12, !sfx.isMuted, 'SOUND', clamp01(hov(id)) * 2);
  }

  function moreGamesTag(x: number, y: number): void {
    const k = clamp01(hov('more'));
    const sway = Math.sin(t * 1.3) * 0.03 + k * 0.06;
    ctx.save();
    ctx.translate(x + 10, y - 26);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6, 24);
    ctx.stroke();
    ctx.rotate(sway);
    ctx.translate(-10, 26);
    const tg = new Path2D();
    tg.moveTo(0, 0);
    tg.lineTo(104, 0);
    tg.lineTo(118, 15);
    tg.lineTo(104, 30);
    tg.lineTo(0, 30);
    tg.closePath();
    painted(ctx, tg, k > 0.5 ? '#fff6dc' : '#e8dcc0', '#b8a888', 0, 0, 0, 30);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke(tg);
    stamp(ctx, 'MORE GAMES', 52, 15.5, { size: 11, align: 'center', color: '#3a2a1a', track: 1 });
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(110, 15, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function shutterWipe(): void {
    if (wipeT >= 0.36) return;
    const k = easeOutCubic(wipeT / 0.36);
    const hgt = (1 - k) * H;
    if (hgt < 1) return;
    ctx.save();
    const p = new Path2D();
    p.rect(0, 0, W, hgt);
    painted(ctx, p, '#5a6670', '#2e363c', 0, 0, 0, H);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let y = hgt - 6; y > 0; y -= 12) ctx.fillRect(0, y, W, 2);
    ctx.fillStyle = PAL.enamelRed;
    ctx.fillRect(0, hgt - 10, W, 10);
    ctx.fillStyle = INK;
    ctx.fillRect(0, hgt - 2, W, 2);
    ctx.restore();
  }

  // ------------------------------------------------------------ world

  function lerpPos(o: { x: number; y: number }, alpha: number): { x: number; y: number } {
    const p = prev.get(o);
    if (!p) return o;
    return { x: p.x + (o.x - p.x) * alpha, y: p.y + (o.y - p.y) * alpha };
  }

  function drawWorld(alpha: number): void {
    const w = world;
    ctx.drawImage(layers!.base, 0, 0, VIEW_W, VIEW_H);
    for (const p of w.platforms) drawTrack(ctx, w, p);
    for (const who of HEROES) {
      const e = w.exits[who];
      drawExit(ctx, who, e.x, e.y, fx[who].happy, t);
    }
    drawHazards(ctx, w, t);
    for (const pl of w.plates) drawPlate(ctx, pl.x, pl.y, pl.ch, pl.down);
    for (const lv of w.levers) drawLever(ctx, lv.x, lv.y, lv.ch, lv.on, lv.flip);
    for (const g of w.gems) if (!g.taken) drawGem(ctx, g.who, g.x, g.y, t);
    for (const d of w.doors) drawDoor(ctx, d, d.ch.every((c) => w.isActive(c)));
    for (const p of w.platforms) {
      const q = lerpPos(p, alpha);
      drawPlatform(ctx, w, p, q.x, q.y);
    }
    for (const c of w.crates) {
      const q = lerpPos(c, alpha);
      drawCrate(ctx, c, q.x, q.y);
    }
    for (const who of HEROES) {
      const p = w.players[who];
      if (!p.alive) continue;
      const q = lerpPos(p, alpha);
      drawHero(ctx, who, q.x + p.w / 2, q.y + p.h, fx[who], t);
    }
    drawParticles(particles);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = reduce ? 1 : 0.92 + Math.sin(t * 7) * 0.04 + (Math.random() < 0.02 ? -0.15 : 0);
    ctx.drawImage(layers!.light, 0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }

  // ------------------------------------------------------------ HUD

  function drawHud(): void {
    ctx.drawImage(hudPlate, 0, 0, W, HUD);
    const def = LEVELS[levelIndex];
    // level plate on enamel
    const name = def.name.toUpperCase();
    const nw = Math.max(150, textWidth(ctx, name, 13, 2) + 62);
    const lp = new Path2D();
    lp.roundRect(12, 6, nw, 28, 3);
    painted(ctx, lp, '#f6eed8', '#d8c8a4', 12, 6, 12, 34);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke(lp);
    ctx.fillStyle = PAL.enamelRed;
    ctx.beginPath();
    ctx.roundRect(16, 9, 34, 22, 2);
    ctx.fill();
    stamp(ctx, String(levelIndex + 1), 33, 20.5, { size: 15, align: 'center', color: '#f6eed8' });
    stamp(ctx, name, 58, 20.5, { size: 13, color: '#2a2a2a', track: 2 });
    rivet(ctx, 12 + nw - 7, 20, 2, true, 5);
    // LCD timer in its bezel, with the par marker
    const time = world.time;
    const under = time <= def.par;
    const txt = fmt(time);
    const bx = 384;
    const bz = new Path2D();
    bz.roundRect(bx, 5, 196, 30, 4);
    painted(ctx, bz, '#2a3036', '#0e1114', bx, 5, bx, 35);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke(bz);
    ctx.fillStyle = 'rgba(255,180,58,0.05)';
    ctx.fillRect(bx + 4, 9, 188, 22);
    const tw = lcdWidth(txt, 18);
    lcd(ctx, txt, bx + 96 - tw, 11, 18, under ? PAL.amber : '#ff5a3a');
    stamp(ctx, 'PAR ' + fmt(def.par), bx + 108, 20.5, { size: 10, color: under ? PAL.amber : '#ff7a5a', track: 1, emboss: false });
    // gem gauges
    const tot = { volt: 0, moss: 0 };
    const got = { volt: 0, moss: 0 };
    for (const gm of world.gems) {
      tot[gm.who]++;
      if (gm.taken) got[gm.who]++;
    }
    let gx = 618;
    for (const who of HEROES) {
      gauge(ctx, gx, 20, 14, got[who], tot[who], who === 'volt' ? '#1a8ad0' : '#3f8a2a', (x, y) => gemIcon(ctx, who, x, y - 1, 6));
      stamp(ctx, got[who] + '/' + tot[who], gx + 20, 20.5, { size: 12, color: PAL.cream });
      gx += 74;
    }
    // chalk tally of resets
    ctx.save();
    ctx.strokeStyle = 'rgba(235,235,225,0.7)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    const tx0 = 772;
    const n = Math.min(deaths, 15);
    for (let i = 0; i < n; i++) {
      const grp = Math.floor(i / 5);
      const j = i % 5;
      const x = tx0 + grp * 24 + j * 4;
      ctx.beginPath();
      if (j === 4) {
        ctx.moveTo(x - 18, 27);
        ctx.lineTo(x + 1, 13);
      } else {
        ctx.moveTo(x, 12);
        ctx.lineTo(x + 0.6, 28);
      }
      ctx.stroke();
    }
    ctx.restore();
    toggleSwitch(ctx, 862, 4, 34, 26, scene !== 'paused', '', clamp01(hov('hudpause')) * 2);
    stamp(ctx, 'RUN', 879, 34, { size: 6.5, align: 'center', color: PAL.cream });
    toggleSwitch(ctx, 906, 4, 34, 26, !sfx.isMuted, '', clamp01(hov('hudsound')) * 2);
    stamp(ctx, 'SND', 923, 34, { size: 6.5, align: 'center', color: PAL.cream });
  }

  // ------------------------------------------------------------ title

  function drawTitle(): void {
    ctx.drawImage(title.back, 0, 0, W, H);
    // the sign sways a little on its chains
    const sp = title.signPivot;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(-0.028 + (reduce ? 0 : Math.sin(t * 0.9) * 0.006));
    ctx.drawImage(title.sign, -sp.ox, -sp.oy, sp.w, sp.h);
    ctx.restore();
    ctx.drawImage(title.front, 0, 0, W, H);
    // the lamp hums and flickers now and then
    const flick = reduce ? 1 : 0.85 + Math.sin(t * 13) * 0.05 + (Math.sin(t * 2.3) > 0.97 ? -0.4 : 0);
    glow(ctx, 790, 180, 70, PAL.sodium, 0.45 * flick);
    // heroes: Volt on the junction box, Moss in the pot
    const vf = titleFx.volt;
    const mf = titleFx.moss;
    const va = heroArt('volt', 1.55, vf.blink);
    const ma = heroArt('moss', 1.55, mf.blink);
    const vsq = vf.hop > 0 ? 1.04 : 1 + Math.sin(t * 2.2) * 0.008;
    blitArt(va, 334, WALL_Y - 58 - vf.hop, 1 / vsq, vsq, -0.04);
    const msq = mf.hop > 0 ? 1.05 : 1 + Math.sin(t * 1.7 + 1) * 0.012;
    blitArt(ma, 590, WALL_Y - 60 - mf.hop, 1 / msq, msq, Math.sin(t * 1.1) * 0.01);
    // Volt's bent terminal sparks
    if (!reduce && Math.floor(t * 12) % 9 < 2) {
      const r = rng(Math.floor(t * 12));
      const sx = 334 + 18 * 1.55;
      const sy = WALL_Y - 58 - vf.hop - (104 + 18) * 1.55;
      glow(ctx, sx, sy, 36, PAL.live, 0.6);
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k ? PAL.live : PAL.spark;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        let px = sx;
        let py = sy;
        ctx.moveTo(px, py);
        for (let i = 0; i < 4; i++) {
          px += (r() - 0.3) * 14;
          py -= 2 + r() * 8;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    ctx.drawImage(title.over, 0, 0, W, H);
    // the live cable end crackles
    const cr = rng(Math.floor(t * 15));
    glow(ctx, 258, WALL_Y - 16, 34 + cr() * 8, PAL.live, 0.55);
    if (!reduce) {
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k % 2 ? PAL.live : PAL.spark;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let px = 260;
        let py = WALL_Y - 16;
        ctx.moveTo(px, py);
        for (let i = 0; i < 4; i++) {
          px += (cr() - 0.2) * 11;
          py += (cr() - 0.6) * 11;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    // menu plates under the lamp
    TITLE_ITEMS.forEach((it, i) => plateButton(it.id, PLATE_X, PLATE_Y(i), PLATE_W, 48, it.label, { primary: i === 0, size: i === 0 ? 20 : 12 }));
    soundSwitch('sound', 878, 540, 56, 48);
    moreGamesTag(22, 546);
    const stars = totalStars();
    if (stars > 0) {
      const bx = 816;
      const by = 466;
      const bz = new Path2D();
      bz.roundRect(bx, by, 108, 30, 4);
      painted(ctx, bz, '#2a3036', '#0e1114', bx, by, bx, by + 30);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke(bz);
      lamp(ctx, bx + 14, by + 15, 5, PAL.amber, true);
      lcd(ctx, String(stars).padStart(2, ' ') + '-' + LEVELS.length * 3, bx + 26, by + 7, 15);
    }
    stamp(ctx, 'FUSEBOX & FERN  2010', 950, 604, { size: 8, align: 'right', color: 'rgba(239,230,207,0.45)', track: 2, emboss: false });
  }

  // ------------------------------------------------------------ how to play: the safety briefing

  function drawHowTo(): void {
    ctx.drawImage(ironWall, 0, 0, W, H);
    const k = reduce ? 1 : easeOutBack(clamp01(sceneTime / 0.35), 1.2);
    ctx.save();
    ctx.translate(0, (1 - k) * -40);
    // a clipboard briefing sheet on the left, the hazards board on the right
    const px = 40;
    const py = 34;
    ctx.save();
    ctx.translate(px + 210, py + 270);
    ctx.rotate(-0.012);
    ctx.translate(-(px + 210), -(py + 270));
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(px + 8, py + 10, 420, 540);
    const board = new Path2D();
    board.roundRect(px, py, 420, 540, 10);
    painted(ctx, board, '#8a6038', '#4a3018', px, py, px + 420, py + 540);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke(board);
    const paper = new Path2D();
    paper.rect(px + 18, py + 30, 384, 494);
    painted(ctx, paper, '#f4ecdc', '#d8ccb0', px, py, px + 120, py + 540);
    ctx.strokeStyle = 'rgba(40,30,20,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke(paper);
    const clip = new Path2D();
    clip.roundRect(px + 150, py - 6, 120, 34, 6);
    painted(ctx, clip, '#d8dde0', '#6a747c', px + 150, py - 6, px + 150, py + 28);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke(clip);
    rivet(ctx, px + 210, py + 8, 4, true, 2);
    ctx.fillStyle = PAL.enamelRed;
    ctx.fillRect(px + 18, py + 30, 384, 26);
    typed(ctx, 'SAFETY BRIEFING  /  NIGHT SHIFT', px + 30, py + 43.5, 14, '#fff');
    const hero = (who: Who, x: number, y: number) => {
      const a = heroArt(who, 0.62, titleFx[who].blink);
      blitArt(a, x, y);
    };
    hero('volt', px + 74, py + 190);
    hero('moss', px + 74, py + 372);
    typed(ctx, 'VOLT', px + 150, py + 88, 15, '#1f2a30');
    typed(ctx, 'MOSS', px + 150, py + 270, 15, '#2d4a2a');
    const row = (x: number, y: number, caps: [string, number][], label: string) => {
      for (const [c, dx] of caps) keyCap(ctx, x + dx, y, c, 26, 24);
      typed(ctx, label, x + 74, y - 1, 13);
    };
    row(px + 150, py + 118, [['W', 12]], 'JUMP');
    row(px + 150, py + 150, [['A', 12], ['D', 42]], 'RUN');
    row(px + 150, py + 182, [['S', 12]], 'THROW SWITCH');
    row(px + 150, py + 300, [['^', 12]], 'JUMP');
    row(px + 150, py + 332, [['<', 12], ['>', 42]], 'RUN');
    row(px + 150, py + 364, [['v', 12]], 'THROW SWITCH');
    typed(ctx, 'Hold jump to leap higher.', px + 36, py + 420, 12, '#4a3a2a');
    typed(ctx, 'Both of you to your own doors,', px + 36, py + 444, 12, '#4a3a2a');
    typed(ctx, 'at the same time. No heroics.', px + 36, py + 462, 12, '#4a3a2a');
    const small: [string, string][] = [['R', 'RESTART'], ['ESC', 'PAUSE'], ['H', 'WALKTHRU'], ['M', 'SOUND']];
    let sx = px + 40;
    for (const [key, what] of small) {
      const kw = key.length > 1 ? 34 : 24;
      keyCap(ctx, sx + kw / 2, py + 500, key, kw, 22);
      typed(ctx, what, sx + kw + 5, py + 499, 10);
      sx += kw + 12 + what.length * 6.2;
    }
    ctx.restore();
    // the hazards board
    const hx = 484;
    const hy = 40;
    plate(ctx, hx, hy, 404, 460, { base: '#4e5860', seed: 33, rust: 5, line: 2.4, r: 6 });
    const hd = new Path2D();
    hd.roundRect(hx + 30, hy + 20, 344, 32, 3);
    painted(ctx, hd, '#f6eed8', '#d8c8a4', hx, hy + 20, hx, hy + 52);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke(hd);
    stamp(ctx, 'WHO SURVIVES WHAT', hx + 202, hy + 37, { size: 16, align: 'center', color: '#2a2a2a', track: 2 });
    const hz: [string, string, boolean, boolean][] = [['E', 'LIVE WIRE', true, false], ['T', 'THORNS', false, true], ['X', 'TAR', false, false]];
    hz.forEach(([tile, name, voltOk, mossOk], i) => {
      const y = hy + 110 + i * 104;
      const well = new Path2D();
      well.roundRect(hx + 26, y - 36, 352, 86, 4);
      ctx.fillStyle = 'rgba(10,14,18,0.6)';
      ctx.fill(well);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.stroke(well);
      ctx.fillStyle = '#3a2a22';
      ctx.fillRect(hx + 40, y + 6, 150, 30);
      drawHazardRun(ctx, tile, hx + 40, hx + 190, y + 6, t);
      stamp(ctx, name, hx + 115, y - 18, { size: 12, align: 'center', color: PAL.cream, track: 2 });
      const mark = (who: Who, x: number, ok: boolean) => {
        drawHero(ctx, who, x, y + 30, { ...POSE, facing: 1, shock: ok ? 0 : 1, happy: ok ? 1 : 0, blink: titleFx[who].blink ? 1 : 0 }, t, 1.15);
        lamp(ctx, x, y - 20, 6, ok ? '#7dff8a' : '#ff4a3a', true);
        stamp(ctx, ok ? 'SAFE' : 'NO', x + 30, y + 14, { size: 11, color: ok ? '#9aff9a' : '#ff8a7a', emboss: false });
      };
      mark('volt', hx + 240, voltOk);
      mark('moss', hx + 320, mossOk);
    });
    // goal strip
    const gy = hy + 410;
    stamp(ctx, 'SWITCHES, PLATES & LIFTS SHARE A COLOUR', hx + 202, gy, { size: 11, align: 'center', color: PAL.cream, track: 1 });
    const cols = ['#f0a830', '#e0483a', '#5a86e8', '#e8e0c8'];
    cols.forEach((c, i) => lamp(ctx, hx + 142 + i * 40, gy + 24, 6, c, true));
    ctx.restore();
    plateButton('gotit', 716, 528, 190, 52, 'GOT IT', { primary: true, key: 'ENTER', size: 18 });
    soundSwitch('sound', 900, 40, 48, 44);
  }

  // ------------------------------------------------------------ level select: the breaker panel

  function drawSelect(): void {
    ctx.drawImage(ironWall, 0, 0, W, H);
    // the panel
    const px = 92;
    const py = 84;
    const pw = 800;
    const ph = 416;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(px + 8, py + 10, pw, ph);
    plate(ctx, px, py, pw, ph, { base: '#5a6670', seed: 61, rust: 8, line: 2.6, r: 5 });
    const inner = new Path2D();
    inner.rect(px + 152, py + 26, pw - 172, ph - 46);
    ctx.fillStyle = 'rgba(14,18,22,0.55)';
    ctx.fill(inner);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke(inner);
    // header plate
    const hx = 230;
    const hw = 500;
    const hp = new Path2D();
    hp.roundRect(hx, 22, hw, 48, 4);
    painted(ctx, hp, '#f6eed8', '#d8c8a4', hx, 22, hx, 70);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke(hp);
    ctx.save();
    ctx.clip(hp);
    ctx.strokeStyle = walkPick ? '#2a6a8a' : PAL.enamelRed;
    ctx.lineWidth = 6;
    ctx.strokeRect(hx + 5, 27, hw - 10, 38);
    ctx.restore();
    stamp(ctx, walkPick ? 'WALKTHROUGH: PICK A CIRCUIT' : 'BREAKER PANEL  SUBSTATION 7', hx + hw / 2, 47, { size: 18, align: 'center', color: '#2a2a2a', track: 2 });
    rivet(ctx, hx + 12, 46, 3, true, 1);
    rivet(ctx, hx + hw - 12, 46, 3, true, 2);
    // chapter label plates on the left
    for (let r = 0; r < 4; r++) {
      const ly = tileBox(r * 5).y + 28;
      const lp = new Path2D();
      lp.roundRect(px + 16, ly, 128, 30, 3);
      painted(ctx, lp, '#f0e6cc', '#cfc2a0', px + 16, ly, px + 16, ly + 30);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke(lp);
      stamp(ctx, CHAPTER_NAMES[r], px + 80, ly + 15.5, { size: CHAPTER_NAMES[r].length > 10 ? 9.5 : 11.5, align: 'center', color: '#2a2a2a', track: 1 });
      lamp(ctx, px + 150 - 2, ly + 15, 3.5, '#7dff8a', save.unlocked > r * 5);
    }
    // bus bar behind each row
    for (let r = 0; r < 4; r++) {
      const y = tileBox(r * 5).y + 44;
      const bar = new Path2D();
      bar.rect(px + 160, y - 4, pw - 186, 8);
      painted(ctx, bar, '#e0a060', '#7a4a22', 0, y - 4, 0, y + 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke(bar);
    }
    LEVELS.forEach((_def, i) => breakerCell(i));
    // the chosen circuit's name on an enamel strip, with the best time on an LCD
    const def = LEVELS[cursor];
    const locked = cursor >= save.unlocked;
    const sy = 514;
    const sp = new Path2D();
    sp.roundRect(230, sy, 500, 40, 4);
    painted(ctx, sp, '#2a3036', '#0e1114', 230, sy, 230, sy + 40);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke(sp);
    if (locked) {
      stamp(ctx, 'LOCKED: CLEAR CIRCUIT ' + cursor + ' FIRST', 480, sy + 21, { size: 14, align: 'center', color: '#ff7a5a', track: 2, emboss: false });
    } else {
      stamp(ctx, (cursor + 1) + '  ' + def.name.toUpperCase(), 246, sy + 21, { size: 15, color: PAL.amber, track: 2, emboss: false });
      const best = save.times[cursor];
      if (best) {
        const txt = fmt(best);
        lcd(ctx, txt, 716 - lcdWidth(txt, 16), sy + 12, 16);
        stamp(ctx, 'BEST', 716 - lcdWidth(txt, 16) - 12, sy + 21, { size: 9, align: 'right', color: PAL.amber, emboss: false });
      }
    }
    plateButton('back', 24, 22, 110, 44, 'BACK', { lampSide: 'none', size: 15 });
    soundSwitch('sound', 878, 24, 56, 48);
    moreGamesTag(22, 568);
    const bx = 760;
    const by = 520;
    lamp(ctx, bx + 8, by + 14, 5, PAL.amber, true);
    lcd(ctx, String(totalStars()).padStart(2, ' ') + '-' + LEVELS.length * 3, bx + 20, by + 6, 15);
  }

  function breakerCell(i: number): void {
    const b = tileBox(i);
    const locked = i >= save.unlocked;
    const cleared = (save.stars[i] ?? 0) > 0;
    const k = clamp01(hov('tile' + i));
    const sel = i === cursor;
    const push = k * 2;
    const x = b.x;
    const y = b.y + push;
    // bakelite breaker body
    const body = new Path2D();
    body.roundRect(x + 22, y, 64, b.h - 4, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x + 26, y + 4, 64, b.h - 4);
    painted(ctx, body, locked ? '#3a3430' : '#4a3a30', '#16100c', x + 22, y, x + 86, y + b.h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke(body);
    ctx.fillStyle = 'rgba(255,240,220,0.12)';
    ctx.fillRect(x + 24, y + 2, 2, b.h - 8);
    if (sel) {
      ctx.save();
      ctx.strokeStyle = rgba(PAL.amber, 0.55 + 0.35 * Math.sin(t * 6));
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x + 17, y - 5, 74, b.h + 6, 6);
      ctx.stroke();
      ctx.restore();
    }
    // number plate
    const np = new Path2D();
    np.roundRect(x + 30, y + 6, 48, 18, 2);
    painted(ctx, np, '#f0e6cc', '#cfc2a0', x, y + 6, x, y + 24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke(np);
    stamp(ctx, String(i + 1).padStart(2, '0'), x + 54, y + 15.5, { size: 12, align: 'center', color: '#2a2a2a', track: 1 });
    // the switch slot and toggle
    const slot = new Path2D();
    slot.roundRect(x + 46, y + 30, 16, 30, 3);
    ctx.fillStyle = '#0a0806';
    ctx.fill(slot);
    if (locked) {
      padlock(ctx, x + 54, y + 44, 1.05);
    } else {
      const up = cleared;
      const ty = up ? y + 30 : y + 44;
      const tg = new Path2D();
      tg.roundRect(x + 47.5, ty, 13, 16, 2);
      painted(ctx, tg, up ? '#f4f0e0' : '#c8c0a8', up ? '#a8a090' : '#6a6458', x + 47, ty, x + 47, ty + 16);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke(tg);
      stamp(ctx, up ? 'ON' : 'OFF', x + 34, y + 45, { size: 7, align: 'center', color: up ? '#9aff9a' : '#a89a88', emboss: false });
    }
    // three tiny star lamps along the bottom
    const st = save.stars[i] ?? 0;
    for (let s = 0; s < 3; s++) lamp(ctx, x + 42 + s * 12, y + b.h - 13, 3.4, PAL.amber, s < st, '#3a3020');
    lamp(ctx, x + 78, y + 36, 3.4, '#7dff8a', cleared, '#2a3a2a');
  }

  // ------------------------------------------------------------ results: the iron slab

  function drawCleared(): void {
    ctx.fillStyle = 'rgba(8,10,14,' + Math.min(0.55, sceneTime * 2) + ')';
    ctx.fillRect(0, 0, W, H);
    const { x: px, y: py0 } = slabPos();
    const k = reduce ? 1 : easeOutBack(clamp01(sceneTime / 0.4), 1.4);
    const dy = (1 - k) * -560;
    ctx.save();
    ctx.translate(0, dy);
    // two chains from the top it hangs on
    for (const cx of [px + 90, px + SLAB.w - 90]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      for (let yy = -dy - 20; yy < py0; yy += 9) {
        ctx.beginPath();
        ctx.ellipse(cx, yy, 2.6, 4.6, 0, 0, Math.PI * 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.strokeStyle = '#9aa4aa';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
    slab(px, py0, SLAB.w, SLAB.h, 7 + levelIndex);
    const last = levelIndex + 1 >= LEVELS.length;
    stamp(ctx, 'CIRCUIT ' + (levelIndex + 1) + ' CLOSED', W / 2, py0 + 46, { size: 26, align: 'center', color: PAL.cream, track: 3 });
    stamp(ctx, LEVELS[levelIndex].name.toUpperCase(), W / 2, py0 + 78, { size: 13, align: 'center', color: PAL.amber, track: 3, emboss: false });
    // three brass rivets punched in
    for (let i = 0; i < 3; i++) {
      const on = i < result.revealed;
      const since = sceneTime - 0.45 - i * 0.35;
      const cx = W / 2 + (i - 1) * 84;
      const cy = py0 + 128;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0.2, Math.PI - 0.2);
      ctx.stroke();
      if (on) {
        const s = reduce ? 1 : 1 + (1 - easeOutBack(clamp01(since / 0.22), 3)) * 0.8;
        const r = 21 * s;
        const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, 1, cx, cy, r);
        g.addColorStop(0, '#fff4c0');
        g.addColorStop(0.45, '#d8a840');
        g.addColorStop(1, '#6a4a14');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(80,50,10,0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const def = LEVELS[levelIndex];
    const rowY = (n: number) => py0 + 186 + n * 52;
    const row = (n: number, label: string, ok: boolean) => {
      const y = rowY(n);
      const rp = new Path2D();
      rp.roundRect(px + 48, y, SLAB.w - 96, 40, 3);
      painted(ctx, rp, '#2a3036', '#0e1114', px, y, px, y + 40);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke(rp);
      lamp(ctx, px + 68, y + 20, 5.5, '#7dff8a', ok, '#3a2a2a');
      stamp(ctx, label, px + 84, y + 21, { size: 14, color: PAL.cream, track: 2 });
    };
    row(0, 'TIME  (PAR ' + fmt(def.par) + ')', result.time <= def.par);
    const tt = fmt(result.time);
    lcd(ctx, tt, px + SLAB.w - 66 - lcdWidth(tt, 20), rowY(0) + 10, 20);
    row(1, 'GEMS', result.gems >= result.total);
    let gx = px + SLAB.w - 70 - result.total * 18;
    for (let i = 0; i < result.total; i++) {
      ctx.globalAlpha = i < result.gems ? 1 : 0.25;
      gemIcon(ctx, i % 2 ? 'moss' : 'volt', gx + 9, rowY(1) + 20, 18);
      ctx.globalAlpha = 1;
      gx += 18;
    }
    if (result.best && sceneTime > 1.4) {
      const s = reduce ? 1 : easeOutBack(clamp01((sceneTime - 1.4) / 0.25), 3);
      ctx.save();
      ctx.translate(px + SLAB.w - 86, py0 + 120);
      ctx.rotate(0.22);
      ctx.scale(s, s);
      ctx.strokeStyle = 'rgba(200,50,40,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(-56, -17, 112, 34);
      stamp(ctx, 'NEW BEST', 0, 1, { size: 17, align: 'center', color: 'rgba(220,60,48,0.9)', track: 2, emboss: false });
      ctx.restore();
    }
    for (const b of buttons()) {
      const label = b.id === 'next' ? (last ? 'FINALE' : 'NEXT CIRCUIT') : b.id === 'replay' ? 'REPLAY' : 'MAP';
      const key = b.id === 'next' ? 'ENTER' : b.id === 'replay' ? 'R' : 'ESC';
      plateButton(b.id, b.x, b.y, b.w, b.h, label, { primary: b.id === 'next', key, lampSide: 'none', size: b.id === 'next' ? 15 : 14 });
    }
    ctx.restore();
    // the heroes cheer either side of the slab
    for (const who of HEROES) {
      const hop = reduce ? 0 : Math.abs(Math.sin(t * 5 + (who === 'moss' ? 1.4 : 0))) * 18;
      const a = heroArt(who, 0.8, false, true);
      const x = who === 'volt' ? px - 72 : px + SLAB.w + 72;
      blitArt(a, x, py0 + SLAB.h - 4 - hop, 1, hop > 2 ? 1.03 : 0.98, who === 'volt' ? -0.05 : 0.05);
    }
    drawParticles(overlay);
  }

  // ------------------------------------------------------------ pause

  function drawPaused(): void {
    ctx.fillStyle = 'rgba(8,10,14,0.5)';
    ctx.fillRect(0, 0, W, H);
    const x = (W - PAUSE.w) / 2;
    const y = (H - PAUSE.h) / 2;
    slab(x, y, PAUSE.w, PAUSE.h, 9, PAL.amber);
    stamp(ctx, 'SHIFT PAUSED', W / 2, y + 56, { size: 24, align: 'center', color: PAL.cream, track: 3 });
    const info: Record<string, [string, string]> = {
      resume: ['RESUME', 'ESC'],
      restart: ['RESTART', 'R'],
      watch: ['WALKTHROUGH', 'H'],
      quit: ['LEVEL MAP', 'Q'],
    };
    for (const b of buttons()) {
      const it = info[b.id];
      if (!it) continue;
      plateButton(b.id, b.x, b.y, b.w, b.h, it[0], { primary: b.id === 'resume', size: 15, lampSide: 'none' });
      keyCap(ctx, b.x - 26, b.y + b.h / 2, it[1], it[1].length > 1 ? 36 : 26, 24);
    }
  }

  // ------------------------------------------------------------ finale

  function drawComplete(): void {
    ctx.drawImage(title.back, 0, 0, W, H);
    // every lamp in the yard comes on
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, a] of [[160, 0.18], [480, 0.24], [800, 0.18]] as const) {
      const cone = new Path2D();
      cone.moveTo(x - 12, 40);
      cone.lineTo(x + 12, 40);
      cone.lineTo(x + 160, H);
      cone.lineTo(x - 160, H);
      cone.closePath();
      const cg = ctx.createLinearGradient(0, 40, 0, H);
      cg.addColorStop(0, rgba(PAL.sodium, a + Math.sin(t * 3 + x) * 0.02));
      cg.addColorStop(1, rgba(PAL.sodium, 0.02));
      ctx.fillStyle = cg;
      ctx.fill(cone);
    }
    ctx.restore();
    ctx.drawImage(title.front, 0, 0, W, H);
    // a fresh enamel sign
    const sx = 230;
    const sy = 60;
    const sw = 500;
    const sh = 150;
    ctx.save();
    ctx.translate(W / 2, sy);
    ctx.rotate(0.02 + (reduce ? 0 : Math.sin(t) * 0.005));
    ctx.translate(-W / 2, -sy);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(sx + 8, sy + 10, sw, sh);
    const sp = new Path2D();
    sp.roundRect(sx, sy, sw, sh, 12);
    painted(ctx, sp, '#f6eed8', '#d8c8a4', sx, sy, sx + sw * 0.3, sy + sh);
    ctx.save();
    ctx.clip(sp);
    ctx.strokeStyle = '#2a6a3a';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.roundRect(sx + 12, sy + 12, sw - 24, sh - 24, 8);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke(sp);
    for (const [x, y] of [[sx + 20, sy + 20], [sx + sw - 20, sy + 20], [sx + 20, sy + sh - 20], [sx + sw - 20, sy + sh - 20]]) rivet(ctx, x, y, 4.5, true, x);
    if (!finaleSign) {
      const [c, g] = [document.createElement('canvas'), null as CanvasRenderingContext2D | null];
      c.width = 460 * dpr;
      c.height = 110 * dpr;
      const gg = g ?? c.getContext('2d')!;
      gg.scale(dpr, dpr);
      const o1 = { size: 48, weight: 19, track: 12, seed: 12, color: '#1f2a30', chips: 18 };
      const o2 = { size: 40, weight: 19, track: 12, seed: 14, color: '#2d4a2a', chips: 14 };
      stencil(gg, 'THE GRID', 230 - stencilWidth('THE GRID', o1) / 2, 54, o1);
      stencil(gg, 'IS LIVE!', 250 - stencilWidth('IS LIVE!', o2) / 2, 102, o2);
      finaleSign = c;
    }
    ctx.drawImage(finaleSign, sx + 30, sy + 22, 460, 110);
    ctx.restore();
    for (const who of HEROES) {
      const hop = reduce ? 0 : Math.abs(Math.sin(t * 4 + (who === 'moss' ? 1.5 : 0))) * 20;
      const a = heroArt(who, 1.3, false, true);
      blitArt(a, who === 'volt' ? 334 : 590, WALL_Y - (who === 'volt' ? 58 : 60) - hop, 1, hop > 2 ? 1.03 : 0.98);
    }
    ctx.drawImage(title.over, 0, 0, W, H);
    const bx = 400;
    const by = 230;
    const bz = new Path2D();
    bz.roundRect(bx, by, 160, 40, 4);
    painted(ctx, bz, '#2a3036', '#0e1114', bx, by, bx, by + 40);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke(bz);
    lamp(ctx, bx + 18, by + 20, 6, PAL.amber, true);
    lcd(ctx, String(totalStars()).padStart(2, ' ') + '-' + LEVELS.length * 3, bx + 36, by + 9, 22);
    const b = buttons()[0];
    plateButton('finmap', b.x, b.y, b.w, b.h, 'LEVEL MAP', { primary: true, size: 16 });
    drawParticles(overlay);
  }
  let finaleSign: HTMLCanvasElement | null = null;

  // ------------------------------------------------------------ in-level overlays

  function drawHint(): void {
    const def = LEVELS[levelIndex];
    if (!def.hint) return;
    const inK = reduce ? 1 : easeOutBack(clamp01(hintTime / 0.4), 1.4);
    const outK = hintTime > 7 ? clamp01((hintTime - 7) / 0.35) : 0;
    if (outK >= 1) return;
    const lines = wrapLines(ctx, def.hint, 560, 13);
    const ph = lines.length * 18 + 30;
    const pw = 600;
    const x = W / 2 - pw / 2;
    const y = HUD + 14 + (1 - inK) * -(ph + 60) - outK * (ph + 60);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HUD, W, H - HUD);
    ctx.clip();
    ctx.translate(x + pw / 2, y);
    ctx.rotate(-0.01);
    ctx.translate(-pw / 2, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(4, 5, pw, ph);
    const paper = new Path2D();
    paper.moveTo(0, 0);
    paper.lineTo(pw, 0);
    paper.lineTo(pw, ph - 10);
    paper.lineTo(pw - 12, ph);
    paper.lineTo(0, ph);
    paper.closePath();
    painted(ctx, paper, '#f4ecdc', '#d8ccb0', 0, 0, 0, ph);
    ctx.strokeStyle = 'rgba(40,30,20,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke(paper);
    ctx.fillStyle = PAL.enamelRed;
    ctx.fillRect(0, 0, pw, 6);
    typed(ctx, 'WORK ORDER ' + String(levelIndex + 1).padStart(2, '0'), 14, 16, 10, PAL.enamelRed);
    lines.forEach((l, i) => typed(ctx, l, 14, 34 + i * 18, 13));
    rivet(ctx, pw / 2, 9, 3, true, 4);
    ctx.restore();
  }

  function drawDemoBanner(): void {
    const pw = 420;
    const x = W / 2 - pw / 2;
    const y = H - 52;
    plate(ctx, x, y, pw, 38, { base: '#4e5860', seed: 3, line: 2, m: 5 });
    const inner = new Path2D();
    inner.roundRect(x + 14, y + 7, pw - 28, 24, 2);
    ctx.fillStyle = '#e0a81e';
    ctx.fill(inner);
    ctx.save();
    ctx.clip(inner);
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    for (let i = -2; i < 50; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 12, y + 31);
      ctx.lineTo(x + i * 12 + 6, y + 31);
      ctx.lineTo(x + i * 12 + 12, y + 7);
      ctx.lineTo(x + i * 12 + 6, y + 7);
      ctx.fill();
    }
    ctx.fillStyle = '#e0a81e';
    ctx.fillRect(x + 40, y + 7, pw - 80, 24);
    ctx.restore();
    stamp(ctx, 'WALKTHROUGH   PRESS', x + 56, y + 20, { size: 12, color: '#2a2a2a', track: 1.5, emboss: false });
    keyCap(ctx, x + 258, y + 19, 'H', 22, 20);
    stamp(ctx, 'TO PLAY', x + 276, y + 20, { size: 12, color: '#2a2a2a', track: 1.5, emboss: false });
  }

  function drawDeathPlate(): void {
    const who = world.deadWho === 'volt' ? 'VOLT' : 'MOSS';
    const s = reduce ? 1 : easeOutBack(clamp01((deathTimer - 0.25) / 0.25), 2.2);
    const text = who + ' GOT ' + causeWord() + '!';
    const tw = textWidth(ctx, text, 28, 3);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(s, s);
    ctx.rotate(-0.05);
    const pw = tw + 70;
    plate(ctx, -pw / 2, -32, pw, 64, { base: '#8a2a22', seed: 13, rust: 3, line: 2.4 });
    const inner = new Path2D();
    inner.roundRect(-pw / 2 + 14, -22, pw - 28, 44, 3);
    painted(ctx, inner, '#d8483a', '#9a2a20', 0, -22, 0, 22);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke(inner);
    stamp(ctx, text, 0, 1, { size: 28, align: 'center', color: '#f6eed8', track: 3 });
    ctx.restore();
  }

  function render(alpha: number): void {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    if (scene === 'title') drawTitle();
    else if (scene === 'howto') drawHowTo();
    else if (scene === 'select') drawSelect();
    else if (scene === 'complete') drawComplete();
    else {
      drawHud();
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, HUD, VIEW_W, VIEW_H);
      ctx.clip();
      const sx = shake ? (Math.random() - 0.5) * shake : 0;
      const sy = shake ? (Math.random() - 0.5) * shake : 0;
      ctx.translate(sx, HUD + sy);
      drawWorld(scene === 'playing' ? alpha : 1);
      ctx.restore();
      if (flash > 0) {
        ctx.globalAlpha = flash;
        ctx.fillStyle = flashColor;
        ctx.fillRect(0, HUD, W, VIEW_H);
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(frameLayer, 0, 0, W, H);
      if (scene === 'playing' && world.status === 'dead' && deathTimer > 0.25) drawDeathPlate();
      if (scene === 'playing' || scene === 'paused') drawHint();
      if (scene === 'playing' && demo) drawDemoBanner();
      if (scene === 'paused') drawPaused();
      if (scene === 'cleared') drawCleared();
    }
    shutterWipe();
  }

  function causeWord(): string {
    return lastCause === 'electric' ? 'FRIED' : lastCause === 'thorns' ? 'SNAGGED' : lastCause === 'fall' ? 'LOST' : 'STUCK IN TAR';
  }

  const jumpTo = /[#&](level|demo)=(\d+)/.exec(location.hash);
  if (/[#&]finale\b/.test(location.hash)) go('complete');
  if (jumpTo) startLevel(Math.max(0, Math.min(LEVELS.length - 1, Number(jumpTo[2]) - 1)), true, jumpTo[1] === 'demo');
  wipeT = 9;

  const loop: Loop = createLoop({ update, render });
  loop.start();

  function heroState(who: Who) {
    const p = world.players[who];
    const ex = world.exits[who];
    return { x: (p.x + p.w / 2) / TILE, y: (p.y + p.h) / TILE, exitX: (ex.x + ex.w / 2) / TILE, alive: p.alive, grounded: p.grounded, atExit: p.atExit };
  }

  const clearHooks = exposeTestHooks(SLUG, () => ({
    state: scene === 'playing' && world.status !== 'playing' ? (world.status === 'dead' ? 'dead' : 'clearing') : scene,
    score: totalStars(),
    level: levelIndex + 1,
    levels: LEVELS.length,
    unlocked: save.unlocked,
    time: Math.round(world.time * 10) / 10,
    gems: world.gemsTaken,
    deaths,
    volt: heroState('volt'),
    moss: heroState('moss'),
    ticks: loop.ticks,
    demo: !!demo,
  }));

  cleanup = () => {
    loop.stop();
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
