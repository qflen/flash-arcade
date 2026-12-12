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
  COLORS, INK, POSE, VIEW_H, VIEW_W, buildStatic, drawCrate, drawDoor, drawExit, drawGem, drawHazardRun,
  drawHazards, drawHero, drawLever, drawPlate, drawPlatform, drawStar, drawTrack, paintBricks, paintGreenhouse, type HeroPose,
} from './render';
import {
  button, clamp01, coin, easeOutBack, easeOutElastic, ellipsePath, hudText, hudWidth, inked, keyCap, letters, lettersWidth, lightOf,
  panel, playButton, shadowOf, spring, sunburst, tickBadge, wobblyRect, wrapText, type Box, type Glyph,
} from './flash-art';

const SLUG = 'volt-and-moss';
const HUD = 40;
const W = VIEW_W;
const H = VIEW_H + HUD;
const FONT = '900 {S}px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
/** Level-select chapters: five levels per colour. */
const CHAPTER = ['#7bd23a', '#4fc3ff', '#ff9f1c', '#8a5cff'];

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
  kind: 'dot' | 'spark' | 'leaf' | 'ring' | 'star' | 'confetti';
  grav: number;
  spin: number;
}

interface HeroFx extends HeroPose {
  blinkT: number;
  dustT: number;
  sqV: number;
}

