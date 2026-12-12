import { COLS, ENEMIES, MAP_H, MAP_W, ROWS, TILE, type EnemyKind, type TowerKind } from './data';
import type { Enemy, Shot, World } from './sim';
import { blobPath, clamp01, ellipsePath, eyes, inked, lightOf, mix, mouth, rng, shadowOf, silhouette, wobblyRect } from './flash-art';

export type Ctx = CanvasRenderingContext2D;
export { rng };

/** Backing-store scale: the canvas is drawn at 2x so thick outlines stay crisp when the page scales it up. */
export const RES = 2;
export const INK = '#1e1030';
export const CREAM = '#fff3cf';
export const SUN = '#ffcf2e';
export const TANGERINE = '#ff9f1c';
export const RED = '#ff6b3d';
export const SKY = '#4fc3ff';
export const GRAPE = '#8a5cff';
export const PINK = '#ff5fa2';
export const LIME = '#7bd23a';
const BRASS = '#ffb92e';
const WOOD = '#c47a3a';
const STONE = '#c7bbea';
const HALO = '#fff6a8';

/** Per-map ground palettes: dusk on the first map, twilight on the second, moonlit night on the third. */
export const MAP_ART = [
  { grass: '#8fd14f', road: '#f3c27a', water: '#3fb6f0', bush: '#4fb52a', flowers: [PINK, CREAM, SUN] },
  { grass: '#4cc49a', road: '#f0c483', water: '#4f8fff', bush: '#2f9e78', flowers: [SUN, CREAM, '#ff8fc8'] },
  { grass: '#8d86ec', road: '#f4cb8e', water: '#3fd0e8', bush: '#6a5fd6', flowers: [SUN, '#7ff0ff', CREAM] },
];

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * RES);
  c.height = Math.ceil(h * RES);
  const g = c.getContext('2d')!;
  g.scale(RES, RES);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  return [c, g];
}

/** Flat light pool: two stacked translucent discs and a solid lighter rim (no blur, no gradient). */
export function halo(ctx: Ctx, x: number, y: number, r: number, alpha = 1, color = HALO): void {
  if (alpha <= 0 || r <= 0) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.16 * alpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.2 * alpha;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.45 * alpha;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function groundShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ map */

function isBridge(world: World, c: number, r: number): boolean {
  if (world.grid[r]?.[c] !== 1) return false;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => world.grid[r + dr]?.[c + dc] === 2);
}

