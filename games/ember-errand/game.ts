import { Keyboard, SINGLE_PLAYER } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { LEVELS } from './levels';
import { EMBER_R, segCross, segDist, World, WORLD_H, WORLD_W, type LoseReason, type Rope, type Solid } from './physics';
import {
  drawAnchor,
  drawCord,
  drawEmber,
  drawHearth,
  drawIce,
  drawPool,
  drawSpark,
  drawSpring,
  drawThorns,
  drawVentBase,
  drawWall,
  makeGlowSprite,
  paintBackdrop,
  PALETTE,
} from './art';

const SLUG = 'ember-errand';
const TITLE = 'Ember Errand';
const POINTS_PER_LEVEL = 100;
const POINTS_PER_SPARK = 50;

type Scene = 'title' | 'select' | 'playing' | 'won' | 'lost' | 'complete';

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
  kind: 'dot' | 'shard' | 'steam' | 'snow';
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

  const backdrop = document.createElement('canvas');
  backdrop.width = WORLD_W * dpr;
  backdrop.height = WORLD_H * dpr;
  const bctx = backdrop.getContext('2d')!;
  bctx.scale(dpr, dpr);
  paintBackdrop(bctx);
  const glow = makeGlowSprite();

  const keys = new Keyboard();
  const p1 = keys.player(SINGLE_PLAYER);
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, sparks: [] });
  const save = store.load();
  save.unlocked = Math.max(1, Math.min(LEVELS.length, Math.floor(save.unlocked) || 1));
  if (!Array.isArray(save.sparks)) save.sparks = [];

  let scene: Scene = 'title';
  let sceneTime = 0;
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
  const particles: Particle[] = [];
  const snow: Particle[] = [];
  for (let i = 0; i < 70; i++) snow.push(makeSnow(true));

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
    scene = next;
    sceneTime = 0;
  }

  function startLevel(i: number): void {
    levelIndex = Math.max(0, Math.min(LEVELS.length - 1, i));
    cursor = levelIndex;
    world = new World(LEVELS[levelIndex]);
    selKey = '';
    stillTime = 0;
    hearthLit = 0;
    springSquash = new Map();
    particles.length = 0;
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

  function burst(x: number, y: number, n: number, color: string, speed: number, kind: Particle['kind'] = 'dot', gravity = 500): void {
    for (let i = 0; i < n && particles.length < 400; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const max = 0.5 + Math.random() * 0.6;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: max, max, size: 1.5 + Math.random() * 2.5, color, gravity, kind, rot: Math.random() * 6 });
    }
  }

  function makeSnow(anywhere: boolean): Particle {
    return { x: Math.random() * WORLD_W, y: anywhere ? Math.random() * WORLD_H : -10, vx: 0, vy: 18 + Math.random() * 28, life: 1, max: 1, size: 1 + Math.random() * 2, color: '', gravity: 0, kind: 'snow', rot: Math.random() * 6 };
  }

  function handleEvents(): void {
    for (const e of world.events) {
      switch (e.type) {
        case 'cut':
          sfx.noise({ duration: 0.08, filterFreq: 5000, filterTo: 1800, volume: 0.25 });
          sfx.tone({ freq: 1300, slideTo: 700, duration: 0.07, type: 'triangle', volume: 0.12 });
          burst(e.x, e.y, 10, '#c99a63', 120, 'dot', 300);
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
            particles.push({
              x: e.x + lx * c - ly * s,
              y: e.y + lx * s + ly * c,
              vx: (Math.random() - 0.5) * 220,
              vy: -Math.random() * 180,
              life: max,
              max,
              size: 3 + Math.random() * 5,
              color: 'rgba(190,240,255,0.9)',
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
          burst(e.x, e.y, 14, '#fff2a8', 160, 'dot', 100);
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
          break;
        }
        case 'thud':
          if (e.speed > 260) sfx.noise({ duration: 0.06, filterFreq: 600, volume: Math.min(0.25, e.speed / 3000) });
          burst(e.x, e.y + EMBER_R, 4, '#ffb347', 60, 'dot', 300);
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
    burst(world.hearth.x, world.hearth.y, 40, '#ffcf6b', 260, 'dot', 200);
    sfx.sequence([523, 659, 784, 1046], 0.09, { type: 'triangle', volume: 0.25 });
    sfx.noise({ duration: 0.7, filterFreq: 900, filterTo: 300, volume: 0.12, delay: 0.05 });
    setScene('won');
  }

  function onLose(reason: LoseReason, x: number, y: number): void {
    if (reason === 'water') {
      sfx.noise({ duration: 0.6, filterFreq: 3000, filterTo: 400, volume: 0.3 });
      for (let i = 0; i < 16; i++) particles.push({ x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 60, life: 1.2, max: 1.2, size: 6 + Math.random() * 6, color: 'rgba(220,230,255,0.5)', gravity: -20, kind: 'steam', rot: 0 });
    } else if (reason === 'thorns') {
      sfx.tone({ freq: 300, slideTo: 90, duration: 0.35, type: 'sawtooth', volume: 0.18 });
      burst(x, y, 24, '#ff9a55', 200);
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

  const onPointerDown = (ev: PointerEvent) => {
    canvas.focus();
    const p = toWorld(ev);
    pointer.x = pointer.lastX = p.x;
    pointer.y = pointer.lastY = p.y;
    pointer.down = true;
    pointer.active = true;
    if (scene === 'title') {
      setScene('select');
      cursor = Math.min(save.unlocked, LEVELS.length) - 1;
      return;
    }
    if (scene === 'select') {
      const i = tileAt(p.x, p.y);
      if (i >= 0 && i < save.unlocked) startLevel(i);
      return;
    }
    if (scene === 'won') return advance();
    if (scene === 'lost') return startLevel(levelIndex);
    if (scene === 'complete') return setScene('select');
    if (scene === 'playing') {
      if (p.y < 44 && p.x > WORLD_W - 150) return startLevel(levelIndex);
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

  const TILE = { cols: 5, w: 132, h: 74, gap: 14, top: 140 };
  function tileRect(i: number): [number, number, number, number] {
    const col = i % TILE.cols;
    const row = Math.floor(i / TILE.cols);
    const totalW = TILE.cols * TILE.w + (TILE.cols - 1) * TILE.gap;
    return [(WORLD_W - totalW) / 2 + col * (TILE.w + TILE.gap), TILE.top + row * (TILE.h + TILE.gap), TILE.w, TILE.h];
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

  const loop: Loop = createLoop({
    update(dt) {
      time += dt;
      sceneTime += dt;
      if (keys.wasPressed('KeyM')) sfx.toggleMuted();

      if (scene === 'title') {
        if (p1.wasPressed('action')) {
          sfx.sequence([392, 523, 659], 0.08, { type: 'triangle', volume: 0.2 });
          cursor = Math.min(save.unlocked, LEVELS.length) - 1;
          setScene('select');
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
          if (Math.random() < 0.35) {
            particles.push({ x: world.ember.x + (Math.random() - 0.5) * 8, y: world.ember.y - 4, vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 40, life: 0.6, max: 0.6, size: 1.5 + Math.random() * 1.5, color: Math.random() < 0.5 ? '#ffcf6b' : '#ff7a2c', gravity: -30, kind: 'dot', rot: 0 });
          }
        }
      } else if (scene === 'won') {
        hearthLit = Math.min(1, hearthLit + dt * 2);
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
        if (Math.random() < 0.2) burst(Math.random() * WORLD_W, 120 + Math.random() * 200, 10, Math.random() < 0.5 ? '#ffcf6b' : '#ff8a3c', 160, 'dot', 120);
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
        p.rot += dt * 4;
      }
      if (scene === 'playing' || scene === 'won' || scene === 'lost') {
        for (const v of world.def.vents ?? []) {
          if (Math.random() < 0.12 + v[2] / 1500) {
            const max = 1.4;
            particles.push({ x: v[0] + Math.random() * v[2], y: v[1] + v[3] - 10, vx: (Math.random() - 0.5) * 16, vy: -110 - Math.random() * 80, life: max * Math.min(1, v[3] / 400), max, size: 8 + Math.random() * 10, color: 'rgba(255,230,210,0.10)', gravity: 0, kind: 'steam', rot: 0 });
          }
        }
      }
      for (const s of snow) {
        s.y += s.vy * dt;
        s.x += Math.sin(time * 0.8 + s.rot) * 12 * dt;
        if (s.y > WORLD_H + 5) Object.assign(s, makeSnow(false));
      }
      for (const [k, v] of springSquash) springSquash.set(k, Math.max(0, v - dt * 5));
      shake = Math.max(0, shake - dt * 20);
      keys.endFrame();
    },
    render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(backdrop, 0, 0, WORLD_W, WORLD_H);
      if (scene === 'title') drawTitle();
      else if (scene === 'select') drawSelect();
      else {
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        drawWorld();
        ctx.restore();
        drawHud();
        if (scene === 'won') drawWon();
        if (scene === 'lost') drawLost();
        if (scene === 'complete') drawComplete();
      }
      drawSnow();
    },
  });

  function drawSnow(): void {
    ctx.fillStyle = 'rgba(240,246,255,0.75)';
    for (const s of snow) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(): void {
    for (const p of particles) {
      const a = p.life / p.max;
      if (p.kind === 'steam') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.min(1, a * 1.5);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'shard') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(-p.size / 2, 0);
        ctx.lineTo(0, -p.size / 2);
        ctx.lineTo(p.size / 2, p.size / 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawWorld(): void {
    const def = world.def;
    for (const v of def.vents ?? []) drawVentBase(ctx, v, time);
    for (const z of def.pools ?? []) drawPool(ctx, z, time);
    for (const z of def.thorns ?? []) drawThorns(ctx, z);

    const list = scene === 'playing' ? targets() : [];
    const sel = list.find((t) => keyOf(t) === selKey) ?? list[0];
    const pulse = 0.5 + Math.sin(time * 6) * 0.5;

    for (const r of world.ropes) {
      const isSel = sel?.kind === 'rope' && sel.index === r.index;
      const last = r.nodes.length - 1;
      if (r.cutAt < 0) drawCord(ctx, r.nodes, 0, last, isSel ? pulse : 0);
      else {
        drawCord(ctx, r.nodes, 0, r.cutAt, 0);
        drawCord(ctx, r.nodes, r.cutAt + 1, last, 0);
      }
    }
    for (const r of world.ropes) drawAnchor(ctx, r.anchor.x, r.anchor.y);

    for (const s of world.solids) {
      if (!s.alive) continue;
      if (s.kind === 'wall') drawWall(ctx, s);
      else if (s.kind === 'spring') drawSpring(ctx, s, springSquash.get(s) ?? 0);
    }
    for (const s of world.solids) {
      if (s.kind !== 'ice' || !s.alive) continue;
      const isSel = sel?.kind === 'ice' && sel.index === s.index;
      drawIce(ctx, s, isSel ? 0.4 + pulse * 0.6 : 0, time + s.index);
    }
    drawHearth(ctx, world.hearth.x, world.hearth.y, hearthLit, time, glow);
    for (const sp of world.sparks) if (!sp.taken) drawSpark(ctx, sp.x, sp.y, time);

    if (sel && scene === 'playing') {
      ctx.save();
      ctx.fillStyle = 'rgba(20,16,40,0.75)';
      ctx.strokeStyle = 'rgba(255,220,140,0.9)';
      ctx.lineWidth = 1.5;
      const label = sel.kind === 'rope' ? 'SPACE: cut' : 'SPACE: shatter';
      ctx.font = 'bold 12px "Trebuchet MS", system-ui, sans-serif';
      const w = ctx.measureText(label).width + 14;
      const lx = Math.max(4, Math.min(WORLD_W - w - 4, sel.x - w / 2));
      const ly = Math.max(48, sel.y - 34 - pulse * 3);
      ctx.beginPath();
      ctx.roundRect(lx, ly, w, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx + w / 2, ly + 10);
      ctx.restore();
    }

    if (scene !== 'won') {
      const vx = world.ember.x - world.prev.x;
      const vy = world.ember.y - world.prev.y;
      const mood = scene === 'lost' ? 'worried' : 'calm';
      if (!(scene === 'lost' && world.loseReason === 'water')) drawEmber(ctx, world.ember.x, world.ember.y, vx, vy, time, glow, world.roll, mood);
    }
    drawParticles();
  }

  function text(str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 'bold'): void {
    ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10,8,24,0.65)';
    ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function sparkIcons(x: number, y: number, got: number, total: number, size = 7): void {
    for (let i = 0; i < total; i++) {
      const cx = x + i * (size * 2.6);
      ctx.save();
      ctx.translate(cx, y);
      ctx.fillStyle = i < got ? '#fff2a8' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const r = k % 2 === 0 ? size : size * 0.35;
        const a = (k * Math.PI) / 4 - Math.PI / 2;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function panel(x: number, y: number, w: number, h: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(14,12,36,0.82)';
    ctx.strokeStyle = 'rgba(255,207,107,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(): void {
    const def = world.def;
    ctx.fillStyle = 'rgba(10,10,30,0.55)';
    ctx.fillRect(0, 0, WORLD_W, 40);
    text(`${levelIndex + 1}. ${def.name}`, 16, 20, 18, PALETTE.text, 'left');
    sparkIcons(WORLD_W / 2 - 16, 20, world.sparksTaken, world.sparks.length, 8);
    text(`Score ${totalScore()}`, WORLD_W - 170, 20, 15, PALETTE.accent, 'right', '600');
    ctx.fillStyle = 'rgba(255,207,107,0.18)';
    ctx.beginPath();
    ctx.roundRect(WORLD_W - 150, 8, 140, 24, 8);
    ctx.fill();
    text('R restart  ·  Esc', WORLD_W - 80, 20, 12, PALETTE.text, 'center', '600');
    if (scene === 'playing') {
      const hintAlpha = Math.max(0, Math.min(1, 6 - sceneTime));
      if (def.hint && hintAlpha > 0) {
        ctx.globalAlpha = hintAlpha;
        ctx.font = '600 16px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
        const hw = ctx.measureText(def.hint).width + 32;
        ctx.fillStyle = 'rgba(10,10,30,0.7)';
        ctx.beginPath();
        ctx.roundRect(WORLD_W / 2 - hw / 2, WORLD_H - 40, hw, 30, 15);
        ctx.fill();
        text(def.hint, WORLD_W / 2, WORLD_H - 25, 16, '#dfe9ff', 'center', '600');
        ctx.globalAlpha = 1;
      }
      if (stillTime > 3.5 && world.canAct === false) text('Stuck? Press R to try again', WORLD_W / 2, 64, 16, PALETTE.accent);
      else if (stillTime > 5) text('Need a nudge? Arrows pick a target, Space acts, R restarts', WORLD_W / 2, 64, 14, '#dfe9ff', 'center', '600');
    }
  }

  function drawWon(): void {
    const a = Math.min(1, sceneTime * 3);
    ctx.globalAlpha = a;
    panel(WORLD_W / 2 - 200, 170, 400, 220);
    const last = levelIndex + 1 >= LEVELS.length;
    text('Hearth lit!', WORLD_W / 2, 215, 38, PALETTE.accent);
    sparkIcons(WORLD_W / 2 - 26, 262, world.sparksTaken, world.sparks.length, 12);
    text(`+${lastScore}   ·   total ${totalScore()}`, WORLD_W / 2, 305, 18, PALETTE.text, 'center', '600');
    text(last ? 'Space: the last hearth…' : 'Space: next hearth   ·   R: replay', WORLD_W / 2, 350, 15, '#dfe9ff', 'center', '600');
    ctx.globalAlpha = 1;
  }

  function drawLost(): void {
    const a = Math.min(1, sceneTime * 3);
    ctx.globalAlpha = a;
    panel(WORLD_W / 2 - 200, 200, 400, 150);
    text(LOSE_TEXT[world.loseReason ?? 'fell'], WORLD_W / 2, 245, 24, '#ffb0a0');
    text('Space or R: try again   ·   Esc: hearths', WORLD_W / 2, 300, 15, '#dfe9ff', 'center', '600');
    ctx.globalAlpha = 1;
  }

  function drawComplete(): void {
    ctx.fillStyle = `rgba(10,8,30,${Math.min(0.6, sceneTime)})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    panel(WORLD_W / 2 - 260, 150, 520, 280);
    text('The Frostwood is warm again', WORLD_W / 2, 210, 32, PALETTE.accent);
    const got = save.sparks.reduce((s, v) => s + Math.max(0, v ?? 0), 0);
    const all = LEVELS.reduce((s, l) => s + (l.sparks?.length ?? 0), 0);
    text(`All ${LEVELS.length} hearths lit  ·  ${got}/${all} sparks`, WORLD_W / 2, 270, 20, PALETTE.text, 'center', '600');
    text(`Final score ${totalScore()}`, WORLD_W / 2, 320, 26, '#fff2a8');
    text('Space: back to the hearths', WORLD_W / 2, 380, 15, '#dfe9ff', 'center', '600');
  }

  function drawTitle(): void {
    const t = time;
    const hx = 480;
    const hy = 470;
    ctx.fillStyle = 'rgba(30,26,60,0.6)';
    ctx.beginPath();
    ctx.ellipse(hx, 520, 300, 60, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = PALETTE.snow;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W; x += 20) ctx.lineTo(x, 540 + Math.sin(x / 90) * 10 - Math.exp(-((x - hx) ** 2) / 40000) * 30);
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.fill();

    const ax = 210;
    const ay = 222;
    const len = 150;
    const ang = Math.sin(t * 1.6) * 0.65;
    const ex = ax + Math.sin(ang) * len;
    const ey = ay + Math.cos(ang) * len;
    const pts = [];
    for (let i = 0; i <= 12; i++) pts.push({ x: ax + (ex - ax) * (i / 12), y: ay + (ey - ay) * (i / 12) });
    drawCord(ctx, pts, 0, 12, 0);
    ctx.fillStyle = '#4b3423';
    ctx.fillRect(ax - 70, ay - 14, 140, 14);
    ctx.fillStyle = PALETTE.snow;
    ctx.fillRect(ax - 72, ay - 18, 144, 5);
    drawAnchor(ctx, ax, ay);
    drawEmber(ctx, ex, ey, Math.cos(ang) * Math.cos(t * 1.6), 0, t, glow, ang * 30, 'happy');

    const ice = { kind: 'ice', index: 0, cx: 700, cy: 380, w: 120, h: 22, angle: -0.12, pts: [], normals: [], alive: true } as Solid;
    drawIce(ctx, ice, 0, t);
    const wall = { kind: 'wall', index: 0, cx: 700, cy: 470, w: 100, h: 150, angle: 0, pts: [], normals: [], alive: true } as Solid;
    drawWall(ctx, wall);
    drawHearth(ctx, hx, hy, 1, t, glow);
    drawSpark(ctx, 190, 330, t);
    drawSpark(ctx, 610, 300, t + 1);
    drawSpark(ctx, 820, 230, t + 2);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glow, WORLD_W / 2 - 330, 10, 660, 200);
    ctx.restore();
    ctx.save();
    ctx.translate(WORLD_W / 2, 112);
    ctx.rotate(-0.03);
    ctx.font = 'bold 84px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#2a0f22';
    ctx.strokeText('EMBER ERRAND', 0, 0);
    const g = ctx.createLinearGradient(0, -40, 0, 40);
    g.addColorStop(0, '#fff3c2');
    g.addColorStop(0.45, '#ffbe4f');
    g.addColorStop(1, '#e8541e');
    ctx.fillStyle = g;
    ctx.fillText('EMBER ERRAND', 0, 0);
    ctx.fillStyle = PALETTE.snow;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(-250 + i * 100, -38, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    text('Carry the last warm ember through the Frostwood', WORLD_W / 2, 178, 19, '#dfe9ff', 'center', '600');
    if (Math.sin(t * 4) > -0.4) text('Press SPACE to start', WORLD_W / 2, 252, 24, PALETTE.accent);
    text('Cut ropes  ·  Shatter ice  ·  Light all 25 hearths', WORLD_W / 2, 585, 14, 'rgba(40,40,80,0.95)', 'center', '600');
  }

  function drawSelect(): void {
    ctx.fillStyle = 'rgba(8,8,26,0.45)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    text('Choose a hearth', WORLD_W / 2, 64, 36, PALETTE.accent);
    text(`Score ${totalScore()}`, WORLD_W / 2, 104, 17, PALETTE.text, 'center', '600');
    for (let i = 0; i < LEVELS.length; i++) {
      const [x, y, w, h] = tileRect(i);
      const locked = i >= save.unlocked;
      const best = typeof save.sparks[i] === 'number' ? save.sparks[i] : -1;
      const isCur = i === cursor;
      ctx.save();
      ctx.fillStyle = locked ? 'rgba(30,32,60,0.75)' : best >= 0 ? 'rgba(84,46,40,0.9)' : 'rgba(46,52,96,0.9)';
      ctx.strokeStyle = isCur ? PALETTE.accent : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = isCur ? 3 : 1.5;
      if (isCur) {
        ctx.shadowColor = 'rgba(255,190,90,0.8)';
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      if (locked) {
        ctx.fillStyle = 'rgba(200,210,240,0.35)';
        ctx.beginPath();
        ctx.roundRect(x + w / 2 - 10, y + h / 2 - 4, 20, 16, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(200,210,240,0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2 - 5, 7, Math.PI, 0);
        ctx.stroke();
      } else {
        text(String(i + 1), x + 22, y + 22, 20, best >= 0 ? PALETTE.accent : PALETTE.text);
        ctx.font = '600 12px "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#dfe9ff';
        ctx.fillText(LEVELS[i].name, x + 40, y + 23);
        if (best >= 0) sparkIcons(x + 18, y + 52, best, LEVELS[i].sparks?.length ?? 0, 7);
        else text('unlit', x + 34, y + 52, 12, 'rgba(223,233,255,0.6)', 'center', '600');
      }
    }
    text('Arrows: choose   ·   Space: play   ·   Esc: title   ·   M: mute', WORLD_W / 2, 574, 15, '#dfe9ff', 'center', '600');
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