/** A clickable thing on a menu screen. Round ones use x, y as the centre and w as the diameter. */
interface Btn {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  round?: boolean;
  act: () => void;
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
};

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
  let world = new World(LEVELS[levelIndex]);
  let staticLayer: HTMLCanvasElement | null = null;
  let deaths = 0;
  let deathTimer = 0;
  let clearTimer = 0;
  let sceneTime = 0;
  let irisT = 9;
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
  const confetti: Particle[] = [];
  const prev = new Map<object, { x: number; y: number }>();
  const fx: Record<Who, HeroFx> = { volt: newFx(1), moss: newFx(-1) };
  const titleFx: Record<Who, HeroFx & { phase: number; hop: number }> = {
    volt: { ...newFx(1), phase: 0.4, hop: 0 },
    moss: { ...newFx(-1), phase: 2.0, hop: 0 },
  };
  const layers = buildMenuLayers();
  const hover = new Map<string, { v: number; x: number }>();
  const mouse = { x: -1, y: -1, active: 0 };
  let click: { x: number; y: number } | null = null;
  let hoverId = '';

  function newFx(facing: number): HeroFx {
    return { ...POSE, facing, blinkT: 2 + Math.random() * 2, dustT: 0, sqV: 0 };
  }

  /** Sky (with the sunburst drawn over it each frame), then scenery, both cached once. */
  function buildMenuLayers(): { sky: HTMLCanvasElement; scene: HTMLCanvasElement } {
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = W * dpr;
      c.height = H * dpr;
      const g = c.getContext('2d')!;
      g.scale(dpr, dpr);
      return [c, g] as const;
    };
    const [skyC, sg] = mk();
    paintGreenhouse(sg, W, H, H - 60, { sky: true, frame: false });
    const [sceneC, g] = mk();
    // greenhouse on the far hill, then the brick terrace the heroes stand on
    greenhouse(g, 92, H - 74, 1);
    greenhouse(g, W - 40, H - 70, 0.8);
    g.save();
    g.translate(0, H - 50);
    paintBricks(g, () => true, (_x, y) => y === 0, Math.ceil(W / TILE) + 1, 2);
    g.restore();
    return { sky: skyC, scene: sceneC };
  }

  function greenhouse(g: CanvasRenderingContext2D, x: number, base: number, s: number): void {
    const w = 150 * s, h = 70 * s;
    const p = new Path2D();
    p.moveTo(x - w / 2, base);
    p.lineTo(x - w / 2, base - h);
    p.lineTo(x, base - h - 46 * s);
    p.lineTo(x + w / 2, base - h);
    p.lineTo(x + w / 2, base);
    p.closePath();
    inked(g, p, '#d8f7f2', { b: { x: x - w / 2, y: base - h - 46 * s, w, h: h + 46 * s }, ink: '#5a9dbd', line: 3, shade: 0.12, gloss: false });
    g.strokeStyle = '#5a9dbd';
    g.lineWidth = 2.5;
    g.beginPath();
    for (let k = 1; k < 4; k++) {
      g.moveTo(x - w / 2 + (w * k) / 4, base);
      g.lineTo(x - w / 2 + (w * k) / 4, base - h - (k === 2 ? 46 * s : 23 * s));
    }
    g.moveTo(x - w / 2, base - h);
    g.lineTo(x + w / 2, base - h);
    g.stroke();
  }

  const totalStars = () => save.stars.reduce((a, b) => a + (b || 0), 0);

  function go(next: Scene): void {
    scene = next;
    sceneTime = 0;
    irisT = reduce ? 9 : 0;
  }

  function startLevel(i: number, fresh = true, watch = false): void {
    levelIndex = i;
    world = new World(LEVELS[i]);
    demo = watch ? frames(world, SOLUTIONS[i]) : null;
    demoDone = false;
    staticLayer = buildStatic(world, dpr);
    prev.clear();
    particles.length = 0;
    confetti.length = 0;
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

  const hit = (b: Btn, x: number, y: number) =>
    b.round ? Math.hypot(x - b.x, y - b.y) <= b.w / 2 : x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  const soundBtn = (): Btn => ({ id: 'sound', x: W - 42, y: 40, w: 52, h: 52, round: true, act: () => { sfx.toggleMuted(); blip(); } });

  function tileBox(i: number): Box {
    const cw = 116, ch = 86;
    const gx = (W - (cw * 5 + 24 * 4)) / 2;
    return { x: gx + (i % 5) * (cw + 24), y: 112 + Math.floor(i / 5) * (ch + 26), w: cw, h: ch };
  }

  const CARD = { w: 580, h: 400 };
  const cardPos = () => ({ x: (W - CARD.w) / 2, y: (H - CARD.h) / 2 + 6 });
  const PAUSE = { w: 380, h: 420 };

  function buttons(): Btn[] {
    switch (scene) {
      case 'title':
        return [
          { id: 'play', x: 868, y: 292, w: 128, h: 128, round: true, act: () => openSelect() },
          { id: 'how', x: 800, y: 404, w: 140, h: 84, act: () => openHowTo() },
          soundBtn(),
        ];
      case 'howto':
        return [{ id: 'gotit', x: 676, y: 512, w: 190, h: 58, act: () => { blip(); go('title'); } }, soundBtn()];
      case 'select': {
        const out: Btn[] = LEVELS.map((_d, i) => ({ id: 'tile' + i, ...tileBox(i), act: () => pickLevel(i) }));
        out.push({ id: 'back', x: 42, y: 40, w: 52, h: 52, round: true, act: () => { blip(); go('title'); } }, soundBtn());
        return out;
      }
      case 'cleared': {
        const { x, y } = cardPos();
        return [
          { id: 'next', x: x + 34, y: y + 318, w: 230, h: 60, act: () => nextLevel() },
          { id: 'replay', x: x + 284, y: y + 318, w: 132, h: 60, act: () => startLevel(levelIndex) },
          { id: 'map', x: x + 436, y: y + 318, w: 110, h: 60, act: () => toMap(Math.min(levelIndex + 1, LEVELS.length - 1)) },
        ];
      }
      case 'paused': {
        const x = (W - PAUSE.w) / 2 + 60, y = (H - PAUSE.h) / 2;
        const mk = (id: string, i: number, act: () => void): Btn => ({ id, x, y: y + 112 + i * 72, w: PAUSE.w - 100, h: 56, act });
        return [
          mk('resume', 0, () => { scene = 'playing'; }),
          mk('restart', 1, () => startLevel(levelIndex, false)),
          mk('watch', 2, () => startLevel(levelIndex, false, true)),
          mk('quit', 3, () => toMap(levelIndex)),
          { id: 'hudsound', x: W - 22, y: 20, w: 30, h: 30, round: true, act: () => sfx.toggleMuted() },
        ];
      }
      case 'playing':
        return [
          { id: 'hudsound', x: W - 22, y: 20, w: 30, h: 30, round: true, act: () => sfx.toggleMuted() },
          { id: 'hudpause', x: W - 58, y: 20, w: 30, h: 30, round: true, act: () => { if (world.status === 'playing') scene = 'paused'; } },
        ];
      case 'complete':
        return [{ id: 'finmap', x: W - 236, y: H - 150, w: 210, h: 60, act: () => toMap(0) }];
    }
  }

  function focusedId(): string {
    switch (scene) {
      case 'title': return titleSel ? 'how' : 'play';
      case 'select': return 'tile' + cursor;
      case 'howto': return 'gotit';
      case 'cleared': return 'next';
      case 'paused': return 'resume';
      case 'complete': return 'finmap';
      default: return '';
    }
  }

  function hov(id: string): number {
    return hover.get(id)?.x ?? 0;
  }

  function updatePointer(dt: number): void {
    const list = buttons();
    const over = mouse.active > 0 ? list.find((b) => hit(b, mouse.x, mouse.y)) : undefined;
    const id = over?.id ?? '';
    if (id && id !== hoverId) {
      sfx.tone({ freq: 880, duration: 0.03, type: 'triangle', volume: 0.05 });
      if (scene === 'title' && (id === 'play' || id === 'how')) titleSel = id === 'how' ? 1 : 0;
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
      if (b) {
        const s = hover.get(b.id);
        if (s) s.v -= 6;
        b.act();
      }
    }
  }

  // ------------------------------------------------------------ menu actions

  function blip(): void {
    sfx.tone({ freq: 520, slideTo: 980, duration: 0.07, type: 'square', volume: 0.07 });
  }

  function openSelect(): void {
    go('select');
    cursor = Math.min(save.unlocked, LEVELS.length) - 1;
    sfx.sequence([392, 523, 784], 0.07, { type: 'triangle', volume: 0.15 });
  }

  function openHowTo(): void {
    blip();
    go('howto');
  }

  function pickLevel(i: number): void {
    cursor = i;
    if (i < save.unlocked) {
      sfx.sequence([523, 784], 0.07, { type: 'square', volume: 0.1 });
      startLevel(i);
    } else sfx.tone({ freq: 140, duration: 0.15, type: 'sawtooth', volume: 0.1 });
  }

  function nextLevel(): void {
    if (levelIndex + 1 >= LEVELS.length) {
      go('complete');
      confetti.length = 0;
      sfx.sequence([523, 659, 784, 1046, 784, 1046, 1318], 0.12, { type: 'triangle', volume: 0.15 });
    } else startLevel(levelIndex + 1);
  }

  function toMap(at: number): void {
    go('select');
    particles.length = 0;
    confetti.length = 0;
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
        kind: o.kind ?? 'dot', grav: o.grav ?? 300, spin: (Math.random() - 0.5) * 10,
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
      if (p.kind === 'leaf' || p.kind === 'confetti') {
        p.vx *= 0.97;
        p.vy = Math.min(p.vy, p.kind === 'confetti' ? 140 : 60);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  /** Flat cartoon particles: solid fills with ink outlines, they shrink away instead of fading. */
  function drawParticles(list: Particle[]): void {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    for (const p of list) {
      const k = Math.min(1, (p.life / p.max) * 2.2);
      const s = p.size * k;
      if (s < 0.4) continue;
      ctx.fillStyle = p.color;
      switch (p.kind) {
        case 'dot':
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, s * 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case 'spark': {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
          ctx.lineWidth = Math.max(1, s * 0.5) + 2.5;
          ctx.stroke();
          ctx.lineWidth = Math.max(1, s * 0.5);
          ctx.strokeStyle = p.color;
          ctx.stroke();
          ctx.strokeStyle = INK;
          break;
        }
        case 'leaf':
        case 'confetti':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin * (p.max - p.life));
          ctx.beginPath();
          if (p.kind === 'leaf') ctx.ellipse(0, 0, s, s * 0.5, 0, 0, Math.PI * 2);
          else ctx.rect(-s, -s * 0.45 * Math.abs(Math.cos(p.life * 6)), s * 2, s * 0.9 * Math.abs(Math.cos(p.life * 6)) + 0.5);
          ctx.lineWidth = 1.5;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          break;
        case 'ring': {
          const g = 1 - p.life / p.max;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + g * 26, 0, Math.PI * 2);
          ctx.lineWidth = 6 * (1 - g) + 2;
          ctx.stroke();
          ctx.lineWidth = 3.5 * (1 - g) + 0.5;
          ctx.strokeStyle = p.color;
          ctx.stroke();
          ctx.strokeStyle = INK;
          break;
        }
        case 'star': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin * (p.max - p.life));
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            const r = i % 2 ? s * 0.45 : s;
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.lineWidth = 1.6;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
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
        f.squash = 0.28;
        f.sqV = 0;
        if (e.who === 'volt') {
          emit(e.x, e.y, 7, { kind: 'spark', colors: ['#fff27a', '#ffcf2e', '#4fe0ff'], speed: 160, dir: Math.PI / 2, spread: 2.4, max: 0.3, grav: 0 });
          sfx.tone({ freq: 330, slideTo: 700, duration: 0.11, type: 'square', volume: 0.08 });
        } else {
          emit(e.x, e.y, 4, { kind: 'leaf', colors: ['#3fd18a', '#a6e34a', '#7bd23a'], speed: 90, dir: Math.PI / 2, spread: 2.6, max: 0.7, grav: 120, size: 4 });
          sfx.tone({ freq: 260, slideTo: 560, duration: 0.13, type: 'triangle', volume: 0.14 });
        }
        break;
      }
      case 'land': {
        if (e.speed < 160) break;
        const k = Math.min(1, e.speed / 800);
        const f = fx[e.who];
        f.squash = -0.12 - 0.22 * k;
        f.sqV = 0;
        emit(e.x, e.y, 3 + Math.floor(k * 4), { color: '#fff3cf', speed: 90 * k + 30, dir: -Math.PI / 2, spread: Math.PI * 0.9, max: 0.35, grav: 200, size: 3 });
        if (e.speed > 700) shake = Math.max(shake, 3);
        sfx.noise({ duration: 0.06, filterFreq: 500 + k * 400, volume: 0.08 + k * 0.1 });
        break;
      }
      case 'gem': {
        const cols = e.who === 'volt' ? ['#ffcf2e', '#fff27a', '#ffffff'] : ['#3fd18a', '#a6e34a', '#ffffff'];
        emit(e.x, e.y, 7, { kind: 'star', colors: cols, speed: 170, max: 0.55, grav: 120, size: 7 });
        emit(e.x, e.y, 1, { kind: 'ring', color: cols[0], speed: 0, max: 0.4, grav: 0, size: 6 });
        const base = e.who === 'volt' ? 880 : 660;
        const step = Math.pow(2, (Math.min(e.count, 12) - 1) / 12);
        sfx.sequence([base * step, base * step * 1.5], 0.06, { type: e.who === 'volt' ? 'square' : 'triangle', volume: 0.1 });
        break;
      }
      case 'die': {
        lastCause = e.cause;
        const cols = e.who === 'volt' ? ['#ffcf2e', '#fff27a', '#ff9f1c'] : ['#3fd18a', '#a6e34a', '#ff5fa2'];
        const cause = e.cause === 'electric' ? ['#4fe0ff', '#ffffff'] : e.cause === 'thorns' ? ['#a24bd8', '#ff8fcf'] : ['#3b2352', '#6a4a8a'];
        emit(e.x, e.y, 16, { kind: e.who === 'moss' ? 'leaf' : 'spark', colors: cols, speed: 260, max: 0.9, grav: 500, size: 6 });
        emit(e.x, e.y, 8, { colors: cause, speed: 200, max: 0.7, grav: 300, size: 6 });
        emit(e.x, e.y, 1, { kind: 'ring', color: cols[0], speed: 0, max: 0.5, grav: 0, size: 8 });
        shake = 7;
        flash = 0.35;
        flashColor = e.cause === 'electric' ? '#bff8ff' : e.cause === 'thorns' ? '#ffb3dc' : '#b9a6ff';
        sfx.noise({ duration: 0.45, filterFreq: 2400, filterTo: 200, volume: 0.3 });
        sfx.tone({ freq: 520, slideTo: 60, duration: 0.5, type: 'sawtooth', volume: 0.12 });
        break;
      }
      case 'lever':
        emit(e.x, e.y, 6, { kind: 'spark', color: '#ffffff', speed: 120, max: 0.25, grav: 0 });
        sfx.tone({ freq: e.on ? 1200 : 900, duration: 0.03, type: 'square', volume: 0.12 });
        sfx.tone({ freq: e.on ? 600 : 450, duration: 0.06, type: 'square', volume: 0.08, delay: 0.04 });
        break;
      case 'plate':
        sfx.tone({ freq: e.down ? 180 : 240, slideTo: e.down ? 120 : 320, duration: 0.09, type: 'triangle', volume: 0.2 });
        if (e.down) emit(e.x, e.y, 5, { color: '#fff3cf', speed: 60, dir: -Math.PI / 2, spread: 2.6, max: 0.3, grav: 150 });
        break;
      case 'door':
        sfx.noise({ duration: 0.35, filterFreq: e.open ? 300 : 1400, filterTo: e.open ? 1400 : 300, volume: 0.12 });
        sfx.tone({ freq: e.open ? 120 : 160, slideTo: e.open ? 200 : 90, duration: 0.3, type: 'sawtooth', volume: 0.04 });
        break;
      case 'exit':
        if (e.on) {
          sfx.tone({ freq: e.who === 'volt' ? 1046 : 784, duration: 0.12, type: 'triangle', volume: 0.12 });
          const ex = world.exits[e.who];
          emit(ex.x + TILE / 2, ex.y + TILE, 8, { kind: 'star', color: e.who === 'volt' ? '#fff27a' : '#a6e34a', speed: 70, max: 0.6, grav: -40, size: 5 });
        }
        break;
      case 'push':
        emit(e.x, e.y, 1, { color: '#f2d3a0', speed: 40, dir: -Math.PI / 2, spread: 2, max: 0.3, grav: 100 });
        sfx.noise({ duration: 0.05, filterFreq: 300, volume: 0.06 });
        break;
      case 'thud':
        emit(e.x, e.y, 8, { color: '#f2d3a0', speed: 80, dir: -Math.PI / 2, spread: 2.8, max: 0.4, grav: 150 });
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
    for (let k = 0; k < 70; k++) emit(Math.random() * W, -20 - Math.random() * 120, 1, { kind: 'confetti', colors: ['#ffcf2e', '#ff6b3d', '#ff5fa2', '#4fc3ff', '#7bd23a'], speed: 60, dir: Math.PI / 2, spread: 2, max: 3.2, grav: 120, size: 6 }, confetti);
    sfx.sequence([523, 659, 784, 1046], 0.1, { type: 'square', volume: 0.1 });
    sfx.sequence([262, 330, 392, 523], 0.1, { type: 'triangle', volume: 0.14 });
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
      f.run = Math.abs(p.vx) > 20 ? p.runTime : 0;
      f.happy += ((p.atExit ? 1 : 0) - f.happy) * Math.min(1, dt * 8);
      f.shock = world.status === 'dead' ? 1 : 0;
      const lx = f.run > 0 ? p.facing * 0.8 : Math.max(-1, Math.min(1, (o.x - p.x) / 120));
      const ly = f.run > 0 ? 0 : Math.max(-1, Math.min(1, (o.y - p.y) / 120));
      f.lookX += (lx - f.lookX) * Math.min(1, dt * 10);
      f.lookY += (ly - f.lookY) * Math.min(1, dt * 10);
      if (p.grounded && Math.abs(p.vx) > 120 && p.alive) {
        f.dustT -= dt;
        if (f.dustT <= 0) {
          f.dustT = 0.14;
          emit(p.x + p.w / 2 - p.facing * 8, p.y + p.h - 2, 1, { color: '#fff3cf', speed: 30, dir: -Math.PI / 2 - p.facing * 0.8, spread: 0.6, max: 0.35, grav: -20, size: 4 });
        }
      }
    }
  }

  function updateTitleFx(dt: number): void {
    for (const who of HEROES) {
      const f = titleFx[who];
      stepFx(f, dt);
      const before = f.phase;
      f.phase = (f.phase + dt) % 3.6;
      const hopLen = 0.5;
      if (before > f.phase) {
        f.squash = 0.3;
        f.sqV = 0;
      }
      if (before < hopLen && f.phase >= hopLen) {
        f.squash = -0.3;
        f.sqV = 0;
      }
      f.hop = f.phase < hopLen ? Math.sin((f.phase / hopLen) * Math.PI) * 46 : 0;
      f.air = f.phase < hopLen;
      f.happy = f.air ? 1 : 0;
      const other = who === 'volt' ? 600 : 372;
      const me = who === 'volt' ? 372 : 600;
      let lx = Math.sign(other - me) * 0.8, ly = 0.1;
      if (mouse.active > 0 || mouse.x >= 0) {
        lx = Math.max(-1, Math.min(1, (mouse.x - me) / 200));
        ly = Math.max(-1, Math.min(1, (mouse.y - 440) / 200));
      } else if (Math.sin(t * 0.7) > 0.4) {
        lx = 0;
        ly = 0.3;
      }
      f.lookX += (lx - f.lookX) * Math.min(1, dt * 8);
      f.lookY += (ly - f.lookY) * Math.min(1, dt * 8);
    }
  }

  function ambient(dt: number): void {
    // Sparks off live floors, now and then.
    if (Math.random() < dt * 4) {
      const x = Math.floor(Math.random() * 30);
      const y = Math.floor(Math.random() * 18);
      if (world.tileAt(x, y) === 'E') emit(x * TILE + Math.random() * TILE, y * TILE, 2, { kind: 'spark', colors: ['#fff27a', '#4fe0ff'], speed: 110, dir: -Math.PI / 2, spread: 1.6, max: 0.25, grav: 200 });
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
    irisT += dt;
    mouse.active = Math.max(0, mouse.active - dt);
    shake = Math.max(0, shake - dt * 30);
    flash = Math.max(0, flash - dt);
    if (keys.wasPressed('KeyM')) sfx.toggleMuted();
    updatePointer(dt);

    switch (scene) {
      case 'title': {
        updateTitleFx(dt);
        const dy = (keys.anyPressed(['ArrowDown', 'KeyS']) ? 1 : 0) - (keys.anyPressed(['ArrowUp', 'KeyW']) ? 1 : 0);
        if (dy) {
          const n = Math.max(0, Math.min(1, titleSel + dy));
          if (n !== titleSel) {
            titleSel = n;
            sfx.tone({ freq: 660, duration: 0.04, type: 'square', volume: 0.06 });
          }
        }
        if (keys.wasPressed('KeyH')) openHowTo();
        else if (confirm()) {
          if (titleSel === 1) openHowTo();
          else openSelect();
        }
        break;
      }
      case 'howto':
        if (confirm() || back() || keys.wasPressed('KeyH')) {
          blip();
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
            sfx.tone({ freq: 660, duration: 0.04, type: 'square', volume: 0.06 });
          }
        }
        if (confirm()) pickLevel(cursor);
        else if (back()) go('title');
        break;
      }
      case 'playing': {
        if (back() || keys.wasPressed('KeyP')) {
          scene = 'paused';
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
              emit(ex.x + TILE / 2, ex.y + 10, 24, { kind: 'star', colors: ['#ffcf2e', '#3fd18a', '#ff5fa2', '#4fc3ff', '#ffffff'], speed: 260, max: 1.2, grav: 260, size: 7 });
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
          sfx.tone({ freq: 660 * Math.pow(1.26, want - 1), duration: 0.18, type: 'square', volume: 0.12 });
          sfx.noise({ duration: 0.08, filterFreq: 220, volume: 0.25 });
          const { x, y } = cardPos();
          emit(x + CARD.w / 2 + (want - 2) * 92, y + 168, 8, { kind: 'star', colors: ['#ffcf2e', '#fff27a', '#ffffff'], speed: 200, max: 0.6, grav: 200, size: 7 }, confetti);
          if (!reduce) shake = Math.max(shake, 4);
        }
        if (sceneTime > 0.4) {
          if (confirm()) nextLevel();
          else if (keys.wasPressed('KeyR')) startLevel(levelIndex);
          else if (back()) toMap(Math.min(levelIndex + 1, LEVELS.length - 1));
        }
        break;
      }
      case 'complete':
        for (const who of HEROES) stepFx(titleFx[who], dt);
        if (Math.random() < dt * 10) emit(Math.random() * W, -10, 2, { kind: 'confetti', colors: ['#ffcf2e', '#ff6b3d', '#ff5fa2', '#4fc3ff', '#7bd23a'], speed: 40, dir: Math.PI / 2, spread: 1, max: 4, grav: 60, size: 6 }, confetti);
        if (sceneTime > 0.6 && (confirm() || back())) toMap(0);
        break;
    }
    if (reduce) shake = 0;
    updateParticles(particles, dt);
    updateParticles(confetti, dt);
    keys.endFrame();
  }

  // ------------------------------------------------------------ render helpers

  function inkText(text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'center', color = INK): void {
    ctx.font = FONT.replace('{S}', String(size));
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  /** letters() at the largest size up to max that fits maxW. */
  function fitLetters(text: string, x: number, y: number, max: number, maxW: number, o: Omit<Parameters<typeof letters>[4], 'size'>): void {
    const w = lettersWidth(text, { ...o, size: 100 });
    letters(ctx, text, x, y, { ...o, size: Math.min(max, (maxW / w) * 100) });
  }

  /** A drawn arrow key: a key cap with an ink triangle instead of a Unicode arrow. */
  function arrowCap(cx: number, cy: number, dir: 'up' | 'down' | 'left' | 'right'): void {
    keyCap(ctx, cx, cy, '', 34, INK);
    const a = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[dir];
    ctx.save();
    ctx.translate(cx, cy - 1);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -6);
    ctx.lineTo(-4, 6);
    ctx.closePath();
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
  }

  /** Bouncing yellow arrow pointing down at a focused thing. */
  function pointer(cx: number, y: number): void {
    const b = reduce ? 0 : Math.abs(Math.sin(t * 6)) * 6;
    const p = new Path2D();
    p.moveTo(cx - 12, y - 22 - b);
    p.lineTo(cx + 12, y - 22 - b);
    p.lineTo(cx, y - 6 - b);
    p.closePath();
    inked(ctx, p, '#ffcf2e', { b: { x: cx - 12, y: y - 22 - b, w: 24, h: 16 }, ink: INK, line: 3, shade: 0.15, gloss: false });
  }

  function iris(): void {
    if (irisT >= 0.38) return;
    const k = easeOutBack(irisT / 0.38, 1.2);
    const r = Math.max(0, k) * Math.hypot(W, H) * 0.6;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2, true);
    ctx.fillStyle = INK;
    ctx.fill('evenodd');
    ctx.restore();
  }

  function menuBackdrop(burst = true): void {
    ctx.drawImage(layers.sky, 0, 0, W, H);
    if (burst) sunburst(ctx, W / 2, 330, 900, 20, '#ffffff', reduce ? 0 : t * 0.15, 0.22);
    ctx.drawImage(layers.scene, 0, 0, W, H);
  }

  function soundCoin(): void {
    const b = soundBtn();
    coin(ctx, b.x, b.y, 24, (sfx.isMuted ? 'mute' : 'speaker') as Glyph, hov('sound'), INK);
  }

  // ------------------------------------------------------------ world

  function lerpPos(o: { x: number; y: number }, alpha: number): { x: number; y: number } {
    const p = prev.get(o);
    if (!p) return o;
    return { x: p.x + (o.x - p.x) * alpha, y: p.y + (o.y - p.y) * alpha };
  }

  function drawWorld(alpha: number): void {
    const w = world;
    ctx.drawImage(staticLayer!, 0, 0, VIEW_W, VIEW_H);
    for (const p of w.platforms) drawTrack(ctx, p);
    for (const who of HEROES) {
      const e = w.exits[who];
      drawExit(ctx, who, e.x, e.y, fx[who].happy, t);
    }
    drawHazards(ctx, w, t);
    for (const pl of w.plates) drawPlate(ctx, pl.x, pl.y, pl.ch, pl.down);
    for (const lv of w.levers) drawLever(ctx, lv.x, lv.y, lv.ch, lv.on, lv.flip);
    for (const g of w.gems) if (!g.taken) drawGem(ctx, g.who, g.x, g.y, t);
    for (const d of w.doors) drawDoor(ctx, d);
    for (const p of w.platforms) {
      const q = lerpPos(p, alpha);
      drawPlatform(ctx, p, q.x, q.y, t);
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
  }

  // ------------------------------------------------------------ HUD

  function drawHud(): void {
    // a wooden potting-bench plank across the top
    ctx.fillStyle = COLORS.plank;
    ctx.fillRect(0, 0, W, HUD);
    ctx.fillStyle = lightOf(COLORS.plank, 0.4);
    ctx.fillRect(0, 2, W, 3);
    ctx.fillStyle = shadowOf(COLORS.plank, 0.25);
    ctx.fillRect(0, HUD - 9, W, 6);
    for (const x of [236, 600]) {
      ctx.fillRect(x, 0, 3, HUD);
    }
    ctx.fillStyle = INK;
    ctx.fillRect(0, HUD - 3, W, 3);
    const def = LEVELS[levelIndex];
    inked(ctx, ellipsePath(22, 19, 15, 15), '#ffcf2e', { b: { x: 7, y: 4, w: 30, h: 30 }, ink: INK, line: 3, shade: 0.12 });
    letters(ctx, String(levelIndex + 1), 22, 19, { size: 15, fill: '#ffffff', ink: INK, weight: 26, outline: 9, depth: 0, wobble: 0, seed: 2, tracking: -4 });
    hudText(ctx, def.name.toUpperCase(), 46, 19, 16, '#ffffff', INK, 'left');
    // timer + par
    const time = world.time;
    const under = time <= def.par;
    hudText(ctx, fmt(time), 380, 19, 20, under ? '#ffffff' : '#ff6b3d', INK, 'center');
    drawStar(ctx, 446, 19, 10, under);
    hudText(ctx, `PAR ${fmt(def.par)}`, 462, 19, 15, '#fff3cf', INK, 'left');
    // gems
    const tot = { volt: 0, moss: 0 };
    const got = { volt: 0, moss: 0 };
    for (const gm of world.gems) {
      tot[gm.who]++;
      if (gm.taken) got[gm.who]++;
    }
    let x = 628;
    for (const who of HEROES) {
      drawGem(ctx, who, x, 19, 0, true);
      hudText(ctx, `${got[who]}/${tot[who]}`, x + 14, 19, 17, who === 'volt' ? COLORS.volt : COLORS.moss, INK, 'left');
      x += 78;
    }
    tickBadge(ctx, 800, 19, 10, false, INK);
    hudText(ctx, String(deaths), 815, 19, 17, '#ffffff', INK, 'left');
    coin(ctx, W - 58, 20, 14, 'pause', hov('hudpause'), INK);
    coin(ctx, W - 22, 20, 14, sfx.isMuted ? 'mute' : 'speaker', hov('hudsound'), INK);
  }

  // ------------------------------------------------------------ title

  function drawTitle(): void {
    menuBackdrop();
    const appear = reduce ? 1 : clamp01(sceneTime / 0.5);
    // the two heroes, big, standing on the terrace in the centre square
    const ground = H - 50;
    for (const who of HEROES) {
      const f = titleFx[who];
      const x = who === 'volt' ? 372 : 600;
      const pop = reduce ? 1 : easeOutBack(clamp01((sceneTime - 0.1 - (who === 'moss' ? 0.08 : 0)) / 0.35), 2);
      if (pop <= 0) continue;
      ctx.save();
      ctx.translate(x, ground);
      ctx.scale(pop, pop);
      drawHero(ctx, who, 0, -f.hop, { ...f, line: 1.6 }, t, 4.6);
      ctx.restore();
    }
    // the logo: VOLT over MOSS, staggered, with a bubblegum ampersand
    letters(ctx, 'VOLT', 384, 84, { size: 104, fill: COLORS.volt, ink: INK, seed: 5, tracking: -6, depth: 14, appear, time: reduce ? 0 : t });
    letters(ctx, '&', 636, 112, { size: 78, fill: '#ff5fa2', ink: INK, seed: 9, depth: 12, appear: reduce ? 1 : clamp01((sceneTime - 0.15) / 0.4), time: reduce ? 0 : t + 1 });
    letters(ctx, 'MOSS', 586, 214, { size: 104, fill: COLORS.moss, ink: INK, seed: 12, tracking: -6, depth: 14, appear: reduce ? 1 : clamp01((sceneTime - 0.1) / 0.5), time: reduce ? 0 : t + 2 });
    // PLAY and How to play live in the right third
    const playPop = reduce ? 1 : easeOutElastic(clamp01((sceneTime - 0.3) / 0.45));
    if (playPop > 0) {
      ctx.save();
      ctx.translate(868, 292);
      ctx.scale(playPop, playPop);
      if (titleSel === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(0, 4, 78 + Math.sin(t * 5) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      playButton(ctx, 0, 0, 58, '#7bd23a', hov('play'), INK);
      ctx.restore();
    }
    const signPop = reduce ? 1 : easeOutBack(clamp01((sceneTime - 0.4) / 0.3), 2.2);
    if (signPop > 0) signBoard(870, 446, signPop, hov('how'), titleSel === 1);
    // star total, top left, and the sound coin
    const stars = totalStars();
    if (stars > 0) {
      drawStar(ctx, 40, 42, 20, true);
      hudText(ctx, `${stars}/${LEVELS.length * 3}`, 66, 43, 20, '#ffffff', INK, 'left');
    }
    soundCoin();
  }

  /** The How to play sign: a wooden board on a post, planted in the terrace. */
  function signBoard(cx: number, cy: number, pop: number, h: number, sel: boolean): void {
    ctx.save();
    ctx.translate(cx, H - 50);
    ctx.scale(pop, pop);
    ctx.translate(-cx, -(H - 50));
    const post = wobblyRect(cx - 7, cy, 14, H - 44 - cy, 3, 0.5, 4);
    inked(ctx, post, '#b8763c', { b: { x: cx - 7, y: cy, w: 14, h: H - 44 - cy }, ink: INK, line: 3, shade: 0.3, gloss: false });
    ctx.translate(cx, cy);
    const sc = 1 + h * 0.08;
    ctx.scale(sc, sc);
    ctx.rotate(-0.04 + h * Math.sin(t * 9) * 0.025);
    if (sel) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fill(wobblyRect(-80, -52, 160, 104, 16, 1, 8));
    }
    const board = wobblyRect(-70, -42, 140, 84, 10, 2, 6);
    ctx.fillStyle = 'rgba(38,18,46,0.3)';
    ctx.save();
    ctx.translate(4, 6);
    ctx.fill(board);
    ctx.restore();
    inked(ctx, board, COLORS.plank, { b: { x: -70, y: -42, w: 140, h: 84 }, ink: INK, line: 4, shade: 0.12, gloss: false });
    ctx.save();
    ctx.clip(board);
    ctx.fillStyle = shadowOf(COLORS.plank, 0.2);
    ctx.fillRect(-70, -2, 140, 3);
    ctx.restore();
    ctx.fillStyle = INK;
    for (const [nx, ny] of [[-58, -30], [58, -30], [-58, 30], [58, 30]]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    letters(ctx, 'HOW TO', 0, -16, { size: 24, fill: '#fff3cf', ink: INK, seed: 21, weight: 26, outline: 9, depth: 8, wobble: 0.06, tracking: -4 });
    letters(ctx, 'PLAY', 0, 18, { size: 26, fill: '#ffcf2e', ink: INK, seed: 23, weight: 26, outline: 9, depth: 8, wobble: 0.06, tracking: -4 });
    ctx.restore();
  }

  // ------------------------------------------------------------ how to play

  function drawHowTo(): void {
    menuBackdrop();
    const k = reduce ? 1 : easeOutBack(clamp01(sceneTime / 0.35), 1.6);
    const px = 70, py = 34, pw = W - 140, ph = H - 60;
    ctx.save();
    ctx.translate(0, (1 - k) * -H);
    panel(ctx, { x: px, y: py, w: pw, h: ph }, { color: COLORS.cream, ink: INK, tilt: -0.01, seed: 4 });
    letters(ctx, 'HOW TO PLAY', W / 2, py + 52, { size: 44, fill: '#ff9f1c', ink: INK, seed: 31, tracking: -5, depth: 10 });
    // Volt and his keys
    const pose = (facing: number): HeroPose => ({ ...POSE, facing, lookX: facing * -0.2, lookY: 0.2, blink: titleFx.volt.blink, line: 1.9 });
    drawHero(ctx, 'volt', 180, 290, pose(1), t, 2.4);
    drawHero(ctx, 'moss', 560, 290, { ...pose(-1), blink: titleFx.moss.blink }, t, 2.4);
    const row = (x: number, y: number, caps: (() => void)[], label: string) => {
      caps.forEach((c) => c());
      inkText(label, x, y, 17, 'left');
    };
    row(338, 160, [() => keyCap(ctx, 284, 160, 'W', 34, INK)], 'JUMP');
    row(338, 206, [() => keyCap(ctx, 264, 206, 'A', 34, INK), () => keyCap(ctx, 304, 206, 'D', 34, INK)], 'RUN');
    row(338, 252, [() => keyCap(ctx, 284, 252, 'S', 34, INK)], 'LEVER');
    row(718, 160, [() => arrowCap(664, 160, 'up')], 'JUMP');
    row(718, 206, [() => arrowCap(644, 206, 'left'), () => arrowCap(684, 206, 'right')], 'RUN');
    row(718, 252, [() => arrowCap(664, 252, 'down')], 'LEVER');
    // the three hazards and who survives them
    const hz: [string, string, boolean, boolean][] = [['E', 'LIVE WIRE', true, false], ['T', 'THORNS', false, true], ['X', 'TAR', false, false]];
    hz.forEach(([tile, name, voltOk, mossOk], i) => {
      const cx = 220 + i * 260;
      drawHazardRun(ctx, tile, cx - 72, cx + 72, 392, t);
      inkText(name, cx, 430, 17);
      const face = (who: Who, x: number, ok: boolean) => {
        drawHero(ctx, who, x, 392, { ...POSE, facing: 1, shock: ok ? 0 : 1, happy: ok ? 1 : 0, line: 2 }, t, 0.95);
        tickBadge(ctx, x + 18, 344, 11, ok, INK);
      };
      face('volt', cx - 34, voltOk);
      face('moss', cx + 30, mossOk);
    });
    // goal: both doors
    drawExit(ctx, 'volt', 128, 466, 0, t);
    drawExit(ctx, 'moss', 168, 466, 0, t);
    inkText('BOTH HEROES TO THEIR OWN DOOR', 214, 500, 17, 'left');
    // other keys
    const small: [string, string][] = [['R', 'RESTART'], ['ESC', 'PAUSE'], ['H', 'SOLUTION'], ['M', 'SOUND']];
    let x = 128;
    for (const [key, what] of small) {
      const kw = key.length > 1 ? 50 : 34;
      keyCap(ctx, x + kw / 2, 553, key, kw, INK, key.length > 1 ? 13 : 16);
      inkText(what, x + kw + 8, 553, 15, 'left');
      x += kw + 16 + hudWidth(ctx, what, 15) + 16;
    }
    const b = buttons()[0];
    button(ctx, { x: b.x, y: b.y, w: b.w, h: b.h }, 'GOT IT', { color: '#7bd23a', hover: hov('gotit'), seed: 3, ink: INK });
    ctx.restore();
    soundCoin();
  }

  // ------------------------------------------------------------ level select

  function drawSelect(): void {
    menuBackdrop(false);
    const appear = reduce ? 1 : clamp01(sceneTime / 0.4);
    letters(ctx, 'PICK A LEVEL', W / 2, 52, { size: 50, fill: '#ffcf2e', ink: INK, seed: 41, tracking: -5, depth: 10, appear });
    coin(ctx, 42, 40, 24, 'back', hov('back'), INK);
    soundCoin();
    drawStar(ctx, W - 160, 40, 17, true);
    hudText(ctx, `${totalStars()}/${LEVELS.length * 3}`, W - 138, 41, 19, '#ffffff', INK, 'left');
    LEVELS.forEach((_def, i) => {
      const b = tileBox(i);
      const pop = reduce ? 1 : easeOutBack(clamp01((sceneTime - i * 0.02) / 0.3), 2);
      if (pop <= 0) return;
      const locked = i >= save.unlocked;
      const sel = i === cursor;
      ctx.save();
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.scale(pop, pop);
      ctx.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
      const col = locked ? '#c9bfae' : CHAPTER[Math.floor(i / 5) % CHAPTER.length];
      button(ctx, b, locked ? '' : String(i + 1), { color: col, hover: hov('tile' + i), seed: i + 3, ink: INK, labelSize: 40 });
      if (locked) padlock(b.x + b.w / 2, b.y + b.h / 2 - 6, 1 + hov('tile' + i) * 0.08);
      else {
        const st = save.stars[i] ?? 0;
        for (let k = 0; k < 3; k++) drawStar(ctx, b.x + b.w / 2 + (k - 1) * 26, b.y + b.h + 2 - (k === 1 ? 4 : 0), 11, k < st);
      }
      ctx.restore();
      if (sel) pointer(b.x + b.w / 2, b.y - 2);
    });
    // a sign under the grid naming the chosen level
    const def = LEVELS[cursor];
    const locked = cursor >= save.unlocked;
    const sy = 562;
    const sw = 520;
    const board = wobblyRect(W / 2 - sw / 2, sy - 30, sw, 60, 10, 2, 11);
    ctx.save();
    ctx.fillStyle = 'rgba(38,18,46,0.3)';
    ctx.translate(4, 6);
    ctx.fill(board);
    ctx.restore();
    inked(ctx, board, COLORS.plank, { b: { x: W / 2 - sw / 2, y: sy - 30, w: sw, h: 60 }, ink: INK, line: 4, shade: 0.14, gloss: false });
    if (locked) {
      hudText(ctx, `CLEAR LEVEL ${cursor} TO UNLOCK`, W / 2, sy, 20, '#fff3cf', INK, 'center');
    } else {
      const best = save.times[cursor];
      fitLetters(def.name.toUpperCase(), best ? W / 2 - 70 : W / 2, sy - 1, 28, best ? 330 : 470, { fill: '#ffffff', ink: INK, seed: cursor + 50, tracking: -4, depth: 6, weight: 26, outline: 9 });
      if (best) hudText(ctx, `BEST ${fmt(best)}`, W / 2 + 200, sy, 17, '#fff3cf', INK, 'center');
    }
  }

  function padlock(cx: number, cy: number, s: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, -6, 10, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#8f86a0';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    const body = wobblyRect(-16, -6, 32, 26, 5, 0.6, 3);
    inked(ctx, body, '#ffcf2e', { b: { x: -16, y: -6, w: 32, h: 26 }, ink: INK, line: 3, shade: 0.15 });
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-1.6, 4, 3.2, 8);
    ctx.restore();
  }

  // ------------------------------------------------------------ results card

  function drawCleared(): void {
    ctx.fillStyle = `rgba(38,18,46,${Math.min(0.4, sceneTime * 2)})`;
    ctx.fillRect(0, 0, W, H);
    const { x: px, y: py0 } = cardPos();
    const k = reduce ? 1 : easeOutBack(clamp01(sceneTime / 0.4), 1.8);
    if (!reduce) sunburst(ctx, W / 2, py0 + 170, 700, 18, '#fff3cf', t * 0.15, 0.18 * clamp01(sceneTime * 3));
    const py = py0 + (1 - k) * -520;
    ctx.save();
    ctx.translate(0, py - py0);
    panel(ctx, { x: px, y: py0, w: CARD.w, h: CARD.h }, { color: COLORS.cream, ink: INK, tilt: -0.012, seed: 7 });
    const last = levelIndex + 1 >= LEVELS.length;
    fitLetters(`LEVEL ${levelIndex + 1} CLEAR!`, W / 2, py0 + 62, 50, CARD.w - 80, { fill: '#ffcf2e', ink: INK, seed: 61 + levelIndex, tracking: -5, depth: 10 });
    hudText(ctx, LEVELS[levelIndex].name.toUpperCase(), W / 2, py0 + 122, 20, '#ffffff', INK, 'center');
    for (let i = 0; i < 3; i++) {
      const on = i < result.revealed;
      const since = sceneTime - 0.45 - i * 0.35;
      const stamp = on ? 1 + (1 - easeOutBack(clamp01(since / 0.25), 3)) * 1.2 : 1;
      drawStar(ctx, W / 2 + (i - 1) * 92, py0 + 178 - (i === 1 ? 10 : 0), 34 * Math.max(0.6, stamp), on);
    }
    const def = LEVELS[levelIndex];
    tickBadge(ctx, px + 70, py0 + 236, 13, result.gems >= result.total, INK);
    inkText(`ALL GEMS`, px + 92, py0 + 237, 18, 'left');
    inkText(`${result.gems}/${result.total}`, px + CARD.w - 70, py0 + 237, 18, 'right');
    tickBadge(ctx, px + 70, py0 + 274, 13, result.time <= def.par, INK);
    inkText(`UNDER PAR ${fmt(def.par)}`, px + 92, py0 + 275, 18, 'left');
    inkText(fmt(result.time), px + CARD.w - 70, py0 + 275, 18, 'right');
    if (result.best && sceneTime > 1.4) {
      const s = reduce ? 1 : easeOutBack(clamp01((sceneTime - 1.4) / 0.25), 3);
      ctx.save();
      ctx.translate(px + CARD.w - 56, py0 + 128);
      ctx.rotate(0.28);
      ctx.scale(s, s);
      letters(ctx, 'NEW BEST!', 0, 0, { size: 22, fill: '#ff5fa2', ink: INK, seed: 71, tracking: -3, depth: 6 });
      ctx.restore();
    }
    for (const b of buttons()) {
      const label = b.id === 'next' ? (last ? 'FINALE' : 'NEXT LEVEL') : b.id === 'replay' ? 'REPLAY' : 'MAP';
      const col = b.id === 'next' ? '#7bd23a' : b.id === 'replay' ? '#ffcf2e' : '#4fc3ff';
      button(ctx, { x: b.x, y: b.y + (py0 - py0), w: b.w, h: b.h }, label, { color: col, hover: hov(b.id), seed: b.w, ink: INK, labelSize: 22 });
      const key = b.id === 'next' ? 'ENTER' : b.id === 'replay' ? 'R' : 'ESC';
      keyCap(ctx, b.x + 8, b.y - 4, key, key.length > 1 ? (key.length > 3 ? 62 : 46) : 30, INK, 13);
    }
    ctx.restore();
    // the heroes cheer either side of the card
    for (const who of HEROES) {
      const f = fx[who];
      const hop = reduce ? 0 : Math.abs(Math.sin(t * 5 + (who === 'moss' ? 1.4 : 0))) * 22;
      const x = who === 'volt' ? px - 62 : px + CARD.w + 62;
      drawHero(ctx, who, x, py0 + CARD.h - 10 - hop, { ...f, happy: 1, shock: 0, facing: who === 'volt' ? 1 : -1, run: 0, air: hop > 2, vy: 0, squash: hop > 2 ? 0.12 : -0.1, line: 1.9 }, t, 2.2);
    }
    drawParticles(confetti);
  }

  // ------------------------------------------------------------ pause

  function drawPaused(): void {
    ctx.fillStyle = 'rgba(38,18,46,0.4)';
    ctx.fillRect(0, 0, W, H);
    const x = (W - PAUSE.w) / 2, y = (H - PAUSE.h) / 2;
    panel(ctx, { x, y, w: PAUSE.w, h: PAUSE.h }, { color: COLORS.cream, ink: INK, tilt: 0.012, seed: 9 });
    letters(ctx, 'PAUSED', W / 2, y + 58, { size: 48, fill: '#4fc3ff', ink: INK, seed: 81, tracking: -5, depth: 10 });
    const info: Record<string, [string, string, string]> = {
      resume: ['RESUME', 'ESC', '#7bd23a'],
      restart: ['RESTART', 'R', '#ffcf2e'],
      watch: ['SOLUTION', 'H', '#4fc3ff'],
      quit: ['LEVEL MAP', 'Q', '#ff9f1c'],
    };
    for (const b of buttons()) {
      const it = info[b.id];
      if (!it) continue;
      button(ctx, { x: b.x, y: b.y, w: b.w, h: b.h }, it[0], { color: it[2], hover: hov(b.id), seed: b.y, ink: INK, labelSize: 22 });
      keyCap(ctx, b.x - 30, b.y + b.h / 2 - 4, it[1], it[1].length > 1 ? 46 : 32, INK, it[1].length > 1 ? 13 : 16);
    }
  }

  // ------------------------------------------------------------ finale

  function drawComplete(): void {
    // the only night scene: the garden lit up at dusk, a saturated purple, never navy
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#3b2a8f');
    g.addColorStop(1, '#a35cd8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    sunburst(ctx, W / 2, 330, 900, 20, '#ffffff', reduce ? 0 : t * 0.15, 0.1);
    ctx.drawImage(layers.scene, 0, 0, W, H);
    ctx.fillStyle = 'rgba(59,42,143,0.3)';
    ctx.fillRect(0, 0, W, H);
    const moon = ellipsePath(820, 110, 56, 56);
    inked(ctx, moon, '#fff3cf', { b: { x: 764, y: 54, w: 112, h: 112 }, ink: INK, line: 4, shade: 0.12, gloss: false });
    for (const [cx, cy, r] of [[800, 96, 10], [842, 132, 7]]) {
      ctx.fillStyle = shadowOf('#fff3cf', 0.18);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // string of greenhouse lights
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, 300);
    ctx.quadraticCurveTo(W / 2, 380, W + 10, 300);
    ctx.stroke();
    for (let i = 0; i < 13; i++) {
      const u = (i + 0.5) / 13;
      const x = -10 + u * (W + 20);
      const y = (1 - u) * (1 - u) * 300 + 2 * (1 - u) * u * 380 + u * u * 300 + 10;
      const on = reduce || Math.sin(t * 3 + i) > -0.6;
      if (on) {
        ctx.fillStyle = 'rgba(255,243,160,0.35)';
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      inked(ctx, ellipsePath(x, y, 7, 9), on ? ['#ffcf2e', '#ff5fa2', '#7bd23a', '#4fc3ff'][i % 4] : '#8a7fb0', { b: { x: x - 7, y: y - 9, w: 14, h: 18 }, ink: INK, line: 2.5, shade: 0.15 });
    }
    letters(ctx, 'THE GARDEN', W / 2, 84, { size: 64, fill: '#ffcf2e', ink: INK, seed: 91, tracking: -6, depth: 12, time: reduce ? 0 : t });
    letters(ctx, 'IS LIT!', W / 2, 168, { size: 64, fill: '#3fd18a', ink: INK, seed: 93, tracking: -6, depth: 12, time: reduce ? 0 : t + 1 });
    drawStar(ctx, W / 2 - 66, 250, 24, true);
    hudText(ctx, `${totalStars()}/${LEVELS.length * 3}`, W / 2 - 34, 252, 30, '#ffffff', INK, 'left');
    for (const who of HEROES) {
      const f = titleFx[who];
      const hop = reduce ? 0 : Math.abs(Math.sin(t * 4 + (who === 'moss' ? 1.5 : 0))) * 34;
      drawHero(ctx, who, W / 2 + (who === 'volt' ? -90 : 90), H - 50 - hop, { ...f, happy: 1, facing: who === 'volt' ? 1 : -1, air: hop > 2, run: 0, squash: hop > 2 ? 0.15 : -0.12, line: 1.8 }, t, 3.4);
    }
    const b = buttons()[0];
    button(ctx, { x: b.x, y: b.y, w: b.w, h: b.h }, 'LEVEL MAP', { color: '#7bd23a', hover: hov('finmap'), seed: 5, ink: INK, labelSize: 24 });
    drawParticles(confetti);
  }

  // ------------------------------------------------------------ in-level overlays

  function drawHint(): void {
    const def = LEVELS[levelIndex];
    if (!def.hint) return;
    const inK = reduce ? 1 : easeOutBack(clamp01(hintTime / 0.35), 1.8);
    const outK = hintTime > 7 ? clamp01((hintTime - 7) / 0.3) : 0;
    if (outK >= 1) return;
    const lines = wrapText(ctx, def.hint, 760, 17);
    const ph = lines.length * 24 + 24;
    let pw = 0;
    for (const l of lines) pw = Math.max(pw, hudWidth(ctx, l, 17));
    pw += 48;
    const y = HUD + 10 + (1 - inK) * -(ph + 60) - outK * (ph + 60);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HUD, W, H - HUD);
    ctx.clip();
    const p = wobblyRect(W / 2 - pw / 2, y, pw, ph, 10, 1.5, levelIndex + 2);
    ctx.save();
    ctx.fillStyle = 'rgba(38,18,46,0.3)';
    ctx.translate(4, 5);
    ctx.fill(p);
    ctx.restore();
    ctx.fillStyle = COLORS.cream;
    ctx.fill(p);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke(p);
    lines.forEach((l, i) => inkText(l, W / 2, y + 24 + i * 24, 17));
    ctx.restore();
  }

  function drawDemoBanner(): void {
    const msg = 'WATCHING THE SOLUTION. PRESS';
    const tw = hudWidth(ctx, msg, 16);
    const pw = tw + 150;
    const y = H - 52;
    const p = wobblyRect(W / 2 - pw / 2, y, pw, 40, 10, 1.5, 3);
    ctx.fillStyle = '#ffcf2e';
    ctx.fill(p);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke(p);
    const x0 = W / 2 - pw / 2 + 20;
    inkText(msg, x0, y + 21, 16, 'left');
    keyCap(ctx, x0 + tw + 24, y + 18, 'H', 30, INK, 15);
    inkText('TO PLAY', x0 + tw + 46, y + 21, 16, 'left');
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
      if (scene === 'playing' && world.status === 'dead' && deathTimer > 0.25) {
        const who = world.deadWho === 'volt' ? 'VOLT' : 'MOSS';
        const s = reduce ? 1 : easeOutBack(clamp01((deathTimer - 0.25) / 0.25), 2.6);
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.scale(s, s);
        ctx.rotate(-0.04);
        fitLetters(`${who} GOT ${causeWord()}!`, 0, 0, 54, W - 120, { fill: world.deadWho === 'volt' ? COLORS.volt : COLORS.moss, ink: INK, seed: 101, tracking: -5, depth: 10 });
        ctx.restore();
      }
      if (scene === 'playing' || scene === 'paused') drawHint();
      if (scene === 'playing' && demo) drawDemoBanner();
      if (scene === 'paused') drawPaused();
      if (scene === 'cleared') drawCleared();
    }
    iris();
  }

  function causeWord(): string {
    return lastCause === 'electric' ? 'FRIED' : lastCause === 'thorns' ? 'SNAGGED' : lastCause === 'fall' ? 'LOST' : 'STUCK IN TAR';
  }

  const jumpTo = /[#&](level|demo)=(\d+)/.exec(location.hash);
  if (/[#&]finale\b/.test(location.hash)) go('complete');
  if (jumpTo) startLevel(Math.max(0, Math.min(LEVELS.length - 1, Number(jumpTo[2]) - 1)), true, jumpTo[1] === 'demo');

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