/** Paints the static ground (grass, river, road, bridges, rocks, bushes) once per map. */
export function paintBackground(world: World): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(MAP_W, MAP_H);
  const { grid } = world;
  const art = MAP_ART[world.mapIndex] ?? MAP_ART[0];
  const rand = rng(world.mapIndex * 977 + 13);

  ctx.fillStyle = art.grass;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  // big soft-free patches of lighter meadow
  ctx.fillStyle = lightOf(art.grass, 0.14);
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.ellipse(rand() * MAP_W, rand() * MAP_H, 40 + rand() * 60, 22 + rand() * 30, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // grass tufts
  ctx.strokeStyle = shadowOf(art.grass, 0.28);
  ctx.lineWidth = 2;
  for (let i = 0; i < 140; i++) {
    const x = rand() * MAP_W;
    const y = rand() * MAP_H;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 4);
    ctx.lineTo(x - 2, y + 1);
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x, y + 1);
    ctx.moveTo(x + 4, y - 4);
    ctx.lineTo(x + 2, y + 1);
    ctx.stroke();
  }

  // river: overlapping rounded cells fuse into one blob with an ink shore
  const water = world.map.water.filter(([c, r]) => grid[r]?.[c] === 2);
  const cellPath = (grow: number) => {
    const p = new Path2D();
    for (const [c, r] of water) p.roundRect(c * TILE - grow, r * TILE - grow, TILE + grow * 2, TILE + grow * 2, 10 + grow);
    return p;
  };
  ctx.fillStyle = shadowOf(art.grass, 0.35);
  ctx.save();
  ctx.translate(0, 4);
  ctx.fill(cellPath(5));
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.fill(cellPath(4));
  ctx.fillStyle = shadowOf(art.water, 0.22);
  ctx.fill(cellPath(1));
  ctx.save();
  ctx.clip(cellPath(1));
  ctx.translate(-2, 4);
  ctx.fillStyle = art.water;
  ctx.fill(cellPath(1));
  ctx.restore();

  // the road: ink silhouette, cel shadow, sandy face; layers span every lane so forks fuse
  const lanePath = new Path2D();
  for (const lane of world.lanes) lane.points.forEach((p, i) => (i ? lanePath.lineTo(p.x, p.y) : lanePath.moveTo(p.x, p.y)));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = shadowOf(art.grass, 0.35);
  ctx.lineWidth = TILE + 10;
  ctx.save();
  ctx.translate(0, 4);
  ctx.stroke(lanePath);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = TILE + 8;
  ctx.stroke(lanePath);
  ctx.strokeStyle = shadowOf(art.road, 0.3);
  ctx.lineWidth = TILE;
  ctx.stroke(lanePath);
  ctx.save();
  ctx.translate(-1.5, -3);
  ctx.strokeStyle = art.road;
  ctx.lineWidth = TILE - 5;
  ctx.stroke(lanePath);
  ctx.restore();

  // pebbles and cart ruts
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 1 || isBridge(world, c, r)) continue;
      for (let i = 0; i < 3; i++) {
        const x = c * TILE + 8 + rand() * (TILE - 16);
        const y = r * TILE + 8 + rand() * (TILE - 16);
        const big = rand() < 0.3;
        ctx.fillStyle = big ? lightOf(art.road, 0.4) : shadowOf(art.road, 0.18);
        ctx.beginPath();
        ctx.ellipse(x, y, big ? 4 : 2.6, big ? 2.6 : 1.8, rand(), 0, Math.PI * 2);
        ctx.fill();
        if (big) {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = shadowOf(art.road, 0.45);
          ctx.stroke();
        }
      }
    }
  }

  // wooden bridges
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!isBridge(world, c, r)) continue;
      const horizontal = grid[r][c - 1] === 1 || grid[r][c + 1] === 1 || grid[r][c - 1] === 4 || grid[r][c + 1] === 4;
      ctx.save();
      ctx.translate(c * TILE + TILE / 2, r * TILE + TILE / 2);
      if (!horizontal) ctx.rotate(Math.PI / 2);
      const deck = wobblyRect(-TILE / 2 - 8, -TILE / 2 + 1, TILE + 16, TILE - 2, 4, 1, c * 31 + r);
      inked(ctx, deck, '#d9904a', { b: { x: -28, y: -19, w: 56, h: 38 }, ink: INK, line: 3, shade: 0.12, gloss: false });
      ctx.strokeStyle = shadowOf('#d9904a', 0.4);
      ctx.lineWidth = 2;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(k * 9, -TILE / 2 + 4);
        ctx.lineTo(k * 9, TILE / 2 - 4);
        ctx.stroke();
      }
      for (const side of [-1, 1]) {
        const rail = wobblyRect(-TILE / 2 - 10, side * (TILE / 2 + 1) - 4, TILE + 20, 8, 4, 0.5, c + r * 7 + side);
        inked(ctx, rail, '#a85f2c', { b: { x: -30, y: side * 21 - 4, w: 60, h: 8 }, ink: INK, line: 3, shade: 0.2, gloss: false });
        for (const px of [-TILE / 2 - 6, TILE / 2 + 6]) {
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(px, side * (TILE / 2 + 1), 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  // cobbled plaza under the Great Lantern
  {
    const { x, y } = world.lantern;
    const plaza = ellipsePath(x, y + 6, 30, 22);
    inked(ctx, plaza, '#e4d6f2', { b: { x: x - 30, y: y - 16, w: 60, h: 44 }, ink: INK, line: 3.5, shade: 0.16, gloss: false });
    ctx.strokeStyle = shadowOf('#e4d6f2', 0.3);
    ctx.lineWidth = 2;
    for (const [dx, dy, rx] of [[-14, 0, 7], [2, -8, 8], [14, 6, 7], [-2, 14, 8], [-18, 14, 5]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + 6 + dy, rx, rx * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // rocks and bushes
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 3) continue;
      const cx = c * TILE + TILE / 2;
      const cy = r * TILE + TILE / 2 + 4;
      groundShadow(ctx, cx + 2, cy + 10, 17, 5);
      if ((c * 7 + r * 3 + world.mapIndex) % 2 === 0) {
        const p = new Path2D();
        p.moveTo(cx - 16, cy + 9);
        p.bezierCurveTo(cx - 19, cy - 4, cx - 10, cy - 15, cx - 1, cy - 14);
        p.bezierCurveTo(cx + 9, cy - 15, cx + 18, cy - 5, cx + 16, cy + 9);
        p.closePath();
        inked(ctx, p, STONE, { b: { x: cx - 18, y: cy - 15, w: 36, h: 24 }, ink: INK, line: 3, shade: 0.2, gloss: false });
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 2, cy - 13);
        ctx.lineTo(cx + 1, cy - 6);
        ctx.lineTo(cx - 2, cy - 1);
        ctx.stroke();
        ctx.fillStyle = lightOf(STONE, 0.6);
        ctx.beginPath();
        ctx.ellipse(cx - 9, cy - 6, 4, 2.2, -0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const p = new Path2D();
        for (const [dx, dy, rr] of [[-9, 2, 9], [9, 2, 9], [0, -6, 11]]) {
          p.moveTo(cx + dx + rr, cy + dy);
          p.arc(cx + dx, cy + dy, rr, 0, Math.PI * 2);
        }
        silhouette(ctx, [p], INK, 1.5);
        inked(ctx, p, art.bush, { b: { x: cx - 18, y: cy - 17, w: 36, h: 28 }, ink: art.bush, line: 0.01, shade: 0.18, gloss: false });
        ctx.fillStyle = RED;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        for (const [dx, dy] of [[-6, -4], [5, -1], [-1, 5]]) {
          ctx.beginPath();
          ctx.arc(cx + dx, cy + dy, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  // little flowers on open grass
  for (let i = 0; i < 60; i++) {
    const c = Math.floor(rand() * COLS);
    const r = Math.floor(rand() * ROWS);
    if (grid[r][c] !== 0) continue;
    const x = c * TILE + 8 + rand() * (TILE - 16);
    const y = r * TILE + 8 + rand() * (TILE - 16);
    const color = art.flowers[Math.floor(rand() * art.flowers.length)];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillStyle = color;
    const p = new Path2D();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      p.moveTo(x + Math.cos(a) * 2.6 + 2.2, y + Math.sin(a) * 2.6);
      p.arc(x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 2.2, 0, Math.PI * 2);
    }
    ctx.stroke(p);
    ctx.fill(p);
    ctx.fillStyle = color === SUN ? RED : SUN;
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // ink pools where the Murk seeps in
  for (const lane of world.lanes) {
    const p = lane.points[0];
    const q = lane.points[1];
    const ex = Math.max(0, Math.min(MAP_W, p.x + (q.x > p.x ? 22 : q.x < p.x ? -22 : 0)));
    const ey = Math.max(0, Math.min(MAP_H, p.y + (q.y > p.y ? 22 : q.y < p.y ? -22 : 0)));
    const pool = new Path2D();
    const pr = rng(Math.round(ex * 3 + ey));
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const rr = 30 * (0.8 + pr() * 0.35);
      const px = ex + Math.cos(a) * rr;
      const py = ey + Math.sin(a) * rr * 0.75;
      if (k) pool.lineTo(px, py);
      else pool.moveTo(px, py);
    }
    pool.closePath();
    ctx.lineWidth = 7;
    ctx.strokeStyle = INK;
    ctx.stroke(pool);
    inked(ctx, pool, '#4a2a9a', { b: { x: ex - 34, y: ey - 26, w: 68, h: 52 }, ink: INK, line: 3, shade: 0.16, gloss: true });
    ctx.fillStyle = '#7b4fe0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    for (const [dx, dy, br] of [[-10, -4, 4], [6, 6, 3], [12, -8, 2.5]]) {
      ctx.beginPath();
      ctx.arc(ex + dx, ey + dy, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  return canvas;
}

/** Buildable-cell guide shown while placing a tower. */
export function paintBuildGrid(world: World): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(MAP_W, MAP_H);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (world.grid[r][c] !== 0) continue;
      for (const [dx, dy] of [[5, 5], [TILE - 5, 5], [5, TILE - 5], [TILE - 5, TILE - 5]]) {
        ctx.beginPath();
        ctx.arc(c * TILE + dx, r * TILE + dy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return canvas;
}

export function drawWater(ctx: Ctx, world: World, time: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (const [c, r] of world.map.water) {
    if (world.grid[r]?.[c] !== 2 || (c * 5 + r * 3) % 3 !== 0) continue;
    const x = c * TILE + 10 + Math.sin(time * 0.8 + c) * 4;
    const y = r * TILE + 18 + Math.sin(time * 1.3 + r * 1.7) * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 5, y - 4, x + 10, y);
    ctx.quadraticCurveTo(x + 15, y + 4, x + 20, y);
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ the Great Lantern */

export type Mood = 'happy' | 'worried' | 'scared' | 'hit' | 'out' | 'cheer';

export interface HeroOpts {
  time: number;
  /** 0..1 how brightly it burns (lives left). */
  strength?: number;
  mood?: Mood;
  lookX?: number;
  lookY?: number;
  blink?: number;
  /** Squash amount (negative squashes, positive stretches). */
  squash?: number;
  /** Raise one mitten in a wave. */
  wave?: boolean;
  halo?: boolean;
}

/** The hero: a round paper lantern with a gold cap, a flame quiff and mitten hands. (x, y) is between its feet; h is its height. */
export function drawGreatLantern(ctx: Ctx, x: number, y: number, h: number, o: HeroOpts): void {
  const u = h / 100;
  const t = o.time;
  const strength = clamp01(o.strength ?? 1);
  const mood = o.mood ?? 'happy';
  const body = mix('#8f6fc0', RED, 0.25 + 0.75 * strength);
  const flameScale = mood === 'out' ? 0 : 0.35 + 0.65 * strength;
  const line = Math.max(2, h * 0.035);
  ctx.save();
  ctx.translate(x, y);
  if (o.halo !== false && flameScale > 0) halo(ctx, 0, -50 * u, h * (0.55 + 0.45 * strength) * (1 + Math.sin(t * 3) * 0.03), 0.6 + 0.4 * strength);
  groundShadow(ctx, 0, 0, 34 * u, 8 * u);
  const sq = o.squash ?? 0;
  ctx.scale(1 / (1 + sq), 1 + sq);

  const parts: { p: Path2D; fill: string; gloss?: boolean; shade?: number }[] = [];
  const feet = [ellipsePath(-15 * u, -5 * u, 12 * u, 7 * u), ellipsePath(15 * u, -5 * u, 12 * u, 7 * u)];
  const bodyP = ellipsePath(0, -44 * u, 38 * u, 33 * u);
  const bottomCap = wobblyRect(-20 * u, -17 * u, 40 * u, 9 * u, 4 * u, 0.4 * u, 4);
  const topCap = new Path2D();
  topCap.moveTo(-22 * u, -72 * u);
  topCap.lineTo(-14 * u, -84 * u);
  topCap.lineTo(14 * u, -84 * u);
  topCap.lineTo(22 * u, -72 * u);
  topCap.closePath();
  const wave = o.wave ? Math.sin(t * 7) * 0.35 : 0;
  const handL = ellipsePath(-42 * u, -38 * u, 9 * u, 8 * u);
  const handR = o.wave ? ellipsePath(41 * u + Math.sin(wave) * 3 * u, -64 * u - Math.cos(wave) * 3 * u, 9 * u, 8 * u, 0.4) : ellipsePath(42 * u, -38 * u, 9 * u, 8 * u);
  const fs = flameScale * (1 + Math.sin(t * 9) * 0.05);
  const flame = new Path2D();
  if (fs > 0) {
    flame.moveTo(-10 * u * fs, -84 * u);
    flame.bezierCurveTo(-14 * u * fs, -96 * u * 1, -4 * u * fs, -100 * u, 0, -84 * u - 30 * u * fs);
    flame.bezierCurveTo(4 * u * fs, -98 * u, 8 * u * fs, -103 * u, 12 * u * fs, -84 * u - 24 * u * fs);
    flame.bezierCurveTo(16 * u * fs, -94 * u, 12 * u * fs, -86 * u, 10 * u * fs, -84 * u);
    flame.closePath();
  }
  parts.push({ p: feet[0], fill: BRASS, gloss: false }, { p: feet[1], fill: BRASS, gloss: false });
  parts.push({ p: handL, fill: BRASS, gloss: false });
  if (fs > 0) parts.push({ p: flame, fill: SUN, gloss: false, shade: 0.18 });
  parts.push({ p: bodyP, fill: body, gloss: true, shade: 0.12 });
  parts.push({ p: topCap, fill: BRASS, gloss: false }, { p: bottomCap, fill: BRASS, gloss: false });
  parts.push({ p: handR, fill: BRASS, gloss: false });
  silhouette(ctx, parts.map((q) => q.p), INK, line);
  for (const q of parts) {
    const b = boundsOf(q.p === bodyP ? [-38, -77, 76, 66] : q.p === flame ? [-14, -116, 28, 32] : q.p === topCap ? [-22, -84, 44, 12] : [-20, -20, 40, 12], u);
    inked(ctx, q.p, q.fill, { b, ink: INK, line: line * 0.8, shade: q.shade ?? 0.16, gloss: q.gloss });
    if (q.p === flame) {
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      ctx.ellipse(0, -84 * u - 9 * u * fs, 4.5 * u * fs, 8 * u * fs, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (q.p === bodyP) {
      // paper ribs
      ctx.save();
      ctx.clip(bodyP);
      ctx.strokeStyle = shadowOf(body, 0.42);
      ctx.lineWidth = line * 0.6;
      for (const rx of [20, 33]) {
        ctx.beginPath();
        ctx.ellipse(0, -44 * u, rx * u, 33 * u, 0, Math.PI * 0.62, Math.PI * 1.38);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, -44 * u, rx * u, 33 * u, 0, -Math.PI * 0.38, Math.PI * 0.38);
        ctx.stroke();
      }
      ctx.restore();
      face(ctx, 0, -48 * u, u, mood, o);
    }
  }
  // tassel
  ctx.strokeStyle = INK;
  ctx.lineWidth = line * 0.8;
  ctx.restore();
}

function boundsOf(b: number[], u: number) {
  return { x: b[0] * u, y: b[1] * u, w: b[2] * u, h: b[3] * u };
}

function face(ctx: Ctx, cx: number, cy: number, u: number, mood: Mood, o: HeroOpts): void {
  const er = 9 * u;
  const lw = Math.max(1.5, 2.6 * u);
  if (mood === 'hit' || mood === 'out') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 1.3;
    for (const side of [-1, 1]) {
      const ex = cx + side * er * 1.1;
      ctx.beginPath();
      if (mood === 'hit') {
        ctx.moveTo(ex - side * 5 * u, cy - 5 * u);
        ctx.lineTo(ex + side * 4 * u, cy);
        ctx.lineTo(ex - side * 5 * u, cy + 5 * u);
      } else {
        ctx.arc(ex, cy, 5 * u, Math.PI * 0.15, Math.PI * 0.85);
      }
      ctx.stroke();
    }
  } else {
    eyes(ctx, cx, cy, er, { lookX: o.lookX ?? 0, lookY: o.lookY ?? 0, blink: o.blink ?? 0, ink: INK, line: lw, pupil: mood === 'scared' ? 0.4 : 0.62 });
    if (mood === 'worried' || mood === 'scared') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * 3 * u, cy - er * 1.6);
        ctx.lineTo(cx + side * 13 * u, cy - er * 1.95);
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = PINK;
  ctx.globalAlpha = 0.45;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 21 * u, cy + 10 * u, 6 * u, 3.5 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const my = cy + 14 * u;
  if (mood === 'happy') mouth(ctx, cx, my, 13 * u, 0.45, INK, lw);
  else if (mood === 'cheer') mouth(ctx, cx, my, 17 * u, 1, INK, lw);
  else if (mood === 'worried' || mood === 'out') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, my + 6 * u, 6 * u, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#5a1430';
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(cx, my + 2 * u, 4.5 * u, 5.5 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ towers */

type Part = { p: Path2D; fill: string; gloss?: boolean; shade?: number; b: { x: number; y: number; w: number; h: number }; after?: () => void };

const bx = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

function rot(p: Path2D, angle: number, tx: number, ty: number): Path2D {
  const out = new Path2D();
  out.addPath(p, new DOMMatrix().translateSelf(tx, ty).rotateSelf((angle * 180) / Math.PI));
  return out;
}

function towerFace(ctx: Ctx, x: number, y: number, r: number, aim: number, blink: number, sleepy = false): void {
  if (sleepy) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + side * r * 0.95, y - r * 0.2, r * 0.7, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    return;
  }
  eyes(ctx, x, y, r, { lookX: Math.cos(aim), lookY: Math.sin(aim), blink, ink: INK, line: 1.6 });
}

const PLINTH = [WOOD, STONE, BRASS];

/** Draws a lantern-tower centred on its tile at (x, y). Used on the map, in the shop and on the title screen. */
export function drawTower(ctx: Ctx, kind: TowerKind, level: number, x: number, y: number, time: number, aim = -Math.PI / 2, flash = 0, seed = 0): void {
  const s = 1 + level * 0.08;
  const blinkPhase = (time * 0.37 + seed * 0.618) % 1;
  const blink = blinkPhase < 0.035 ? 1 : 0;
  const parts: Part[] = [];
  const mat = PLINTH[Math.min(2, level)];
  ctx.save();
  ctx.translate(x, y);
  groundShadow(ctx, 1, 13, 17, 5);
  const plinth = new Path2D();
  plinth.moveTo(-14, 7);
  plinth.lineTo(-14, 12);
  plinth.ellipse(0, 12, 14, 5, 0, Math.PI, 0, true);
  plinth.lineTo(14, 7);
  plinth.ellipse(0, 7, 14, 5, 0, 0, Math.PI, true);
  plinth.closePath();
  const plinthTop = ellipsePath(0, 7, 14, 5);
  parts.push({ p: plinth, fill: shadowOf(mat, 0.2), gloss: false, shade: 0, b: bx(-14, 2, 28, 15) });
  parts.push({
    p: plinthTop, fill: mat, gloss: level === 2, shade: 0, b: bx(-14, 2, 28, 10),
  });

  switch (kind) {
    case 'wick': {
      const dish = ellipsePath(0, 3, 11 * s, 4);
      parts.push({ p: dish, fill: BRASS, gloss: false, shade: 0.2, b: bx(-11, -1, 22, 8) });
      const wax = new Path2D();
      const top = -19 * s;
      wax.moveTo(-8 * s, 3);
      wax.lineTo(-8 * s, top + 2);
      wax.quadraticCurveTo(-4 * s, top - 2, 0, top + 1);
      wax.quadraticCurveTo(4 * s, top + 3, 8 * s, top);
      wax.lineTo(8 * s, 3);
      wax.closePath();
      parts.push({
        p: wax, fill: CREAM, gloss: true, shade: 0.18, b: bx(-8 * s, top, 16 * s, 22 * s),
        after: () => {
          ctx.fillStyle = lightOf(CREAM, 0.6);
          ctx.strokeStyle = shadowOf(CREAM, 0.35);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(-4 * s, top + 6, 2.2, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          towerFace(ctx, 0.5, top + 13 * s, 3.4, aim, blink);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, top + 1);
          ctx.lineTo(0, top - 4);
          ctx.stroke();
        },
      });
      const f = (1 + Math.sin(time * 14 + seed) * 0.1) * (1 + flash * 2.5) * (1 + level * 0.12);
      const flame = new Path2D();
      const fy = top - 4;
      flame.moveTo(-4.5 * f, fy);
      flame.bezierCurveTo(-6 * f, fy - 6 * f, -1 * f, fy - 9 * f, 0, fy - 14 * f);
      flame.bezierCurveTo(1 * f, fy - 9 * f, 6 * f, fy - 6 * f, 4.5 * f, fy);
      flame.quadraticCurveTo(0, fy + 3 * f, -4.5 * f, fy);
      flame.closePath();
      halo(ctx, 0, fy - 6, 12 + level * 3 + flash * 30, 1);
      parts.push({
        p: flame, fill: SUN, gloss: false, shade: 0.2, b: bx(-5 * f, fy - 14 * f, 10 * f, 16 * f),
        after: () => {
          ctx.fillStyle = CREAM;
          ctx.beginPath();
          ctx.ellipse(0, fy - 3 * f, 1.8 * f, 3.2 * f, 0, 0, Math.PI * 2);
          ctx.fill();
        },
      });
      break;
    }
    case 'firefly': {
      const jar = wobblyRect(-11 * s, -21 * s, 22 * s, 26 * s, 8, 0.5, 9);
      const lid = wobblyRect(-8.5 * s, -27 * s, 17 * s, 7 * s, 2.5, 0.4, 3);
      parts.push({
        p: jar, fill: '#c6f6ea', gloss: true, shade: 0.14, b: bx(-11 * s, -21 * s, 22 * s, 26 * s),
        after: () => {
          ctx.save();
          ctx.clip(jar);
          const n = 3 + level * 2;
          for (let i = 0; i < n; i++) {
            const a = time * (2 + (i % 3)) + i * 2.1;
            const fx = Math.cos(a) * 6 * s;
            const fy = -13 * s + Math.sin(a * 1.3) * 5 * s;
            ctx.fillStyle = i % 2 ? '#eaff6b' : LIME;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(fx, fy, 2.2 + flash * 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
          towerFace(ctx, 0, -2 * s, 3.4, aim, blink);
        },
      });
      parts.push({
        p: lid, fill: WOOD, gloss: false, shade: 0.2, b: bx(-8.5 * s, -27 * s, 17 * s, 7 * s),
        after: () => {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-9 * s, -19.5 * s);
          ctx.lineTo(9 * s, -19.5 * s);
          ctx.stroke();
        },
      });
      break;
    }
    case 'bell': {
      const posts = new Path2D();
      posts.roundRect(-13 * s, -22 * s, 5, 30 * s, 2);
      posts.roundRect(8 * s, -22 * s, 5, 30 * s, 2);
      parts.push({ p: posts, fill: WOOD, gloss: false, shade: 0.25, b: bx(-13 * s, -22 * s, 26 * s, 30 * s) });
      const swing = Math.sin(time * 5 + seed) * 0.06 + Math.sin(time * 30) * flash * 1.5;
      const bell = new Path2D();
      bell.moveTo(-3, 0);
      bell.quadraticCurveTo(-9 * s, 2, -9 * s, 11 * s);
      bell.lineTo(-11 * s, 15 * s);
      bell.lineTo(11 * s, 15 * s);
      bell.lineTo(9 * s, 11 * s);
      bell.quadraticCurveTo(9 * s, 2, 3, 0);
      bell.closePath();
      const hang = -19 * s;
      const bellP = rot(bell, swing, 0, hang);
      const clapper = rot(ellipsePath(0, 16 * s, 3, 3), swing * 1.6, 0, hang);
      parts.push({ p: clapper, fill: BRASS, gloss: false, shade: 0.2, b: bx(-3, hang + 13 * s, 6, 6) });
      parts.push({
        p: bellP, fill: SKY, gloss: true, shade: 0.16, b: bx(-11 * s, hang, 22 * s, 15 * s),
        after: () => {
          ctx.save();
          ctx.translate(0, hang);
          ctx.rotate(swing);
          towerFace(ctx, 0, 8 * s, 3.2, aim, blink, flash <= 0.02);
          ctx.restore();
        },
      });
      const roof = new Path2D();
      roof.moveTo(-17 * s, -19 * s);
      roof.quadraticCurveTo(-6 * s, -24 * s, 0, -33 * s);
      roof.quadraticCurveTo(6 * s, -24 * s, 17 * s, -19 * s);
      roof.closePath();
      parts.push({ p: roof, fill: RED, gloss: false, shade: 0.2, b: bx(-17 * s, -33 * s, 34 * s, 14 * s) });
      break;
    }
    case 'kite': {
      const frame = new Path2D();
      frame.moveTo(-11, 7);
      frame.lineTo(-2, -10);
      frame.lineTo(2, -10);
      frame.lineTo(11, 7);
      frame.lineTo(7, 7);
      frame.lineTo(0, -4);
      frame.lineTo(-7, 7);
      frame.closePath();
      parts.push({ p: frame, fill: WOOD, gloss: false, shade: 0.15, b: bx(-11, -10, 22, 17) });
      const kite = new Path2D();
      kite.moveTo(0, -14 * s);
      kite.lineTo(10 * s, -1);
      kite.lineTo(0, 11 * s);
      kite.lineTo(-10 * s, -1);
      kite.closePath();
      const ky = -17 * s;
      const ang = aim + Math.PI / 2;
      const kp = rot(kite, ang, 0, ky);
      parts.push({
        p: kp, fill: level >= 2 ? RED : TANGERINE, gloss: true, shade: 0.16, b: bx(-10 * s, ky - 14 * s, 20 * s, 25 * s),
        after: () => {
          ctx.save();
          ctx.translate(0, ky);
          ctx.rotate(ang);
          ctx.strokeStyle = shadowOf(TANGERINE, 0.5);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -12 * s);
          ctx.lineTo(0, 9 * s);
          ctx.moveTo(-8 * s, -1);
          ctx.lineTo(8 * s, -1);
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 11 * s);
          const wv = Math.sin(time * 8 + seed) * 3;
          ctx.bezierCurveTo(wv + 5, 16 * s, -wv - 5, 19 * s, wv, 24 * s);
          ctx.stroke();
          for (const k of [16, 22]) {
            ctx.fillStyle = PINK;
            ctx.beginPath();
            ctx.moveTo(-4, k * s - 2.5);
            ctx.lineTo(4, k * s + 2.5);
            ctx.lineTo(4, k * s - 2.5);
            ctx.lineTo(-4, k * s + 2.5);
            ctx.closePath();
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          ctx.restore();
          towerFace(ctx, 0, ky, 3.2, aim, blink);
        },
      });
      break;
    }
    case 'prism': {
      const stand = new Path2D();
      stand.moveTo(-9, 7);
      stand.lineTo(-6, 0);
      stand.lineTo(6, 0);
      stand.lineTo(9, 7);
      stand.closePath();
      parts.push({ p: stand, fill: BRASS, gloss: false, shade: 0.2, b: bx(-9, 0, 18, 7) });
      const gem = new Path2D();
      const top = -34 * s;
      gem.moveTo(0, 3);
      gem.lineTo(-10 * s, -6 * s);
      gem.lineTo(-9 * s, -22 * s);
      gem.lineTo(0, top);
      gem.lineTo(9 * s, -22 * s);
      gem.lineTo(10 * s, -6 * s);
      gem.closePath();
      const base = level >= 2 ? PINK : '#b07cff';
      parts.push({
        p: gem, fill: base, gloss: false, shade: 0, b: bx(-10 * s, top, 20 * s, 37 * s),
        after: () => {
          ctx.save();
          ctx.clip(gem);
          ctx.fillStyle = shadowOf(base, 0.3);
          ctx.beginPath();
          ctx.moveTo(0, top);
          ctx.lineTo(12 * s, -22 * s);
          ctx.lineTo(12 * s, 4);
          ctx.lineTo(0, 4);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = lightOf(base, 0.5);
          ctx.beginPath();
          ctx.moveTo(-6 * s, -24 * s);
          ctx.lineTo(-1 * s, top + 4);
          ctx.lineTo(-3 * s, -20 * s);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-9 * s, -22 * s);
          ctx.lineTo(0, -19 * s);
          ctx.lineTo(9 * s, -22 * s);
          ctx.stroke();
          towerFace(ctx, 0, -10 * s, 3.3, aim, blink);
          if (flash > 0) sparkle(ctx, 0, top, 6 + flash * 40);
        },
      });
      break;
    }
    case 'sunstone': {
      const ob = new Path2D();
      ob.moveTo(-10 * s, 7);
      ob.lineTo(-6 * s, -20 * s);
      ob.lineTo(6 * s, -20 * s);
      ob.lineTo(10 * s, 7);
      ob.closePath();
      parts.push({
        p: ob, fill: STONE, gloss: false, shade: 0.2, b: bx(-10 * s, -20 * s, 20 * s, 27 * s),
        after: () => {
          ctx.strokeStyle = shadowOf(STONE, 0.4);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-8 * s, -6 * s);
          ctx.lineTo(8 * s, -6 * s);
          ctx.moveTo(-1, -6 * s);
          ctx.lineTo(-1, 6);
          ctx.stroke();
        },
      });
      const cy = -29 * s;
      const pulse = 1 + Math.sin(time * 2.5 + seed) * 0.04 + flash * 1.5;
      const r = 9 * s * pulse;
      const rays = new Path2D();
      const n = 8;
      const spin = time * 0.6;
      for (let i = 0; i < n; i++) {
        const a = spin + (i / n) * Math.PI * 2;
        rays.moveTo(Math.cos(a - 0.22) * r * 0.9, cy + Math.sin(a - 0.22) * r * 0.9);
        rays.lineTo(Math.cos(a) * r * 1.55, cy + Math.sin(a) * r * 1.55);
        rays.lineTo(Math.cos(a + 0.22) * r * 0.9, cy + Math.sin(a + 0.22) * r * 0.9);
        rays.closePath();
      }
      halo(ctx, 0, cy, 18 + level * 3 + flash * 40, 1);
      parts.push({ p: rays, fill: TANGERINE, gloss: false, shade: 0, b: bx(-r * 1.6, cy - r * 1.6, r * 3.2, r * 3.2) });
      parts.push({
        p: ellipsePath(0, cy, r, r), fill: SUN, gloss: true, shade: 0.16, b: bx(-r, cy - r, r * 2, r * 2),
        after: () => towerFace(ctx, 0, cy + 1, 3.3, aim, blink),
      });
      break;
    }
  }
  silhouette(ctx, parts.map((q) => q.p), INK, 1.7);
  for (const q of parts) {
    inked(ctx, q.p, q.fill, { b: q.b, ink: INK, line: 1.8, shade: q.shade ?? 0.16, gloss: q.gloss });
    q.after?.();
  }
  if (level > 0) {
    for (let i = 0; i < level; i++) miniStar(ctx, (i - (level - 1) / 2) * 9, 12, 4);
  }
  ctx.restore();
}

function miniStar(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.fillStyle = SUN;
  ctx.fill();
  ctx.stroke();
}

/** Four-point white twinkle with an ink outline. */
export function sparkle(ctx: Ctx, x: number, y: number, r: number, fill = '#ffffff'): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.3 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

/* ------------------------------------------------------------------ the Murk */

const MURK: Record<EnemyKind, string> = {
  smudge: '#7b4fe0',
  skitter: '#e0489a',
  hulk: '#4f45c4',
  moth: '#9a6cff',
  blotch: '#5a2fb8',
  droplet: '#a57bff',
  warden: '#4b2fae',
  matron: '#6a2fc0',
};

/** Visual size multiplier over the sim radius (hitboxes are unchanged; sprites just read bigger). */
const ART_SCALE: Record<EnemyKind, number> = { smudge: 1.25, skitter: 1.3, hulk: 1.15, moth: 1.2, blotch: 1.2, droplet: 1.35, warden: 1.1, matron: 1.05 };

function angryBrows(ctx: Ctx, cx: number, cy: number, er: number, lw: number): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * er * 0.25, cy - er * 1.15);
    ctx.lineTo(cx + side * er * 1.9, cy - er * 1.75);
    ctx.stroke();
  }
}

function toothyGrin(ctx: Ctx, cx: number, cy: number, w: number, lw: number): void {
  const p = new Path2D();
  p.moveTo(cx - w / 2, cy);
  p.quadraticCurveTo(cx, cy + w * 0.2, cx + w / 2, cy);
  p.quadraticCurveTo(cx, cy + w * 0.7, cx - w / 2, cy);
  p.closePath();
  ctx.fillStyle = '#2a0f3a';
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    const tx = cx - w / 2 + (i + 0.5) * (w / 4);
    ctx.beginPath();
    ctx.moveTo(tx - w / 10, cy);
    ctx.lineTo(tx, cy + w * 0.2);
    ctx.lineTo(tx + w / 10, cy);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.stroke(p);
}

/** Draws one creature's body and face at the origin (no legs/wings). */
function drawMurkBody(ctx: Ctx, kind: EnemyKind, r: number, lookX: number, lookY: number, flash: boolean, blink: number): void {
  const base = flash ? lightOf(MURK[kind], 0.72) : MURK[kind];
  const sil = (parts: Path2D[], line: number) => silhouette(ctx, parts, INK, line);
  const L = Math.max(1.6, r * 0.13);
  const ink = (p: Path2D, fill: string, b: { x: number; y: number; w: number; h: number }, gloss = true, shade = 0.16) => inked(ctx, p, fill, { b, ink: INK, line: L, shade, gloss });
  const look = { lookX, lookY, blink, ink: INK, line: Math.max(1.4, r * 0.08) };
  switch (kind) {
    case 'smudge':
    case 'blotch': {
      const w = r * 2.3;
      const body = blobPath(0, 0, w, r * 2.1, 0.2);
      const drips = new Path2D();
      drips.addPath(ellipsePath(-r * 0.55, r * 0.95, r * 0.28, r * 0.36));
      drips.addPath(ellipsePath(r * 0.5, r * 1.0, r * 0.22, r * 0.3));
      sil([body, drips], L);
      ink(drips, base, bx(-r, r * 0.6, r * 2, r * 0.8), false);
      ink(body, base, bx(-w / 2, -r * 1.05, w, r * 2.1));
      if (kind === 'blotch') {
        ctx.fillStyle = lightOf(base, 0.3);
        for (const [dx, dy, sr] of [[-0.55, 0.45, 0.22], [0.6, 0.35, 0.16], [0.45, -0.65, 0.13]]) {
          ctx.beginPath();
          ctx.arc(dx * r, dy * r, sr * r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const er = r * 0.36;
      eyes(ctx, lookX * r * 0.15, -r * 0.18, er, look);
      angryBrows(ctx, lookX * r * 0.15, -r * 0.18, er, L * 0.9);
      if (kind === 'blotch') toothyGrin(ctx, lookX * r * 0.15, r * 0.4, r * 0.7, L * 0.7);
      break;
    }
    case 'droplet': {
      const p = new Path2D();
      p.moveTo(0, -r * 1.5);
      p.bezierCurveTo(r * 0.4, -r * 0.8, r * 1.1, -r * 0.2, r * 1.1, r * 0.35);
      p.bezierCurveTo(r * 1.1, r * 1.0, r * 0.6, r * 1.15, 0, r * 1.15);
      p.bezierCurveTo(-r * 0.6, r * 1.15, -r * 1.1, r * 1.0, -r * 1.1, r * 0.35);
      p.bezierCurveTo(-r * 1.1, -r * 0.2, -r * 0.4, -r * 0.8, 0, -r * 1.5);
      p.closePath();
      sil([p], L);
      ink(p, base, bx(-r * 1.1, -r * 1.5, r * 2.2, r * 2.65));
      eyes(ctx, lookX * r * 0.15, r * 0.25, r * 0.42, look);
      break;
    }
    case 'skitter': {
      const body = ellipsePath(0, 0, r * 1.3, r * 1.1);
      sil([body], L);
      ink(body, base, bx(-r * 1.3, -r * 1.1, r * 2.6, r * 2.2));
      eyes(ctx, lookX * r * 0.2, -r * 0.1, r * 0.5, look);
      angryBrows(ctx, lookX * r * 0.2, -r * 0.1, r * 0.5, L * 0.8);
      break;
    }
    case 'hulk': {
      const body = blobPath(0, r * 0.05, r * 2.3, r * 2.1, 0.16);
      const helm = new Path2D();
      helm.moveTo(-r * 1.08, -r * 0.08);
      helm.bezierCurveTo(-r * 1.1, -r * 1.25, r * 1.1, -r * 1.25, r * 1.08, -r * 0.08);
      helm.closePath();
      const plate = wobblyRect(-r * 0.9, r * 0.45, r * 1.8, r * 0.45, r * 0.15, 0.3, 5);
      sil([body, helm], L);
      ink(body, base, bx(-r * 1.15, -r, r * 2.3, r * 2.1));
      const steel = flash ? '#ffffff' : '#b8c4e0';
      ink(plate, steel, bx(-r * 0.9, r * 0.45, r * 1.8, r * 0.45), false, 0.25);
      eyes(ctx, lookX * r * 0.12, r * 0.12, r * 0.3, look);
      ink(helm, steel, bx(-r * 1.1, -r * 1.05, r * 2.2, r * 1.0), true, 0.18);
      ctx.fillStyle = INK;
      for (const dx of [-0.65, 0, 0.65]) {
        ctx.beginPath();
        ctx.arc(dx * r, -r * 0.32, Math.max(1.2, r * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
      for (const dx of [-0.6, 0, 0.6]) {
        ctx.beginPath();
        ctx.arc(dx * r, r * 0.67, Math.max(1.1, r * 0.06), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'moth': {
      const body = ellipsePath(0, r * 0.2, r * 0.75, r * 1.05);
      sil([body], L);
      ctx.strokeStyle = INK;
      ctx.lineWidth = L;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.25, -r * 0.7);
        ctx.quadraticCurveTo(side * r * 0.5, -r * 1.6, side * r * 1.0, -r * 1.5);
        ctx.stroke();
        ctx.fillStyle = SUN;
        ctx.beginPath();
        ctx.arc(side * r * 1.0, -r * 1.5, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ink(body, base, bx(-r * 0.75, -r * 0.85, r * 1.5, r * 2.1));
      ctx.strokeStyle = shadowOf(base, 0.4);
      ctx.lineWidth = L * 0.7;
      for (const k of [0.55, 0.85]) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, r * k);
        ctx.quadraticCurveTo(0, r * (k + 0.15), r * 0.55, r * k);
        ctx.stroke();
      }
      eyes(ctx, lookX * r * 0.1, -r * 0.2, r * 0.42, look);
      break;
    }
    case 'warden': {
      const body = blobPath(0, r * 0.15, r * 2.3, r * 1.95, 0.18);
      const hat = new Path2D();
      hat.moveTo(-r * 0.7, -r * 0.6);
      hat.quadraticCurveTo(-r * 0.3, -r * 1.3, r * 0.15, -r * 2.0);
      hat.quadraticCurveTo(r * 0.3, -r * 1.2, r * 0.7, -r * 0.6);
      hat.closePath();
      const brim = ellipsePath(0, -r * 0.62, r * 0.95, r * 0.2);
      const knob = ellipsePath(r * 0.15, -r * 2.05, r * 0.14, r * 0.14);
      sil([body, hat, brim, knob], L);
      ink(body, base, bx(-r * 1.15, -r * 0.8, r * 2.3, r * 1.95));
      const brass = flash ? '#ffffff' : '#e8a13a';
      ink(hat, brass, bx(-r * 0.7, -r * 2, r * 1.4, r * 1.4), true);
      ink(brim, brass, bx(-r * 0.95, -r * 0.82, r * 1.9, r * 0.4), false);
      ink(knob, brass, bx(0, -r * 2.2, r * 0.3, r * 0.3), false);
      eyes(ctx, lookX * r * 0.12, -r * 0.05, r * 0.3, { ...look, pupil: 0.55 });
      angryBrows(ctx, lookX * r * 0.12, -r * 0.05, r * 0.3, L * 0.9);
      toothyGrin(ctx, lookX * r * 0.12, r * 0.45, r * 0.85, L * 0.8);
      break;
    }
    case 'matron': {
      const bottle = wobblyRect(-r * 1.0, -r * 0.25, r * 2.0, r * 1.3, r * 0.3, r * 0.02, 8);
      const neck = wobblyRect(-r * 0.55, -r * 0.55, r * 1.1, r * 0.4, r * 0.1, 0, 2);
      const inkTop = new Path2D();
      inkTop.moveTo(-r * 0.95, -r * 0.45);
      inkTop.bezierCurveTo(-r * 1.25, -r * 1.3, -r * 0.4, -r * 1.55, 0, -r * 1.35);
      inkTop.bezierCurveTo(r * 0.45, -r * 1.6, r * 1.3, -r * 1.25, r * 0.95, -r * 0.45);
      inkTop.quadraticCurveTo(r * 0.8, -r * 0.05, r * 0.7, -r * 0.45);
      inkTop.quadraticCurveTo(r * 0.3, -r * 0.2, 0, -r * 0.45);
      inkTop.quadraticCurveTo(-r * 0.3, r * 0.15, -r * 0.55, -r * 0.45);
      inkTop.quadraticCurveTo(-r * 0.75, -r * 0.2, -r * 0.95, -r * 0.45);
      inkTop.closePath();
      const crown = new Path2D();
      crown.moveTo(-r * 0.45, -r * 1.35);
      crown.lineTo(-r * 0.5, -r * 1.8);
      crown.lineTo(-r * 0.2, -r * 1.55);
      crown.lineTo(0, -r * 1.9);
      crown.lineTo(r * 0.2, -r * 1.55);
      crown.lineTo(r * 0.5, -r * 1.8);
      crown.lineTo(r * 0.45, -r * 1.35);
      crown.closePath();
      sil([bottle, neck, inkTop, crown], L);
      const glass = flash ? '#ffffff' : '#3f5fd0';
      ink(bottle, glass, bx(-r, -r * 0.25, r * 2, r * 1.3), true);
      ink(neck, glass, bx(-r * 0.55, -r * 0.55, r * 1.1, r * 0.4), false);
      const label = wobblyRect(-r * 0.6, r * 0.2, r * 1.2, r * 0.6, r * 0.08, 0.5, 4);
      ink(label, CREAM, bx(-r * 0.6, r * 0.2, r * 1.2, r * 0.6), false, 0.12);
      ctx.strokeStyle = shadowOf(CREAM, 0.35);
      ctx.lineWidth = L * 0.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, r * 0.4);
      ctx.lineTo(r * 0.4, r * 0.4);
      ctx.moveTo(-r * 0.4, r * 0.58);
      ctx.lineTo(r * 0.2, r * 0.58);
      ctx.stroke();
      ink(crown, flash ? '#ffffff' : SUN, bx(-r * 0.5, -r * 1.9, r, r * 0.55), false);
      ink(inkTop, base, bx(-r * 1.1, -r * 1.55, r * 2.2, r * 1.3), true);
      eyes(ctx, lookX * r * 0.1, -r * 0.95, r * 0.24, { ...look, pupil: 0.55 });
      angryBrows(ctx, lookX * r * 0.1, -r * 0.95, r * 0.24, L * 0.8);
      toothyGrin(ctx, lookX * r * 0.1, -r * 0.62, r * 0.6, L * 0.6);
      break;
    }
  }
}

const spriteCache = new Map<string, { c: HTMLCanvasElement; size: number }>();

function murkSprite(kind: EnemyKind, lx: number, ly: number, flash: boolean, blink: number): { c: HTMLCanvasElement; size: number } {
  const key = `${kind}|${lx}|${ly}|${flash ? 1 : 0}|${blink}`;
  let s = spriteCache.get(key);
  if (s) return s;
  const r = ENEMIES[kind].radius * ART_SCALE[kind];
  const size = Math.ceil(r * 4.6 + 16);
  const [c, g] = makeCanvas(size, size);
  g.translate(size / 2, size / 2);
  drawMurkBody(g, kind, r, lx, ly, flash, blink);
  s = { c, size };
  spriteCache.set(key, s);
  return s;
}

/** Draws one creature at the origin (caller translates). wobble drives the walk cycle; angle is the heading. */
export function drawEnemyShape(ctx: Ctx, kind: EnemyKind, wobble: number, angle: number, hitFlash = 0, blink = 0, live = false): void {
  const def = ENEMIES[kind];
  const r = def.radius * ART_SCALE[kind];
  const lx = Math.round(Math.cos(angle));
  const ly = Math.round(Math.sin(angle));
  const flash = hitFlash > 0;
  if (!def.flying) groundShadow(ctx, 0, r * 0.95, r * 1.05, r * 0.3);
  if (kind === 'skitter') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const kick = Math.sin(wobble * 1.5 + i * 2 + (side > 0 ? 1.5 : 0)) * 3;
        ctx.beginPath();
        ctx.moveTo(side * r * 0.6, r * 0.1 + (i - 1) * 2);
        ctx.quadraticCurveTo(side * r * 1.3, -r * 0.3 + (i - 1) * 3, side * r * 1.5 + kick, r * 0.8 + (i - 1) * 2.5);
        ctx.stroke();
      }
    }
  }
  if (kind === 'moth') {
    const flap = 0.45 + Math.abs(Math.sin(wobble * 2.2)) * 0.55;
    const wing = flash ? '#ffffff' : '#f0c4ff';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);
      const up = ellipsePath(r * 0.95, -r * 0.35, r * 0.9, r * 0.7, -0.5);
      const lo = ellipsePath(r * 0.75, r * 0.55, r * 0.55, r * 0.45, 0.4);
      silhouette(ctx, [up, lo], INK, 1.4);
      inked(ctx, lo, wing, { b: bx(r * 0.2, r * 0.1, r * 1.1, r * 0.9), ink: INK, line: 1.6, shade: 0.2, gloss: false });
      inked(ctx, up, wing, { b: bx(r * 0.05, -r * 1.05, r * 1.8, r * 1.4), ink: INK, line: 1.6, shade: 0.2, gloss: false });
      ctx.fillStyle = SUN;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(r * 1.1, -r * 0.4, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  if (live) {
    drawMurkBody(ctx, kind, r, Math.cos(angle), Math.sin(angle), flash, blink);
    return;
  }
  const s = murkSprite(kind, lx, ly, flash, blink);
  ctx.drawImage(s.c, -s.size / 2, -s.size / 2, s.size, s.size);
}

export function drawEnemy(ctx: Ctx, e: Enemy, time = 0): void {
  const def = ENEMIES[e.kind];
  const lift = def.flying ? -12 + Math.sin(e.wobble) * 2.5 : -Math.abs(Math.sin(e.wobble)) * 2.5;
  const step = def.flying ? 0 : Math.sin(e.wobble * 2) * 0.07;
  const blink = (time * 0.3 + e.id * 0.137) % 1 < 0.03 ? 1 : 0;
  const r = def.radius * ART_SCALE[e.kind];
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.slowFactor < 1) {
    ctx.save();
    ctx.fillStyle = SKY;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.95, r * 1.3, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.translate(0, lift);
  const foot = r;
  ctx.translate(0, foot);
  ctx.scale(1 - step, 1 + step);
  ctx.translate(0, -foot);
  drawEnemyShape(ctx, e.kind, e.wobble, e.angle, e.hitFlash, blink);
  ctx.restore();
  if (e.hp < e.maxHp) {
    const w = def.boss ? 52 : Math.max(20, r * 2);
    const h = def.boss ? 8 : 6;
    const x = e.x - w / 2;
    const y = e.y + lift - r * (def.boss ? 2.2 : 1.5) - 8;
    const k = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 4);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 2.5);
    ctx.fill();
    ctx.fillStyle = k > 0.5 ? LIME : k > 0.25 ? SUN : RED;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(2, w * k), h, 2.5);
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ shots and effects */

export function drawShot(ctx: Ctx, s: Shot, time: number): void {
  if (s.kind === 'bolt') {
    const a = Math.atan2(s.ty - s.sy, s.tx - s.sx);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(a);
    const p = new Path2D();
    p.moveTo(7, 0);
    p.bezierCurveTo(6, -5, -4, -5, -14, 0);
    p.bezierCurveTo(-4, 5, 6, 5, 7, 0);
    p.closePath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.fillStyle = SUN;
    ctx.fill(p);
    ctx.stroke(p);
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.ellipse(2, -0.5, 3, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  const k = s.t / s.dur;
  const lift = Math.sin(k * Math.PI) * 50;
  ctx.save();
  groundShadow(ctx, s.x, s.y, 6, 2.5);
  ctx.translate(s.x, s.y - lift);
  ctx.rotate(Math.sin(time * 12) * 0.3);
  const kite = new Path2D();
  kite.moveTo(0, -8);
  kite.lineTo(6, -1);
  kite.lineTo(0, 7);
  kite.lineTo(-6, -1);
  kite.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.quadraticCurveTo(5, 11, 0, 15);
  ctx.stroke();
  inked(ctx, kite, TANGERINE, { b: bx(-6, -8, 12, 15), ink: INK, line: 2, shade: 0.2, gloss: false });
  ctx.fillStyle = SUN;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  const fl = new Path2D();
  fl.moveTo(-3, -7);
  fl.quadraticCurveTo(0, -16 - Math.sin(time * 30) * 2, 3, -7);
  fl.closePath();
  ctx.fill(fl);
  ctx.stroke(fl);
  ctx.restore();
}

export interface FxEffect {
  kind: 'prism' | 'sunstone' | 'firefly' | 'pulse' | 'splash';
  points: { x: number; y: number }[];
  r: number;
  life: number;
  max: number;
}

function beamPath(points: { x: number; y: number }[]): Path2D {
  const p = new Path2D();
  points.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)));
  return p;
}

export function drawEffect(ctx: Ctx, e: FxEffect): void {
  const k = 1 - e.life / e.max;
  const t = e.life / e.max;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (e.kind) {
    case 'pulse': {
      const p = e.points[0];
      const rr = e.r * (0.25 + 0.75 * Math.min(1, t * 1.6));
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = SKY;
      ctx.globalAlpha *= 0.22;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#bfeaff';
      ctx.stroke();
      break;
    }
    case 'splash': {
      const p = e.points[0];
      const pop = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75 * 0.35;
      const rr = e.r * 0.8 * pop;
      const boom = new Path2D();
      const n = 9;
      for (let i = 0; i <= n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2 + e.r;
        const q = i % 2 ? rr * 0.62 : rr;
        if (i) boom.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q * 0.8);
        else boom.moveTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q * 0.8);
      }
      boom.closePath();
      ctx.globalAlpha = Math.min(1, k * 2.5);
      inked(ctx, boom, TANGERINE, { b: bx(p.x - rr, p.y - rr, rr * 2, rr * 2), ink: INK, line: 3, shade: 0.18, gloss: false });
      ctx.fillStyle = SUN;
      ctx.beginPath();
      ctx.ellipse(p.x - rr * 0.1, p.y - rr * 0.1, rr * 0.38, rr * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'firefly': {
      const [a, b] = e.points;
      const mid = { x: (a.x + b.x) / 2 + (b.y - a.y) * 0.15, y: (a.y + b.y) / 2 - (b.x - a.x) * 0.15 };
      const p = new Path2D();
      p.moveTo(a.x, a.y);
      p.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = INK;
      ctx.stroke(p);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#eaff6b';
      ctx.stroke(p);
      break;
    }
    case 'prism':
    case 'sunstone': {
      const sun = e.kind === 'sunstone';
      const p = beamPath(e.points);
      const w = sun ? 10 * (0.4 + k * 0.8) : 6 * (0.5 + k * 0.6);
      ctx.lineWidth = w + 5;
      ctx.strokeStyle = INK;
      ctx.stroke(p);
      ctx.lineWidth = w;
      ctx.strokeStyle = sun ? SUN : '#d7a6ff';
      ctx.stroke(p);
      ctx.lineWidth = Math.max(1.5, w * 0.35);
      ctx.strokeStyle = sun ? '#ffffff' : '#ffe1ff';
      ctx.stroke(p);
      for (const q of e.points.slice(1)) sparkle(ctx, q.x, q.y, (sun ? 14 : 9) * (0.5 + k * 0.6), sun ? CREAM : '#ffd1ff');
      break;
    }
  }
  ctx.restore();
}
