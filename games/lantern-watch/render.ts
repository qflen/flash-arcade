import { COLS, ENEMIES, MAP_H, MAP_W, ROWS, TILE, type EnemyKind, type TowerKind } from './data';
import type { Enemy, World } from './sim';
import { INK, blobPts, brushLine, dabs, gradFill, ink, light, makeCanvas, mix, pathOf, rgba, rng, rough, speckle, wash, type Ctx, type Pt } from './paint';

export { rng };
export type { Ctx };

export const LANTERN = '#ffcf5a';
export const HALO = '#ffe9a8';

/** Things on the painted map that animate or react: lit windows, cats, the scarecrow. */
export interface MapArt {
  canvas: HTMLCanvasElement;
  windows: { x: number; y: number; w: number; h: number; delay: number }[];
  cats: { x: number; y: number; flip: number; seed: number }[];
  scarecrow: { x: number; y: number } | null;
}

export interface Palette {
  g1: string;
  g2: string;
  hi: string;
  lo: string;
  tuft: string;
}

export const PALETTES: Palette[] = [
  { g1: '#5b8049', g2: '#3f5a3a', hi: '#7a9a52', lo: '#2f4a30', tuft: '#8aa85a' },
  { g1: '#527a52', g2: '#3a5640', hi: '#6e9460', lo: '#2a4434', tuft: '#7c9e6a' },
  { g1: '#65804a', g2: '#46603a', hi: '#86a056', lo: '#33492c', tuft: '#98b062' },
];

type Prop = 'cottage' | 'hay' | 'well' | 'cart' | 'scarecrow';
const PROPS: Prop[][] = [
  ['cottage', 'well', 'hay', 'cottage', 'scarecrow'],
  ['cottage', 'hay', 'cottage', 'scarecrow', 'cottage', 'cart', 'cottage'],
  ['cottage', 'cottage', 'scarecrow', 'cart', 'hay'],
];

// ---------------------------------------------------------------- props

export function shadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.32): void {
  ctx.fillStyle = 'rgba(20,14,30,' + a + ')';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function tree(ctx: Ctx, x: number, y: number, r: number, seed: number, pal: Palette): void {
  const R = rng(seed);
  shadow(ctx, x + r * 0.35, y + r * 0.55, r * 1.05, r * 0.5, 0.35);
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(x - 2, y, 4, r * 0.5);
  const lumps: [number, number, number][] = [];
  for (let i = 0; i < 5; i++) lumps.push([x + (R() - 0.5) * r * 0.9, y - r * 0.2 + (R() - 0.5) * r * 0.7, r * (0.45 + R() * 0.3)]);
  for (const [lx, ly, lr] of lumps) {
    const p = pathOf(blobPts(lx, ly, lr, lr * 0.9, seed + lx, 0.16, 16));
    gradFill(ctx, p, mix(pal.lo, '#000000', 0.15), mix(pal.lo, '#000000', 0.45), lx - lr, ly - lr, lx + lr, ly + lr);
  }
  for (const [lx, ly, lr] of lumps) {
    const p = pathOf(blobPts(lx - lr * 0.2, ly - lr * 0.25, lr * 0.65, lr * 0.55, seed + ly, 0.2, 14));
    ctx.fillStyle = rgba(pal.hi, 0.55);
    ctx.fill(p);
  }
  const outline = blobPts(x, y - r * 0.2, r * 1.02, r * 0.88, seed + 3, 0.2, 26);
  brushLine(ctx, outline, 2.2, seed, true);
  dabs(ctx, pathOf(outline), [x - r, y - r * 1.2, x + r, y + r * 0.6], '#c8d890', Math.floor(r * 1.2), seed + 9, 4, 1.4, 0.4);
}

export function willow(ctx: Ctx, x: number, y: number, seed: number): void {
  const R = rng(seed);
  shadow(ctx, x + 10, y + 16, 36, 13, 0.3);
  ink(ctx, [[x - 3, y + 14], [x - 1, y - 4], [x + 3, y - 16]], { w: 7, taper: 0.1, color: '#3a2618', seed });
  const top = pathOf(blobPts(x + 2, y - 20, 30, 18, seed + 1, 0.18, 20));
  gradFill(ctx, top, '#7a9a4a', '#3a5a30', x - 20, y - 40, x + 20, y);
  ctx.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const sx = x + 2 + (R() - 0.5) * 58;
    const sy = y - 22 + (R() - 0.5) * 22;
    const len = 16 + R() * 26;
    ctx.strokeStyle = R() < 0.5 ? '#9ab85a' : '#5a7a3a';
    ctx.globalAlpha = 0.6 + R() * 0.4;
    ctx.lineWidth = 1 + R() * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + (sx - x) * 0.12, sy + len * 0.6, sx + (sx - x) * 0.18 + (R() - 0.5) * 4, sy + len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  brushLine(ctx, blobPts(x + 2, y - 21, 31, 19, seed + 1, 0.18, 20), 1.8, seed + 4, true);
}

function reeds(ctx: Ctx, x: number, y: number, seed: number): void {
  const R = rng(seed);
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const bx = x + (R() - 0.5) * 14;
    const h = 10 + R() * 12;
    const lean = (R() - 0.5) * 6;
    ctx.strokeStyle = R() < 0.5 ? '#6a7a3a' : '#4a5a2a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.quadraticCurveTo(bx + lean * 0.3, y - h * 0.6, bx + lean, y - h);
    ctx.stroke();
    if (R() < 0.45) {
      ctx.fillStyle = '#5a3a22';
      ctx.beginPath();
      ctx.ellipse(bx + lean * 0.85, y - h + 3, 1.6, 3.6, lean * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function cottage(ctx: Ctx, art: MapArt, cx: number, cy: number, seed: number): void {
  const R = rng(seed);
  const flip = R() < 0.5 ? -1 : 1;
  const thatch = R() < 0.5;
  shadow(ctx, cx + 8, cy + 15, 26, 8, 0.38);
  // front wall: plaster with timber frame
  const wall: Pt[] = rough([[cx - 18, cy - 2], [cx + 17, cy - 3], [cx + 18, cy + 15], [cx - 18, cy + 16]], 1.2, seed);
  const wp = pathOf(wall);
  gradFill(ctx, wp, '#e2d2a8', '#a89470', cx - 18, cy - 3, cx + 10, cy + 16);
  speckle(ctx, wp, [cx - 18, cy - 3, cx + 18, cy + 16], '#6a5a40', 50, seed + 1, 1.4, 0.35);
  ctx.save();
  ctx.clip(wp);
  ctx.strokeStyle = '#4a2e1a';
  ctx.lineWidth = 2.4;
  for (const bx of [cx - 16, cx - 2 * flip, cx + 16]) {
    ctx.beginPath();
    ctx.moveTo(bx, cy - 4);
    ctx.lineTo(bx + (R() - 0.5), cy + 16);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy + 5);
  ctx.lineTo(cx + 18, cy + 6);
  ctx.stroke();
  ctx.restore();
  brushLine(ctx, wall, 2, seed + 2);
  // door
  const dx = cx + 8 * flip;
  const door = pathOf([[dx - 4, cy + 16], [dx - 4, cy + 6], [dx, cy + 3], [dx + 4, cy + 6], [dx + 4, cy + 16]]);
  gradFill(ctx, door, '#7a4e2a', '#3a2412', dx - 4, cy + 3, dx + 4, cy + 16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke(door);
  ctx.fillStyle = '#c9a04a';
  ctx.fillRect(dx + 2 * flip - 0.5, cy + 10, 1.2, 1.2);
  // window (lit or shuttered at runtime)
  const wx = cx - 9 * flip - 4;
  art.windows.push({ x: wx, y: cy + 5, w: 8, h: 7, delay: R() * 0.8 });
  // roof
  const ry = cy - 4;
  const roof: Pt[] = rough([[cx - 23, ry + 2], [cx - 15 + flip * 2, ry - 22], [cx + 15 + flip * 2, ry - 23], [cx + 23, ry + 1], [cx, ry + 4]], 1.5, seed + 3, 6);
  const rp = pathOf(roof);
  if (thatch) gradFill(ctx, rp, '#d8b068', '#8a6430', cx - 20, ry - 22, cx + 16, ry + 4);
  else gradFill(ctx, rp, '#a85a40', '#5a2a22', cx - 20, ry - 22, cx + 16, ry + 4);
  ctx.save();
  ctx.clip(rp);
  if (thatch) {
    dabs(ctx, null, [cx - 24, ry - 24, cx + 24, ry + 4], '#5a3a18', 90, seed + 4, 7, 1.1, 0.5, 1.45);
    dabs(ctx, null, [cx - 24, ry - 24, cx + 24, ry + 4], '#f8e0a0', 40, seed + 5, 6, 1, 0.45, 1.5);
  } else {
    ctx.strokeStyle = 'rgba(40,14,10,0.55)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      const yy = ry - 19 + k * 5;
      ctx.beginPath();
      ctx.moveTo(cx - 24, yy);
      ctx.lineTo(cx + 24, yy - 0.5);
      ctx.stroke();
      for (let xx = cx - 22 + (k % 2) * 3; xx < cx + 24; xx += 6) {
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx, yy + 5);
        ctx.stroke();
      }
    }
    dabs(ctx, null, [cx - 24, ry - 24, cx + 24, ry + 4], '#e89a70', 20, seed + 6, 5, 1, 0.35, 0);
  }
  ctx.fillStyle = 'rgba(255,240,200,0.18)';
  ctx.fillRect(cx - 24, ry - 24, 48, 6);
  ctx.restore();
  brushLine(ctx, roof, 2.6, seed + 7);
  // chimney, off to one side
  const chx = cx + 10 * -flip;
  const ch = pathOf(rough([[chx - 4, ry - 12], [chx - 4, ry - 26], [chx + 4, ry - 27], [chx + 4, ry - 13]], 0.8, seed + 8, 5));
  gradFill(ctx, ch, '#9a8a7a', '#5a4a40', chx - 4, ry - 26, chx + 4, ry - 12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke(ch);
  ctx.fillStyle = 'rgba(200,200,220,0.18)';
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(chx + k * 3 * flip, ry - 31 - k * 5, 3 + k * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (R() < 0.75) art.cats.push({ x: cx - 6 * flip, y: ry - 20, flip, seed: seed + 11 });
}

export function haystack(ctx: Ctx, cx: number, cy: number, seed: number): void {
  shadow(ctx, cx + 6, cy + 12, 22, 7);
  const pts = rough([[cx - 19, cy + 11], [cx - 16, cy - 4], [cx - 6, cy - 14], [cx + 6, cy - 15], [cx + 16, cy - 4], [cx + 19, cy + 11]], 1.5, seed, 5);
  const p = pathOf(pts);
  gradFill(ctx, p, '#ecc870', '#9a7030', cx - 14, cy - 14, cx + 16, cy + 12);
  dabs(ctx, p, [cx - 20, cy - 16, cx + 20, cy + 12], '#6a4a18', 60, seed + 1, 8, 1, 0.55, 1.2);
  dabs(ctx, p, [cx - 20, cy - 16, cx + 20, cy + 12], '#fff0b0', 30, seed + 2, 6, 1, 0.5, 1.3);
  brushLine(ctx, pts, 2.4, seed + 3);
  // pitchfork
  ink(ctx, [[cx + 14, cy + 12], [cx + 24, cy - 16]], { w: 2, taper: 0.05, color: '#6a4a2a', seed });
  ctx.strokeStyle = '#3a3a40';
  ctx.lineWidth = 1.2;
  for (const k of [-2, 0, 2]) {
    ctx.beginPath();
    ctx.moveTo(cx + 24 + k * 0.5, cy - 16);
    ctx.lineTo(cx + 26 + k, cy - 22);
    ctx.stroke();
  }
}

export function well(ctx: Ctx, cx: number, cy: number, seed: number): void {
  shadow(ctx, cx + 6, cy + 12, 20, 7);
  const ring = pathOf(blobPts(cx, cy + 4, 15, 10, seed, 0.05, 20));
  gradFill(ctx, ring, '#a89a88', '#5a5048', cx - 15, cy - 6, cx + 15, cy + 14);
  const R = rng(seed);
  ctx.strokeStyle = 'rgba(30,24,20,0.6)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + R() * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 9, cy + 4 + Math.sin(a) * 6);
    ctx.lineTo(cx + Math.cos(a) * 15, cy + 4 + Math.sin(a) * 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#16202a';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,200,230,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - 2, cy + 2, 3, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  brushLine(ctx, blobPts(cx, cy + 4, 15, 10, seed, 0.05, 20), 2.2, seed + 1);
  // posts + little roof + bucket
  ink(ctx, [[cx - 13, cy + 6], [cx - 12, cy - 20]], { w: 3, taper: 0.05, color: '#5a3a20', seed: seed + 2 });
  ink(ctx, [[cx + 13, cy + 6], [cx + 12, cy - 20]], { w: 3, taper: 0.05, color: '#5a3a20', seed: seed + 3 });
  const roof = rough([[cx - 18, cy - 16], [cx - 2, cy - 30], [cx + 17, cy - 18]], 1, seed + 4, 5);
  const rp = pathOf(roof);
  gradFill(ctx, rp, '#a8703f', '#5a3418', cx - 18, cy - 30, cx + 18, cy - 16);
  brushLine(ctx, roof, 2.2, seed + 5);
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx + 2, cy - 18);
  ctx.lineTo(cx + 2, cy - 8);
  ctx.stroke();
  ctx.fillStyle = '#7a5a3a';
  ctx.fillRect(cx - 1, cy - 9, 6, 5);
  ctx.strokeStyle = INK;
  ctx.strokeRect(cx - 1, cy - 9, 6, 5);
}

function cart(ctx: Ctx, cx: number, cy: number, seed: number): void {
  shadow(ctx, cx + 4, cy + 12, 24, 7);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  const bed = rough([[-18, -6], [14, -8], [16, 6], [-16, 8]], 1, seed, 6);
  const bp = pathOf(bed);
  gradFill(ctx, bp, '#a8703f', '#5a3418', -18, -8, 16, 8);
  ctx.save();
  ctx.clip(bp);
  ctx.strokeStyle = 'rgba(40,20,8,0.6)';
  ctx.lineWidth = 1;
  for (const yy of [-3, 1, 5]) {
    ctx.beginPath();
    ctx.moveTo(-18, yy);
    ctx.lineTo(16, yy - 1);
    ctx.stroke();
  }
  ctx.restore();
  brushLine(ctx, bed, 2.2, seed + 1);
  // sacks
  for (const [sx, sy, s] of [[-8, -9, 6], [2, -10, 5]] as const) {
    const sp = blobPts(sx, sy, s, s * 0.8, seed + sx, 0.15, 12);
    gradFill(ctx, pathOf(sp), '#d8c090', '#8a7448', sx - s, sy - s, sx + s, sy + s);
    brushLine(ctx, sp, 1.4, seed + sy);
  }
  // handles
  ink(ctx, [[14, -4], [27, -8]], { w: 2.2, taper: 0.1, color: '#5a3a20', seed: seed + 2 });
  ink(ctx, [[15, 4], [27, 2]], { w: 2.2, taper: 0.1, color: '#5a3a20', seed: seed + 3 });
  ctx.restore();
  // one wheel on, one fallen off
  const wheel = (x: number, y: number, r: number, sy: number) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * sy, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a30';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r * sy);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * sy);
      ctx.stroke();
    }
  };
  wheel(cx - 6, cy + 9, 7, 1);
  wheel(cx + 13, cy + 13, 7, 0.45);
}

function scarecrowBody(ctx: Ctx, cx: number, cy: number, seed: number): void {
  shadow(ctx, cx + 6, cy + 13, 14, 5);
  ink(ctx, [[cx, cy + 13], [cx + 1, cy - 20]], { w: 3, taper: 0.05, color: '#5a3a20', seed });
  ink(ctx, [[cx - 15, cy - 9], [cx + 16, cy - 11]], { w: 2.6, taper: 0.05, color: '#5a3a20', seed: seed + 1 });
  const coat = rough([[cx - 9, cy - 12], [cx + 9, cy - 13], [cx + 8, cy + 4], [cx + 2, cy + 1], [cx - 3, cy + 6], [cx - 9, cy + 2]], 0.8, seed + 2, 5);
  gradFill(ctx, pathOf(coat), '#6a7a8a', '#3a4450', cx - 9, cy - 12, cx + 9, cy + 6);
  ctx.fillStyle = '#9a4a3a';
  ctx.fillRect(cx - 4, cy - 6, 5, 4);
  brushLine(ctx, coat, 1.8, seed + 3);
  ctx.strokeStyle = '#e8c870';
  ctx.lineWidth = 1;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 15, cy - 10);
      ctx.lineTo(cx + s * (18 + k), cy - 8 + k * 2);
      ctx.stroke();
    }
  }
}

/** The scarecrow's sack head, drawn live so it can turn toward the road when a wave starts. */
export function drawScarecrowHead(ctx: Ctx, x: number, y: number, turn: number): void {
  ctx.save();
  ctx.translate(x, y - 22);
  ctx.fillStyle = '#d8c090';
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = INK;
  const ex = turn * 3;
  ctx.fillRect(ex - 3, -1.5, 1.6, 1.6);
  ctx.fillRect(ex + 1.2, -1.8, 1.6, 1.6);
  ctx.beginPath();
  ctx.moveTo(ex - 2.4, 2.6);
  ctx.lineTo(ex + 2.6, 2.2);
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // hat
  ctx.fillStyle = '#4a3a2a';
  ctx.beginPath();
  ctx.ellipse(0, -4.5, 9, 2.6, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4.5, -5);
  ctx.lineTo(-3, -11);
  ctx.lineTo(3.5, -11.5);
  ctx.lineTo(4.5, -5);
  ctx.fill();
  ctx.restore();
}

export function drawCat(ctx: Ctx, x: number, y: number, flip: number, time: number, seed: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.fillStyle = '#1a1414';
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(3.6, -3, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(2.2, -4.4);
  ctx.lineTo(2.6, -7);
  ctx.lineTo(3.8, -5);
  ctx.lineTo(4.8, -7.2);
  ctx.lineTo(5.6, -4.2);
  ctx.fill();
  const sw = Math.sin(time * 1.7 + seed) * 0.6;
  ctx.strokeStyle = '#1a1414';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.6, 0.5);
  ctx.quadraticCurveTo(-7, 3 + sw * 2, -8 + sw * 2, -2 + sw * 3);
  ctx.stroke();
  const blink = Math.sin(time * 0.9 + seed * 3) > 0.97;
  if (!blink) {
    ctx.fillStyle = '#e8d860';
    ctx.fillRect(3.4, -3.6, 1, 0.9);
    ctx.fillRect(5, -3.6, 1, 0.9);
  }
  ctx.restore();
}

export function fence(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number): void {
  const R = rng(seed);
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 12));
  const posts: Pt[] = [];
  for (let i = 0; i <= n; i++) posts.push([x0 + ((x1 - x0) * i) / n + (R() - 0.5) * 1.5, y0 + ((y1 - y0) * i) / n]);
  for (const k of [-7, -3]) ink(ctx, posts.map(([x, y]) => [x, y + k] as Pt), { w: 1.8, taper: 0.04, color: '#6a4628', seed: seed + k, wob: 0.8 });
  for (const [x, y] of posts) {
    if (R() < 0.15) continue;
    ink(ctx, [[x, y + 1], [x + (R() - 0.5), y - 10]], { w: 2.6, taper: 0.1, color: '#4a2e18', seed: seed + x });
  }
}

// ---------------------------------------------------------------- ground

export function paintBackground(world: World): MapArt {
  const canvas = makeCanvas(MAP_W, MAP_H);
  const ctx = canvas.getContext('2d')!;
  const art: MapArt = { canvas, windows: [], cats: [], scarecrow: null };
  const { grid, lanes, mapIndex } = world;
  const pal = PALETTES[mapIndex % PALETTES.length];
  const R = rng(mapIndex * 977 + 13);
  const cell = (c: number, r: number) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? -1 : grid[r][c]);

  // painted grass
  const base = ctx.createLinearGradient(0, 0, MAP_W * 0.4, MAP_H);
  base.addColorStop(0, pal.g1);
  base.addColorStop(1, pal.g2);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  for (let i = 0; i < 26; i++) wash(ctx, R() * MAP_W, R() * MAP_H, 40 + R() * 90, 24 + R() * 50, R() < 0.5 ? pal.hi : pal.lo, 0.22 + R() * 0.2, 40 + i, 14);
  ctx.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = R() * MAP_W;
    const y = R() * MAP_H;
    const v = R();
    ctx.strokeStyle = v < 0.45 ? pal.tuft : v < 0.85 ? pal.lo : '#c8d08a';
    ctx.globalAlpha = 0.25 + R() * 0.35;
    ctx.lineWidth = 0.8 + R() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (R() - 0.5) * 3, y - 2.5 - R() * 3.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // worn footpaths beside the roads: lighter, desaturated wobbly trails
  const props: { c: number; r: number; kind: Prop }[] = [];
  world.map.rocks.forEach(([c, r], i) => {
    if (cell(c, r) === 3) props.push({ c, r, kind: PROPS[mapIndex % PROPS.length][i % PROPS[mapIndex % PROPS.length].length] });
  });
  const roadCells: Pt[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === 1) roadCells.push([c, r]);
  const trail = (pts: Pt[], seed: number) => {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ink(ctx, pts, { w: 6, taper: 0.3, wob: 3, vary: 0.5, seed, color: '#8a8a5a' });
    ctx.globalAlpha = 0.35;
    ink(ctx, pts, { w: 2.5, taper: 0.3, wob: 3, vary: 0.5, seed: seed + 1, color: '#b0a070' });
    ctx.restore();
  };
  for (const [i, p] of props.entries()) {
    let best = roadCells[0];
    let bd = 1e9;
    for (const rc of roadCells) {
      const d = Math.abs(rc[0] - p.c) + Math.abs(rc[1] - p.r);
      if (d < bd) {
        bd = d;
        best = rc;
      }
    }
    if (!best || bd > 6) continue;
    const ax = (p.c + 0.5) * TILE;
    const ay = (p.r + 0.5) * TILE + 14;
    const bx = (best[0] + 0.5) * TILE;
    const by = (best[1] + 0.5) * TILE;
    trail([[ax, ay], [(ax + bx) / 2 + (R() - 0.5) * 20, (ay + by) / 2 + (R() - 0.5) * 20], [bx, by]], 300 + i);
  }
  for (let k = 0; k < 4; k++) {
    const x = R() * MAP_W;
    const y = R() * MAP_H;
    const a = R() * 6;
    trail([[x, y], [x + Math.cos(a) * 50, y + Math.sin(a) * 50 + 10], [x + Math.cos(a) * 110, y + Math.sin(a) * 90]], 400 + k);
  }

  // flower patches and pebbles on open grass
  for (let i = 0; i < 90; i++) {
    const c = Math.floor(R() * COLS);
    const r = Math.floor(R() * ROWS);
    if (grid[r][c] !== 0) continue;
    const x = c * TILE + 6 + R() * (TILE - 12);
    const y = r * TILE + 6 + R() * (TILE - 12);
    const col = ['#f0e0a0', '#d8a0c8', '#a8c8f0', '#f8f0e0'][Math.floor(R() * 4)];
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = '#2f4a28';
      ctx.fillRect(x + (R() - 0.5) * 10, y + (R() - 0.5) * 6, 1, 3);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x + (R() - 0.5) * 12, y + (R() - 0.5) * 8, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < 30; i++) {
    const x = R() * MAP_W;
    const y = R() * MAP_H;
    const s = 2 + R() * 3;
    ctx.fillStyle = '#8a8a7a';
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,240,0.35)';
    ctx.fillRect(x - s * 0.5, y - s * 0.5, s * 0.6, 1);
    ctx.strokeStyle = 'rgba(30,20,20,0.6)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // stumps, mushroom rings and low bushes: flat enough to build over
  for (let i = 0; i < 26; i++) {
    const c = Math.floor(R() * COLS);
    const r = Math.floor(R() * ROWS);
    if (grid[r][c] !== 0) continue;
    const x = c * TILE + 8 + R() * (TILE - 16);
    const y = r * TILE + 8 + R() * (TILE - 16);
    const kind = R();
    if (kind < 0.3) {
      shadow(ctx, x + 2, y + 3, 7, 3, 0.3);
      ctx.fillStyle = '#6a4a2a';
      ctx.beginPath();
      ctx.ellipse(x, y, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c8a070';
      ctx.beginPath();
      ctx.ellipse(x, y - 1.5, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,30,0.8)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(x, y - 1.5, 2.5, 1.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y - 1.5, 5, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind < 0.55) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const mx = x + Math.cos(a) * 9;
        const my = y + Math.sin(a) * 5;
        ctx.fillStyle = '#e8e0c8';
        ctx.fillRect(mx - 0.6, my - 1, 1.2, 3);
        ctx.fillStyle = k % 2 ? '#b8443a' : '#d8c8a0';
        ctx.beginPath();
        ctx.ellipse(mx, my - 1, 2.4, 1.6, 0, Math.PI, 0);
        ctx.fill();
      }
    } else {
      const bp = blobPts(x, y, 9 + R() * 4, 6 + R() * 2, 1200 + i, 0.25, 12);
      gradFill(ctx, pathOf(bp), pal.hi, pal.lo, x - 8, y - 6, x + 8, y + 6);
      dabs(ctx, pathOf(bp), [x - 12, y - 8, x + 12, y + 8], '#d8e8a0', 6, 1300 + i, 3, 1.2, 0.5, -0.8);
      brushLine(ctx, bp, 1.3, 1400 + i);
    }
  }

  // water: mud bank, then deep water, both as overlapping blobs per cell
  const waterCells = world.map.water.filter(([c, r]) => cell(c, r) === 2);
  for (const [c, r] of waterCells) {
    ctx.fillStyle = '#6a5a3a';
    ctx.fill(pathOf(blobPts((c + 0.5) * TILE, (r + 0.5) * TILE, 31, 30, c * 31 + r, 0.12, 14)));
  }
  for (const [c, r] of waterCells) {
    ctx.fillStyle = '#8a7a50';
    ctx.fill(pathOf(blobPts((c + 0.5) * TILE, (r + 0.5) * TILE, 28, 27, c * 37 + r, 0.12, 14)));
  }
  const wl = makeCanvas(MAP_W, MAP_H);
  const wg = wl.getContext('2d')!;
  for (const [c, r] of waterCells) {
    wg.fillStyle = '#000';
    wg.fill(pathOf(blobPts((c + 0.5) * TILE, (r + 0.5) * TILE, 25, 24, c * 41 + r, 0.12, 14)));
  }
  wg.globalCompositeOperation = 'source-in';
  const wgr = wg.createLinearGradient(0, 0, MAP_W, MAP_H);
  wgr.addColorStop(0, '#3a6a78');
  wgr.addColorStop(1, '#22485a');
  wg.fillStyle = wgr;
  wg.fillRect(0, 0, MAP_W, MAP_H);
  wg.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 40; i++) {
    wg.fillStyle = R() < 0.5 ? 'rgba(120,170,180,0.25)' : 'rgba(10,30,50,0.3)';
    wg.beginPath();
    wg.ellipse(R() * MAP_W, R() * MAP_H, 10 + R() * 30, 3 + R() * 6, 0, 0, Math.PI * 2);
    wg.fill();
  }
  // sky reflected in the water: pale streaks
  wg.strokeStyle = 'rgba(200,220,240,0.18)';
  wg.lineWidth = 2;
  for (let i = 0; i < 60; i++) {
    const x = R() * MAP_W;
    const y = R() * MAP_H;
    wg.beginPath();
    wg.moveTo(x, y);
    wg.lineTo(x + 8 + R() * 14, y);
    wg.stroke();
  }
  ctx.drawImage(wl, 0, 0);
  // lily pads
  for (const [c, r] of waterCells) {
    if (R() < 0.6) continue;
    const x = (c + 0.5) * TILE + (R() - 0.5) * 20;
    const y = (r + 0.5) * TILE + (R() - 0.5) * 20;
    ctx.fillStyle = '#4a7a3a';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 5, 0.4, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // the road
  const laneLine = (lane: (typeof lanes)[number]) => {
    ctx.beginPath();
    lane.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  for (const lane of lanes) {
    for (let k = 0; k < 5; k++) {
      ctx.save();
      ctx.translate((R() - 0.5) * 3, (R() - 0.5) * 3);
      ctx.strokeStyle = '#4a3a2a';
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = TILE + 6;
      laneLine(lane);
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const lane of lanes) {
    ctx.strokeStyle = '#5a4836';
    ctx.lineWidth = TILE + 1;
    laneLine(lane);
    ctx.stroke();
  }
  for (const lane of lanes) {
    ctx.strokeStyle = '#8a7458';
    ctx.lineWidth = TILE - 6;
    laneLine(lane);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(176,152,112,0.45)';
    ctx.lineWidth = 14;
    laneLine(lane);
    ctx.stroke();
  }
  // wheel ruts
  for (const lane of lanes) {
    for (const off of [-8, 8]) {
      const pts: Pt[] = [];
      for (let i = 0; i < lane.points.length; i++) {
        const a = lane.points[Math.max(0, i - 1)];
        const b = lane.points[Math.min(lane.points.length - 1, i + 1)];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        pts.push([lane.points[i].x - ((b.y - a.y) / d) * off, lane.points[i].y + ((b.x - a.x) / d) * off]);
      }
      ctx.save();
      ctx.globalAlpha = 0.35;
      ink(ctx, pts, { w: 2.2, taper: 0.02, wob: 1.2, seed: 500 + off, color: '#4a3a28' });
      ctx.restore();
    }
  }
  // cobbles and pebbles on the road cells
  for (const [c, r] of roadCells) {
    const nWater = (cell(c, r - 1) === 2 && cell(c, r + 1) === 2) || (cell(c - 1, r) === 2 && cell(c + 1, r) === 2);
    if (nWater) continue;
    for (let i = 0; i < 7; i++) {
      const x = c * TILE + 5 + R() * (TILE - 10);
      const y = r * TILE + 5 + R() * (TILE - 10);
      const s = 2.2 + R() * 3;
      ctx.fillStyle = R() < 0.5 ? '#a89070' : '#77644a';
      ctx.beginPath();
      ctx.ellipse(x, y, s, s * 0.75, R() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,28,18,0.6)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,210,0.3)';
      ctx.fillRect(x - s * 0.5, y - s * 0.5, s * 0.7, 1);
    }
  }
  // grass overhanging the road edges
  for (const [c, r] of roadCells) {
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = cell(c + dc, r + dr);
      if (v !== 0 && v !== 3) continue;
      for (let i = 0; i < 6; i++) {
        const t = R();
        const x = dc === 0 ? c * TILE + t * TILE : dc > 0 ? (c + 1) * TILE - 3 : c * TILE + 3;
        const y = dr === 0 ? r * TILE + t * TILE : dr > 0 ? (r + 1) * TILE - 3 : r * TILE + 3;
        ctx.strokeStyle = R() < 0.5 ? pal.tuft : pal.lo;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + dc * 4, y + dr * 4);
        ctx.lineTo(x - dc * 2 + (R() - 0.5) * 4, y - dr * 2 - 3 - R() * 3);
        ctx.stroke();
      }
    }
  }

  // bridges where a road crosses water
  for (const [c, r] of roadCells) {
    const vert = cell(c, r - 1) === 2 && cell(c, r + 1) === 2;
    const hori = cell(c - 1, r) === 2 && cell(c + 1, r) === 2;
    if (!vert && !hori) continue;
    const x = c * TILE;
    const y = r * TILE;
    ctx.save();
    ctx.translate(x + TILE / 2, y + TILE / 2);
    if (vert) ctx.rotate(Math.PI / 2);
    shadow(ctx, 3, 4, 30, 18, 0.4);
    for (let k = -3; k <= 3; k++) {
      const plank = rough([[k * 6.4 - 3, -21], [k * 6.4 + 3, -21], [k * 6.4 + 3, 21], [k * 6.4 - 3, 21]], 0.8, 900 + k, 6);
      gradFill(ctx, pathOf(plank), k % 2 ? '#a8703f' : '#94603a', '#5a3418', 0, -21, 0, 21);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke(pathOf(plank));
    }
    for (const s of [-1, 1]) {
      ink(ctx, [[-24, s * 21], [24, s * 22]], { w: 3.4, taper: 0.05, color: '#4a2e18', seed: 950 + s });
      for (const px of [-22, 0, 22]) {
        ctx.fillStyle = '#3a2412';
        ctx.fillRect(px - 2.5, s * 21 - 2.5, 5, 5);
      }
    }
    ctx.restore();
  }

  // the village square under the Great Lantern
  {
    const lx = world.lantern.x;
    const ly = world.lantern.y;
    const sq = blobPts(lx, ly + 2, 32, 26, 77, 0.06, 22);
    gradFill(ctx, pathOf(sq), '#a8987a', '#6a5a44', lx - 30, ly - 26, lx + 30, ly + 26);
    ctx.save();
    ctx.clip(pathOf(sq));
    ctx.strokeStyle = 'rgba(50,36,24,0.55)';
    ctx.lineWidth = 1;
    for (let k = 1; k < 5; k++) {
      ctx.beginPath();
      ctx.ellipse(lx, ly + 2, k * 7, k * 5.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let a = 0; a < Math.PI * 2; a += 0.45) {
      ctx.beginPath();
      ctx.moveTo(lx + Math.cos(a) * 7, ly + 2 + Math.sin(a) * 5.6);
      ctx.lineTo(lx + Math.cos(a) * 34, ly + 2 + Math.sin(a) * 27);
      ctx.stroke();
    }
    ctx.restore();
    brushLine(ctx, sq, 2, 78);
  }

  // entry woods: where the Murk seeps in, a dark wood and an ink pool
  for (const [li, lane] of lanes.entries()) {
    const p = lane.points[0];
    const ex = Math.max(0, p.x + 20);
    const ey = p.y;
    for (let k = 0; k < 6; k++) wash(ctx, ex - 10 + (R() - 0.5) * 30, ey + (R() - 0.5) * 70, 30, 22, '#0e0a18', 0.35, 700 + k + li * 9, 10);
    const pool = blobPts(ex - 4, ey, 22, 14, 710 + li, 0.25, 18);
    ctx.fillStyle = '#120d1e';
    ctx.fill(pathOf(pool));
    ctx.fillStyle = 'rgba(58,47,106,0.7)';
    ctx.beginPath();
    ctx.ellipse(ex - 8, ey - 4, 8, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 5; k++) {
      const a = -1.2 + k * 0.6 + (R() - 0.5) * 0.3;
      const len = 20 + R() * 26;
      ink(ctx, [[ex, ey], [ex + Math.cos(a) * len * 0.5, ey + Math.sin(a) * len * 0.5 + 4], [ex + Math.cos(a) * len, ey + Math.sin(a) * len]], { w: 3.5, taper: 0.6, wob: 2, seed: 720 + k + li * 11, color: '#120d1e' });
    }
  }

  // fences along some road edges
  for (let i = 0; i < 7; i++) {
    const [c, r] = roadCells[Math.floor(R() * roadCells.length)];
    for (const [dc, dr] of [[0, 1], [0, -1]]) {
      if (cell(c + dc, r + dr) !== 0 || cell(c + 1, r + dr) !== 0) continue;
      const y = dr > 0 ? (r + 1) * TILE + 10 : r * TILE - 4;
      fence(ctx, c * TILE + 4, y, c * TILE + TILE * 1.6, y + (R() - 0.5) * 3, 800 + i);
      break;
    }
  }

  // reeds along the banks, willows over the water
  for (const [c, r] of waterCells) {
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = cell(c + dc, r + dr);
      if (v !== 0 || R() < 0.45) continue;
      reeds(ctx, (c + 0.5 + dc * 0.55) * TILE, (r + 0.5 + dr * 0.55) * TILE + 6, c * 13 + r * 7 + dc);
    }
  }
  const willowSpots = waterCells.filter(([c, r]) => [[1, 0], [-1, 0], [0, 1]].some(([dc, dr]) => cell(c + dc, r + dr) === 0));
  for (let i = 0; i < Math.min(2, willowSpots.length); i++) {
    const [c, r] = willowSpots[Math.floor((i + 0.3) * (willowSpots.length / 2))];
    willow(ctx, (c + 0.5) * TILE, (r + 0.5) * TILE, 600 + i);
  }

  // trees crowding in from beyond the map edges
  for (let x = 10; x < MAP_W; x += 34 + R() * 26) {
    const c = Math.floor(x / TILE);
    if (cell(c, ROWS - 1) !== 2 && R() < 0.75) tree(ctx, x, MAP_H + 14 + R() * 6, 20 + R() * 8, 1000 + x, pal);
  }
  for (let x = 30; x < MAP_W; x += 40 + R() * 40) {
    const c = Math.floor(x / TILE);
    if (cell(c, 0) === 0 && R() < 0.6) tree(ctx, x, -6 - R() * 6, 18 + R() * 8, 2000 + x, pal);
  }
  for (let y = 20; y < MAP_H; y += 40 + R() * 30) {
    const r = Math.floor(y / TILE);
    if (cell(COLS - 1, r) === 0 && R() < 0.7) tree(ctx, MAP_W + 8 + R() * 6, y, 18 + R() * 8, 3000 + y, pal);
  }

  // props stand on the old rock cells
  props.sort((a, b) => a.r - b.r);
  for (const [i, p] of props.entries()) {
    const cx = (p.c + 0.5) * TILE;
    const cy = (p.r + 0.5) * TILE;
    const seed = mapIndex * 101 + i * 17 + 5;
    if (p.kind === 'cottage') cottage(ctx, art, cx, cy, seed);
    else if (p.kind === 'hay') haystack(ctx, cx, cy, seed);
    else if (p.kind === 'well') well(ctx, cx, cy, seed);
    else if (p.kind === 'cart') cart(ctx, cx, cy, seed);
    else {
      scarecrowBody(ctx, cx, cy, seed);
      art.scarecrow = { x: cx + 1, y: cy };
    }
  }
  // a washing line strung from the first cottage
  const home = props.find((p) => p.kind === 'cottage');
  if (home) {
    const x0 = (home.c + 0.5) * TILE + 18;
    const y0 = (home.r + 0.5) * TILE - 6;
    const dir = home.c >= COLS - 2 ? -1 : 1;
    const x1 = dir > 0 ? x0 + 40 : x0 - 76;
    ink(ctx, [[x1, y0 + 14], [x1, y0 - 4]], { w: 2.4, taper: 0.05, color: '#4a2e18', seed: 41 });
    ctx.strokeStyle = 'rgba(30,20,14,0.85)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 + 6, x1, y0 - 4);
    ctx.stroke();
    const cloth = ['#e8e0d0', '#9a4a3a', '#6a8aa8', '#d8c090'];
    for (let k = 0; k < 3; k++) {
      const t = 0.25 + k * 0.22;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1lerp(y0, y0 - 4, t)) - y0 + Math.sin(t * Math.PI) * 4;
      ctx.fillStyle = cloth[k % 4];
      ctx.fillRect(cx - 3, cy, 7, 6 + (k % 2) * 3);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(cx - 3, cy, 7, 6 + (k % 2) * 3);
    }
  }

  // soft vignette into the dark
  const vg = ctx.createRadialGradient(MAP_W * 0.55, MAP_H * 0.5, MAP_H * 0.35, MAP_W * 0.55, MAP_H * 0.5, MAP_W * 0.75);
  vg.addColorStop(0, 'rgba(18,13,30,0)');
  vg.addColorStop(1, 'rgba(18,13,30,0.45)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  return art;
}

function y1lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function drawWater(ctx: Ctx, world: World, time: number): void {
  ctx.strokeStyle = 'rgba(200,230,230,0.22)';
  ctx.lineWidth = 1.2;
  for (const [c, r] of world.map.water) {
    if (world.grid[r]?.[c] !== 2) continue;
    const x = c * TILE;
    const y = r * TILE;
    for (let k = 0; k < 2; k++) {
      const ph = (time * 0.5 + c * 0.37 + r * 0.61 + k * 0.5) % 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
      const xx = x + 10 + ((c * 13 + r * 7 + k * 11) % 16);
      const yy = y + 12 + k * 14;
      ctx.beginPath();
      ctx.ellipse(xx, yy, 3 + ph * 7, 1 + ph * 2.4, 0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- the Great Lantern

const lanternSprites = new Map<number, HTMLCanvasElement>();

/** The stone lantern, painted once per display scale so it stays crisp when drawn big. */
function greatLanternSprite(scale: number): HTMLCanvasElement {
  const key = Math.round(scale * 100);
  const hit = lanternSprites.get(key);
  if (hit) return hit;
  const c = makeCanvas(80 * scale, 110 * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  g.translate(40, 86);
  shadow(g, 6, 12, 26, 8, 0.4);
  const stone = (pts: Pt[], seed: number, c1 = '#b8ae9c', c2 = '#6a6258') => {
    const p = pathOf(rough(pts, 1, seed, 6));
    gradFill(g, p, c1, c2, pts[0][0], pts[0][1] - 10, pts[2][0], pts[2][1]);
    speckle(g, p, [-30, -90, 30, 20], '#3a3028', 40, seed + 1, 1.3, 0.35);
    dabs(g, p, [-30, -90, 30, 20], '#f0e8d8', 8, seed + 2, 5, 1.2, 0.35, 0);
    brushLine(g, rough(pts, 1, seed, 6), 2.2, seed + 3);
  };
  stone([[-22, 4], [21, 3], [22, 14], [-21, 15]], 11);
  stone([[-16, -6], [15, -7], [17, 4], [-17, 5]], 12);
  stone([[-6, -26], [6, -26], [7, -6], [-7, -6]], 13);
  // firebox with an arched window
  const box: Pt[] = [[-15, -52], [14, -53], [15, -26], [-15, -25]];
  stone(box, 14, '#a8a090', '#5a544a');
  g.fillStyle = '#1a1010';
  g.beginPath();
  g.moveTo(-8, -29);
  g.lineTo(-8, -42);
  g.quadraticCurveTo(0, -51, 8, -42);
  g.lineTo(8, -29);
  g.closePath();
  g.fill();
  // roof with curled, uneven eaves
  const roof = rough([[-26, -50], [-12, -60], [-2, -70], [10, -61], [24, -53], [27, -57], [14, -50], [-14, -49], [-28, -54]], 0.6, 15, 4);
  gradFill(g, pathOf(roof), '#9a9282', '#4a443c', -20, -70, 20, -50);
  dabs(g, pathOf(roof), [-30, -72, 30, -48], '#e8e0d0', 10, 16, 6, 1.2, 0.4, 0.3);
  brushLine(g, roof, 2.4, 17);
  const fin = blobPts(-1, -74, 4, 5, 18, 0.05, 10);
  gradFill(g, pathOf(fin), '#b8ae9c', '#5a544a', -5, -79, 3, -69);
  brushLine(g, fin, 1.6, 19);
  // moss and a chipped corner
  for (let i = 0; i < 18; i++) {
    const r = rng(20 + i);
    g.fillStyle = r() < 0.5 ? '#5a7a3a' : '#3f5a2a';
    g.beginPath();
    g.ellipse(-20 + r() * 14, 2 + r() * 10, 2 + r() * 3, 1.4 + r() * 1.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = INK;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(10, -6);
  g.lineTo(6, 0);
  g.lineTo(9, 4);
  g.stroke();
  lanternSprites.set(key, c);
  return c;
}

export function flame(ctx: Ctx, x: number, y: number, size: number, time: number, seed = 0): void {
  if (size <= 0.02) return;
  const f = 1 + Math.sin(time * 13 + seed) * 0.08 + Math.sin(time * 7.3 + seed * 2) * 0.06;
  const h = size * 2.2 * f;
  const w = size * 0.9;
  const lean = Math.sin(time * 3 + seed) * size * 0.25;
  ctx.fillStyle = '#ff9a2a';
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 1.1, y - h * 0.5, x + lean, y - h);
  ctx.quadraticCurveTo(x + w * 1.1, y - h * 0.5, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.9, x - w, y);
  ctx.fill();
  ctx.fillStyle = HALO;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  ctx.quadraticCurveTo(x - w * 0.5, y - h * 0.4, x + lean * 0.6, y - h * 0.65);
  ctx.quadraticCurveTo(x + w * 0.5, y - h * 0.4, x + w * 0.5, y);
  ctx.quadraticCurveTo(x, y + w * 0.5, x - w * 0.5, y);
  ctx.fill();
}

/** The carved stone Great Lantern; its flame size shows the lanterns (lives) left. */
export function drawGreatLantern(ctx: Ctx, x: number, y: number, time: number, strength: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.drawImage(greatLanternSprite(scale), -40 * scale, -86 * scale);
  ctx.scale(scale, scale);
  const s = Math.max(0, Math.min(1, strength));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-8, -29);
  ctx.lineTo(-8, -42);
  ctx.quadraticCurveTo(0, -51, 8, -42);
  ctx.lineTo(8, -29);
  ctx.closePath();
  ctx.clip();
  if (s > 0) {
    ctx.fillStyle = rgba('#ff8a2a', 0.35 + 0.4 * s);
    ctx.fillRect(-8, -50, 16, 22);
    flame(ctx, 0, -30, 2 + 4.6 * s, time, 1);
  } else {
    ctx.strokeStyle = 'rgba(160,150,170,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -31);
    ctx.bezierCurveTo(-4, -36, 4, -40, 0, -46);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- towers

interface TowerSprite {
  img: HTMLCanvasElement;
  /** Flame / light anchor points relative to the tile centre. */
  lights: Pt[];
}

const SPR_W = 80;
const SPR_H = 100;
const AX = 40;
const AY = 72;
const spriteCache = new Map<string, TowerSprite>();

const WOOD = '#7a4e2a';
const WOOD_L = '#a8703f';
const BRASS = '#c9a04a';
const BRASS_D = '#8a6a2a';

function pad(g: Ctx, seed: number): void {
  shadow(g, 5, 13, 21, 7, 0.4);
  const p = rough([[-17, 7], [-8, 3], [9, 3], [18, 8], [15, 15], [-1, 17], [-16, 14]], 1, seed, 5);
  gradFill(g, pathOf(p), '#a49a88', '#625a50', -17, 3, 17, 17);
  g.strokeStyle = 'rgba(40,30,24,0.55)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(-4, 4);
  g.lineTo(-2, 16);
  g.moveTo(6, 4);
  g.lineTo(9, 15);
  g.stroke();
  brushLine(g, p, 1.8, seed + 1);
}

function post(g: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, seed: number, color = WOOD): void {
  ink(g, [[x0 + 1, y0], [x1 + 1, y1]], { w: w + 2.6, taper: 0.02, color: INK, seed, wob: 0.3, vary: 0.1 });
  ink(g, [[x0, y0], [x1, y1]], { w, taper: 0.02, color, seed: seed + 1, wob: 0.3, vary: 0.15 });
  ink(g, [[x0 - w * 0.25, y0], [x1 - w * 0.25, y1]], { w: w * 0.3, taper: 0.1, color: 'rgba(255,220,170,0.35)', seed: seed + 2, wob: 0.3 });
}

function shape(g: Ctx, pts: Pt[], c1: string, c2: string, seed: number, lw = 2.2, ruff = 0.7): Path2D {
  const pp = ruff > 0 ? rough(pts, ruff, seed, 5) : pts;
  const p = pathOf(pp);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pp) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  gradFill(g, p, c1, c2, x0, y0, x0 + (x1 - x0) * 0.6, y1);
  brushLine(g, pp, lw, seed + 1);
  return p;
}

function shingleRoof(g: Ctx, cx: number, y: number, w: number, h: number, seed: number, col = '#9a4a32'): void {
  const p = shape(g, [[cx - w / 2 - 2, y], [cx - 2, y - h], [cx + 2, y - h - 1], [cx + w / 2 + 2, y + 1]], mix(col, '#ffffff', 0.15), mix(col, '#000000', 0.45), seed, 2);
  g.save();
  g.clip(p);
  g.strokeStyle = 'rgba(30,10,6,0.5)';
  g.lineWidth = 0.8;
  for (let k = 1; k < 4; k++) {
    g.beginPath();
    g.moveTo(cx - w / 2, y - (h * k) / 4);
    g.lineTo(cx + w / 2, y - (h * k) / 4);
    g.stroke();
  }
  g.restore();
}

function banner(g: Ctx, x: number, y: number, seed: number, flip = 1): void {
  ink(g, [[x, y], [x, y - 14]], { w: 1.4, taper: 0.05, color: '#3a2a1a', seed });
  const p: Pt[] = [[x, y - 14], [x + 11 * flip, y - 12], [x + 7 * flip, y - 9], [x + 11 * flip, y - 6], [x, y - 7]];
  shape(g, p, '#b8402a', '#6a1a12', seed + 1, 1.2, 0.3);
}

function brassBand(g: Ctx, x: number, y: number, w: number): void {
  const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  gr.addColorStop(0, BRASS_D);
  gr.addColorStop(0.35, '#f0d890');
  gr.addColorStop(1, BRASS_D);
  g.fillStyle = gr;
  g.fillRect(x - w / 2, y - 1.6, w, 3.2);
  g.strokeStyle = INK;
  g.lineWidth = 0.8;
  g.strokeRect(x - w / 2, y - 1.6, w, 3.2);
}

function jarShape(cx: number, top: number, bottom: number, w: number): Pt[] {
  return [[cx - w * 0.3, top], [cx + w * 0.3, top], [cx + w * 0.34, top + 4], [cx + w * 0.5, top + 9], [cx + w * 0.5, bottom - 3], [cx + w * 0.42, bottom], [cx - w * 0.42, bottom], [cx - w * 0.5, bottom - 3], [cx - w * 0.5, top + 9], [cx - w * 0.34, top + 4]];
}

function buildTowerSprite(kind: TowerKind, level: number): TowerSprite {
  const img = makeCanvas(SPR_W, SPR_H);
  const g = img.getContext('2d')!;
  g.translate(AX, AY);
  const seed = { wick: 10, firefly: 20, bell: 30, kite: 40, prism: 50, sunstone: 60 }[kind] * 10 + level;
  const lights: Pt[] = [];
  pad(g, seed);
  switch (kind) {
    case 'wick': {
      post(g, -3, 8, -2, -40, 5, seed);
      ink(g, [[-8, 8], [-3, -4]], { w: 2.4, taper: 0.1, color: WOOD, seed: seed + 3 });
      ink(g, [[4, 8], [-2, -2]], { w: 2.4, taper: 0.1, color: WOOD, seed: seed + 4 });
      // iron crook and hood
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-2, -38);
      g.quadraticCurveTo(0, -50, 10, -47);
      g.quadraticCurveTo(15, -45, 14, -40);
      g.stroke();
      g.strokeStyle = '#4a4440';
      g.lineWidth = 2;
      g.stroke();
      shape(g, [[7, -41], [9, -46], [16, -47], [21, -41], [19, -38], [9, -38]], '#5a524a', '#231e1c', seed + 5, 1.8, 0.3);
      lights.push([14, -33]);
      if (level >= 1) {
        shingleRoof(g, -2, -40, 14, 8, seed + 6, '#8a3a2a');
        banner(g, -5, -14, seed + 7, -1);
      }
      if (level >= 2) {
        brassBand(g, -2.5, -8, 8);
        brassBand(g, -2.2, -24, 7);
        g.strokeStyle = INK;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-3, -30);
        g.lineTo(-15, -30);
        g.lineTo(-15, -26);
        g.stroke();
        shape(g, [[-19, -26], [-11, -26], [-12, -16], [-18, -16]], 'rgba(255,230,160,0.6)', 'rgba(160,110,50,0.6)', seed + 8, 1.4, 0.2);
        brassBand(g, -15, -26, 10);
        lights.push([-15, -18]);
      }
      break;
    }
    case 'firefly': {
      for (const [a, b] of [[[-12, 10], [-9, -6]], [[12, 10], [9, -6]], [[1, 13], [0, -6]]] as [Pt, Pt][]) post(g, a[0], a[1], b[0], b[1], 2.6, seed + a[0]);
      shape(g, [[-14, -10], [14, -11], [14, -6], [-14, -5]], WOOD_L, WOOD, seed + 2, 1.8, 0.4);
      const jar = jarShape(0, -44, -10, 26);
      const jp = pathOf(jar);
      g.fillStyle = 'rgba(40,60,50,0.55)';
      g.fill(jp);
      g.fillStyle = 'rgba(190,230,200,0.18)';
      g.fill(jp);
      brushLine(g, jar, 1.8, seed + 3);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-9, -32);
      g.quadraticCurveTo(-10, -22, -8, -15);
      g.stroke();
      shape(g, [[-8, -50], [8, -51], [9, -44], [-9, -43]], '#c89a68', '#7a5030', seed + 4, 1.6, 0.3);
      shape(g, [[-10, -46], [10, -47], [8, -42], [12, -38], [-6, -43], [-11, -41]], '#e0d0a8', '#a89468', seed + 5, 1.2, 0.3);
      lights.push([0, -27]);
      if (level >= 1) {
        post(g, -15, -8, -15, -56, 2, seed + 6);
        post(g, 15, -9, 15, -56, 2, seed + 7);
        shingleRoof(g, 0, -55, 36, 10, seed + 8, '#5a6a4a');
      }
      if (level >= 2) {
        brassBand(g, 0, -38, 26);
        brassBand(g, 0, -16, 26);
        g.strokeStyle = INK;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(-15, -40);
        g.lineTo(-22, -36);
        g.stroke();
        const j2 = jarShape(-22, -36, -22, 10);
        g.fillStyle = 'rgba(40,60,50,0.6)';
        g.fill(pathOf(j2));
        brushLine(g, j2, 1.2, seed + 9);
        brassBand(g, -22, -36, 7);
        lights.push([-22, -28]);
      }
      break;
    }
    case 'bell': {
      post(g, -13, 9, -12, -40, 4, seed);
      post(g, 13, 8, 12, -40, 4, seed + 1);
      ink(g, [[-12, -4], [12, -18]], { w: 2, taper: 0.05, color: WOOD, seed: seed + 2 });
      shape(g, [[-18, -44], [18, -45], [18, -39], [-18, -38]], WOOD_L, WOOD, seed + 3, 2, 0.4);
      lights.push([0, -26]);
      if (level >= 1) {
        shingleRoof(g, 0, -44, 42, 16, seed + 4, '#4a5a6a');
        banner(g, -13, 0, seed + 5, -1);
      }
      if (level >= 2) {
        brassBand(g, -12.5, -10, 7);
        brassBand(g, 12.5, -10, 7);
        brassBand(g, 0, -41, 34);
        lights.push([10, -30]);
      }
      break;
    }
    case 'kite': {
      // cart bed, wheels, reel
      shape(g, [[-17, -8], [15, -10], [16, 3], [-16, 5]], WOOD_L, '#5a3418', seed, 2, 0.6);
      g.strokeStyle = 'rgba(40,20,8,0.55)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-16, -2);
      g.lineTo(15, -4);
      g.stroke();
      for (const wx of [-9, 10]) {
        g.strokeStyle = INK;
        g.lineWidth = 3.2;
        g.beginPath();
        g.arc(wx, 6, 6.5, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = '#a8703f';
        g.lineWidth = 1.6;
        g.stroke();
        g.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI;
          g.beginPath();
          g.moveTo(wx - Math.cos(a) * 6, 6 - Math.sin(a) * 6);
          g.lineTo(wx + Math.cos(a) * 6, 6 + Math.sin(a) * 6);
          g.stroke();
        }
      }
      ink(g, [[15, -4], [26, -1]], { w: 2.4, taper: 0.1, color: WOOD, seed: seed + 3 });
      post(g, -6, -8, -6, -20, 2.4, seed + 4);
      post(g, 6, -9, 6, -20, 2.4, seed + 5);
      const reelCol = level >= 2 ? '#e0c070' : '#b08050';
      shape(g, [[-7, -24], [7, -24], [7, -16], [-7, -16]], reelCol, level >= 2 ? BRASS_D : '#6a4020', seed + 6, 1.6, 0.2);
      g.strokeStyle = '#d8c8a0';
      g.lineWidth = 0.8;
      for (let k = -5; k <= 5; k += 2) {
        g.beginPath();
        g.moveTo(k, -23);
        g.lineTo(k + 1, -17);
        g.stroke();
      }
      g.strokeStyle = INK;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(7, -20);
      g.lineTo(12, -24);
      g.lineTo(14, -22);
      g.stroke();
      lights.push([0, -20]);
      if (level >= 1) {
        post(g, -15, -7, -15, -34, 1.8, seed + 7);
        post(g, 14, -9, 14, -34, 1.8, seed + 8);
        const cl = shape(g, [[-19, -32], [18, -35], [16, -28], [-17, -26]], '#d8c8a0', '#8a7a58', seed + 9, 1.6, 0.4);
        g.save();
        g.clip(cl);
        g.fillStyle = 'rgba(160,50,40,0.75)';
        for (let x = -18; x < 20; x += 8) g.fillRect(x, -36, 4, 12);
        g.restore();
      }
      if (level >= 2) {
        brassBand(g, -6, -12, 5);
        brassBand(g, 6, -12, 5);
        brassBand(g, 0, 1, 30);
      }
      break;
    }
    case 'prism': {
      for (const [a, b] of [[[-13, 10], [-1, -22]], [[13, 9], [1, -22]], [[2, 14], [0, -20]]] as [Pt, Pt][]) post(g, a[0], a[1], b[0], b[1], 2.4, seed + a[0], BRASS_D);
      brassBand(g, 0, -22, 12);
      // glass prism seen in three faces
      const P: Pt[] = [[-9, -25], [9, -26], [1, -50]];
      const left = pathOf([[-9, -25], [0, -22], [1, -50]]);
      const right = pathOf([[0, -22], [9, -26], [1, -50]]);
      g.fillStyle = 'rgba(200,230,255,0.55)';
      g.fill(left);
      g.fillStyle = 'rgba(120,160,200,0.6)';
      g.fill(right);
      const rb = g.createLinearGradient(-6, -40, 6, -26);
      for (const [i, c] of ['#ff6a6a', '#ffd86a', '#8aff8a', '#6ad8ff', '#c88aff'].entries()) rb.addColorStop(i / 4, rgba(c, 0.45));
      g.fillStyle = rb;
      g.fill(pathOf([[-3, -26], [4, -27], [1, -44]]));
      brushLine(g, [...P, [0, -22]], 1.8, seed + 2);
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-6, -27);
      g.lineTo(0, -46);
      g.stroke();
      lights.push([1, -38]);
      if (level >= 1) banner(g, 12, -4, seed + 3);
      if (level >= 1) {
        ink(g, [[12, -4], [12, -18]], { w: 1.4, taper: 0.05, color: BRASS_D, seed: seed + 4 });
      }
      if (level >= 2) {
        g.strokeStyle = BRASS;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(1, -36, 12, 4, -0.1, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = INK;
        g.lineWidth = 0.8;
        g.stroke();
        g.strokeStyle = INK;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(-10, -16);
        g.lineTo(-18, -18);
        g.stroke();
        const p2: Pt[] = [[-22, -18], [-14, -18], [-18, -30]];
        g.fillStyle = 'rgba(200,230,255,0.6)';
        g.fill(pathOf(p2));
        brushLine(g, p2, 1.2, seed + 5);
        lights.push([-18, -23]);
      }
      break;
    }
    case 'sunstone': {
      const rows = 6;
      for (let i = 0; i < rows; i++) {
        const y0 = 8 - i * 9;
        const w0 = 26 - i * 2.6;
        const w1 = 26 - (i + 1) * 2.6;
        const off = (i % 2 ? 1 : -1) * 0.8;
        shape(g, [[-w0 / 2 + off, y0], [w0 / 2 + off, y0], [w1 / 2 + off, y0 - 9], [-w1 / 2 + off, y0 - 9]], '#c0b4a0', '#6a6052', seed + i * 3, 1.6, 0.9);
        g.strokeStyle = 'rgba(40,30,24,0.6)';
        g.lineWidth = 0.9;
        g.beginPath();
        const sx = (i % 2 ? -3 : 4) + off;
        g.moveTo(sx, y0);
        g.lineTo(sx, y0 - 9);
        g.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const r = rng(seed + 50 + i);
        g.fillStyle = r() < 0.5 ? '#5a7a3a' : '#3f5a2a';
        g.beginPath();
        g.ellipse(-12 + r() * 10, 6 - r() * 22, 1.6 + r() * 2.4, 1.2 + r(), 0, 0, Math.PI * 2);
        g.fill();
      }
      // gem cradle
      shape(g, [[-7, -46], [7, -47], [4, -52], [-4, -51]], BRASS, BRASS_D, seed + 30, 1.4, 0.2);
      lights.push([0, -58]);
      if (level >= 1) banner(g, 9, -18, seed + 31);
      if (level >= 2) {
        brassBand(g, 0, -10, 22);
        brassBand(g, 0, -36, 15);
        lights.push([-1, -23]);
      }
      break;
    }
  }
  return { img, lights };
}

export function towerSprite(kind: TowerKind, level: number): TowerSprite {
  const key = kind + level;
  let s = spriteCache.get(key);
  if (!s) {
    s = buildTowerSprite(kind, level);
    spriteCache.set(key, s);
  }
  return s;
}

export function towerLights(kind: TowerKind, level: number): Pt[] {
  return towerSprite(kind, level).lights;
}

/** Draws a tower centred on its tile at (x, y). Used on the map, in the shop and on the title screen. */
export function drawTower(ctx: Ctx, kind: TowerKind, level: number, x: number, y: number, time: number, aim = -Math.PI / 2, flash = 0): void {
  const spr = towerSprite(kind, level);
  ctx.drawImage(spr.img, x - AX, y - AY);
  ctx.save();
  ctx.translate(x, y);
  const seed = x * 0.37 + y * 0.11;
  switch (kind) {
    case 'wick':
      for (const [i, [lx, ly]] of spr.lights.entries()) flame(ctx, lx, ly, 2.4 + flash * 6 - i * 0.6, time, seed + i);
      break;
    case 'firefly': {
      for (const [j, [lx, ly]] of spr.lights.entries()) {
        const n = j === 0 ? 5 + level * 2 : 3;
        const rx = j === 0 ? 9 : 3;
        const ry = j === 0 ? 13 : 4;
        for (let i = 0; i < n; i++) {
          const a = time * (1.6 + (i % 3) * 0.7) + i * 2.1;
          const fx = lx + Math.cos(a) * rx * (0.4 + ((i * 37) % 10) / 16);
          const fy = ly + Math.sin(a * 1.3 + i) * ry;
          const on = 0.5 + 0.5 * Math.sin(time * 5 + i * 1.7);
          ctx.fillStyle = rgba('#e8ff8a', 0.4 + on * 0.6);
          ctx.fillRect(fx - 1, fy - 1, 2.2, 2.2);
        }
      }
      if (flash > 0) {
        ctx.fillStyle = rgba('#f0ffb0', Math.min(0.6, flash * 4));
        ctx.fill(pathOf(jarShape(0, -44, -10, 26)));
      }
      break;
    }
    case 'bell': {
      const bells: [number, number, number][] = [[0, -38, 1]];
      if (level >= 2) bells.push([9, -38, 0.55]);
      for (const [i, [bx, by, s]] of bells.entries()) {
        const swing = Math.sin(time * 4 + i) * 0.06 + Math.sin(time * 18) * flash * 3;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(swing);
        ctx.scale(s, s);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 3);
        ctx.stroke();
        const bp = new Path2D();
        bp.moveTo(-4, 4);
        bp.quadraticCurveTo(-5, 4, -6, 12);
        bp.quadraticCurveTo(-7, 17, -10, 19);
        bp.lineTo(10, 19);
        bp.quadraticCurveTo(7, 17, 6, 12);
        bp.quadraticCurveTo(5, 4, 4, 4);
        bp.closePath();
        const gr = ctx.createLinearGradient(-10, 0, 10, 0);
        gr.addColorStop(0, level >= 2 ? '#e8c870' : '#c08a3a');
        gr.addColorStop(0.35, level >= 2 ? '#fff0b0' : '#f0c878');
        gr.addColorStop(1, '#6a4418');
        ctx.fillStyle = gr;
        ctx.fill(bp);
        ctx.lineWidth = 1.8;
        ctx.stroke(bp);
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(0, 20, 2, 0, Math.PI * 2);
        ctx.fill();
        if (i === 0) {
          ctx.strokeStyle = '#c8b088';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(1, 19);
          ctx.quadraticCurveTo(6, 30, 11, 34);
          ctx.stroke();
        }
        ctx.restore();
      }
      break;
    }
    case 'kite': {
      const kites: [number, number][] = [[0, 1]];
      if (level >= 2) kites.push([1.1, 0.6]);
      for (const [k, s] of kites) {
        const dx = Math.cos(aim) * 10 + Math.sin(time * 1.3 + k) * 3 + k * -14;
        const kx = dx;
        const ky = -52 + Math.sin(time * 1.7 + k) * 3 + Math.sin(aim) * 4 + k * 8;
        ctx.strokeStyle = 'rgba(240,230,200,0.75)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.quadraticCurveTo(kx * 0.3, -30, kx, ky + 8 * s);
        ctx.stroke();
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(Math.sin(time * 2 + k) * 0.15 + Math.cos(aim) * 0.2);
        ctx.scale(s, s);
        const kp = pathOf([[0, -10], [7, -1], [0, 11], [-7, -2]]);
        gradFill(ctx, kp, '#ff9a4a', '#a82a1a', -7, -10, 7, 11);
        ctx.fillStyle = 'rgba(255,220,120,0.55)';
        ctx.fill(pathOf([[0, -10], [7, -1], [0, 0]]));
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.stroke(kp);
        ctx.strokeStyle = 'rgba(40,20,10,0.6)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(0, 11);
        ctx.moveTo(-7, -2);
        ctx.lineTo(7, -1);
        ctx.stroke();
        ctx.strokeStyle = '#e8603c';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 11);
        for (let i = 1; i < 5; i++) ctx.lineTo(Math.sin(time * 6 + i + k) * 3, 11 + i * 4);
        ctx.stroke();
        if (flash > 0) flame(ctx, 0, 2, 2 + flash * 10, time, k);
        ctx.restore();
      }
      break;
    }
    case 'prism': {
      const glint = (Math.sin(time * 1.4 + seed) + 1) / 2;
      ctx.fillStyle = rgba('#ffffff', 0.25 + glint * 0.5 + flash * 3);
      ctx.beginPath();
      ctx.arc(1, -44 + glint * 14, 1.6 + flash * 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sunstone': {
      const pulse = 1 + Math.sin(time * 2.2 + seed) * 0.08 + flash * 1.2;
      for (const [i, [lx, ly]] of spr.lights.entries()) {
        const s = (i === 0 ? 6.5 : 3.6) * pulse;
        const gp = pathOf([[lx, ly - s * 1.2], [lx + s * 0.85, ly - s * 0.2], [lx + s * 0.5, ly + s * 0.8], [lx - s * 0.5, ly + s * 0.8], [lx - s * 0.85, ly - s * 0.2]]);
        gradFill(ctx, gp, '#fff8d0', '#e09a20', lx - s, ly - s, lx + s, ly + s);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.stroke(gp);
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(lx - s * 0.4, ly - s * 0.3);
        ctx.lineTo(lx, ly - s * 0.9);
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

const TOWER_LIGHT: Record<TowerKind, string> = {
  wick: LANTERN,
  firefly: '#e8f07a',
  bell: '#ffe0a0',
  kite: '#ff9a4a',
  prism: '#fff0d0',
  sunstone: '#ffe070',
};

export function towerGlowColor(kind: TowerKind): string {
  return TOWER_LIGHT[kind];
}

/** Additive halos for a tower's flames; drawn after the night tint. */
export function drawTowerGlow(ctx: Ctx, kind: TowerKind, level: number, x: number, y: number, time: number, flash: number): void {
  const col = TOWER_LIGHT[kind];
  for (const [i, [lx, ly]] of towerLights(kind, level).entries()) {
    const r = (i === 0 ? 22 : 13) + flash * 50 + Math.sin(time * 9 + x) * 1.2;
    light(ctx, x + lx, y + ly, r, col, 0.55 + flash * 1.5);
  }
}

// ---------------------------------------------------------------- the Murk

const MURK = '#120d1e';
const SHEEN = '#3a2f6a';

function inkBody(ctx: Ctx, r: number, wobble: number, hit: number, squash = 0.86, amp = 0.09, n = 14): Path2D {
  const p = new Path2D();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + amp * Math.sin(wobble * 1.3 + i * 2.3) + amp * 0.6 * Math.sin(wobble * 0.7 + i * 4.1);
    const px = Math.cos(a) * r * k;
    const py = Math.sin(a) * r * k * squash + (Math.sin(a) > 0 ? Math.sin(a) * r * 0.08 : 0);
    if (i === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
  ctx.fillStyle = hit > 0 ? '#4a3a7a' : MURK;
  ctx.fill(p);
  return p;
}

function sheen(ctx: Ctx, r: number): void {
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, 0, -r * 0.3, -r * 0.35, r * 0.85);
  g.addColorStop(0, rgba(SHEEN, 0.95));
  g.addColorStop(0.6, rgba(SHEEN, 0.35));
  g.addColorStop(1, rgba(SHEEN, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(-r * 0.25, -r * 0.3, r * 0.7, r * 0.55, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,210,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.42, -r * 0.48, Math.max(0.8, r * 0.13), Math.max(0.5, r * 0.07), -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function glints(ctx: Ctx, r: number, angle: number, size: number, color = '#e8e2ff'): void {
  const fx = Math.cos(angle) * r * 0.32;
  const fy = Math.sin(angle) * r * 0.18 - r * 0.12;
  ctx.fillStyle = color;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(fx + s * r * 0.26, fy + (s > 0 ? -0.4 : 0.3), size * (s > 0 ? 1 : 0.85), size * 0.5, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drips(ctx: Ctx, r: number, wobble: number, n: number, len: number): void {
  ctx.fillStyle = MURK;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = (t - 0.5) * r * 1.6;
    const l = len * (0.55 + 0.45 * Math.sin(wobble * 2 + i * 2.4));
    const y0 = Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * r * 0.86;
    const w = r * 0.16;
    ctx.beginPath();
    ctx.moveTo(x - w, y0 - 2);
    ctx.quadraticCurveTo(x - w * 0.4, y0 + l * 0.6, x, y0 + l);
    ctx.quadraticCurveTo(x + w * 0.4, y0 + l * 0.6, x + w, y0 - 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y0 + l, w * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draws one creature of the Murk at the origin (caller translates). */
export function drawEnemyShape(ctx: Ctx, kind: EnemyKind, wobble: number, angle: number, hitFlash = 0): void {
  const def = ENEMIES[kind];
  const r = def.radius;
  if (!def.flying) shadow(ctx, 1.5, r * 0.85, r * 1.05, r * 0.32, 0.4);
  switch (kind) {
    case 'smudge':
    case 'blotch':
    case 'droplet': {
      drips(ctx, r, wobble, kind === 'droplet' ? 2 : 4, r * 0.55);
      if (kind === 'droplet') {
        ctx.save();
        ctx.rotate(angle + Math.PI);
        ctx.fillStyle = hitFlash > 0 ? '#4a3a7a' : MURK;
        ctx.beginPath();
        ctx.moveTo(r * 1.8, 0);
        ctx.quadraticCurveTo(r * 0.6, -r * 0.9, 0, -r * 0.9);
        ctx.arc(0, 0, r * 0.9, -Math.PI / 2, Math.PI / 2, true);
        ctx.quadraticCurveTo(r * 0.6, r * 0.9, r * 1.8, 0);
        ctx.fill();
        ctx.restore();
      } else inkBody(ctx, r, wobble, hitFlash);
      sheen(ctx, r);
      if (kind === 'blotch') {
        ctx.strokeStyle = 'rgba(120,100,200,0.55)';
        ctx.lineWidth = 1;
        for (const [bx, by, br] of [[r * 0.3, r * 0.15, 2.4], [-r * 0.1, r * 0.35, 1.6], [r * 0.45, -r * 0.3, 1.3]]) {
          ctx.beginPath();
          ctx.arc(bx + Math.sin(wobble + bx) * 0.6, by, br, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(80,60,140,0.8)';
        ctx.beginPath();
        ctx.moveTo(-r * 0.1, -r * 0.8);
        ctx.quadraticCurveTo(r * 0.15, 0, -r * 0.05, r * 0.8);
        ctx.stroke();
      }
      glints(ctx, r, angle, kind === 'droplet' ? 1.1 : 1.7);
      break;
    }
    case 'skitter': {
      ctx.fillStyle = MURK;
      for (let i = 0; i < 3; i++) {
        for (const side of [-1, 1]) {
          const base = angle + side * (Math.PI / 2) + (i - 1) * 0.55 * side;
          const kick = Math.sin(wobble * 1.6 + i * 2 + (side > 0 ? 1.5 : 0)) * 0.35;
          const a = base + kick;
          const kx = Math.cos(a) * (r + 3);
          const ky = Math.sin(a) * (r + 3) * 0.8 - 2;
          ink(ctx, [[0, 0], [kx, ky], [Math.cos(a) * (r + 7), Math.sin(a) * (r + 7) * 0.8 + 3]], { w: 1.8, taper: 0.4, wob: 0, vary: 0, step: 4, color: MURK });
        }
      }
      inkBody(ctx, r, wobble, hitFlash, 0.8, 0.14, 11);
      sheen(ctx, r);
      glints(ctx, r, angle, 1.3, '#ffd0b0');
      break;
    }
    case 'hulk': {
      drips(ctx, r, wobble * 0.6, 5, r * 0.4);
      const p = inkBody(ctx, r, wobble * 0.5, hitFlash, 0.84, 0.05, 16);
      sheen(ctx, r);
      // dried, cracked crust: the armour
      ctx.save();
      ctx.clip(p);
      const plates: Pt[][] = [
        [[-r * 0.7, -r * 0.55], [-r * 0.1, -r * 0.85], [r * 0.05, -r * 0.25], [-r * 0.55, -r * 0.05]],
        [[r * 0.15, -r * 0.8], [r * 0.75, -r * 0.45], [r * 0.6, r * 0.05], [r * 0.15, -r * 0.2]],
        [[-r * 0.5, r * 0.1], [r * 0.05, -r * 0.1], [r * 0.25, r * 0.4], [-r * 0.3, r * 0.5]],
      ];
      for (const pl of plates) {
        const pp = pathOf(pl);
        gradFill(ctx, pp, '#5a5060', '#2a2430', pl[0][0], pl[0][1], pl[2][0], pl[2][1]);
        ctx.strokeStyle = MURK;
        ctx.lineWidth = 1.4;
        ctx.stroke(pp);
        ctx.strokeStyle = 'rgba(200,190,220,0.3)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(pl[0][0] + 1, pl[0][1] + 1);
        ctx.lineTo(pl[1][0], pl[1][1] + 1);
        ctx.stroke();
      }
      ctx.restore();
      glints(ctx, r, angle, 1.9, '#ffe0a8');
      break;
    }
    case 'moth': {
      const flap = Math.abs(Math.sin(wobble * 2.2));
      shadow(ctx, 6, 16, r * 0.9, r * 0.28, 0.25);
      ctx.save();
      ctx.rotate(angle + Math.PI / 2);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side * (0.45 + flap * 0.6), 1);
        const wing = new Path2D();
        wing.moveTo(1, -3);
        wing.quadraticCurveTo(10, -16, 15, -8);
        wing.lineTo(12, -4);
        wing.lineTo(14, 0);
        wing.quadraticCurveTo(12, 5, 7, 3);
        wing.quadraticCurveTo(9, 10, 4, 10);
        wing.quadraticCurveTo(2, 6, 1, 3);
        wing.closePath();
        ctx.fillStyle = hitFlash > 0 ? '#5a4a8a' : '#1e1630';
        ctx.fill(wing);
        ctx.strokeStyle = MURK;
        ctx.lineWidth = 1.2;
        ctx.stroke(wing);
        ctx.fillStyle = 'rgba(200,190,240,0.55)';
        ctx.beginPath();
        ctx.arc(9, -6, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(SHEEN, 0.9);
        ctx.beginPath();
        ctx.ellipse(6, -7, 3, 1.5, -0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = MURK;
      ctx.beginPath();
      ctx.ellipse(0, 1, 2.6, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = MURK;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-1, -5);
      ctx.quadraticCurveTo(-4, -10, -6, -10);
      ctx.moveTo(1, -5);
      ctx.quadraticCurveTo(4, -10, 6, -11);
      ctx.stroke();
      ctx.fillStyle = '#e8e2ff';
      ctx.fillRect(-1.8, -6, 1.2, 0.9);
      ctx.fillRect(0.7, -6.2, 1.2, 0.9);
      ctx.restore();
      break;
    }
    case 'warden':
    case 'matron': {
      const big = kind === 'matron';
      drips(ctx, r, wobble * 0.5, big ? 9 : 6, r * 0.45);
      // crown of ink spikes, uneven
      ctx.fillStyle = MURK;
      const spikes = big ? 7 : 5;
      for (let i = 0; i < spikes; i++) {
        const a = -Math.PI / 2 + (i - (spikes - 1) / 2) * 0.38 + Math.sin(wobble * 0.4 + i) * 0.04;
        const len = r * (0.5 + ((i * 7) % 5) * 0.09);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.16) * r * 0.85, Math.sin(a - 0.16) * r * 0.75);
        ctx.quadraticCurveTo(Math.cos(a) * (r + len * 0.5), Math.sin(a) * (r + len * 0.5), Math.cos(a + 0.05) * (r + len), Math.sin(a + 0.05) * (r * 0.75 + len));
        ctx.lineTo(Math.cos(a + 0.16) * r * 0.85, Math.sin(a + 0.16) * r * 0.75);
        ctx.fill();
      }
      inkBody(ctx, r, wobble * 0.4, hitFlash, 0.84, 0.06, 18);
      sheen(ctx, r);
      if (big) {
        ctx.fillStyle = rgba(SHEEN, 0.7);
        for (let i = 0; i < 4; i++) {
          const a = wobble * 0.3 + (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.0, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = MURK;
        }
        ctx.strokeStyle = 'rgba(230,220,255,0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.25, r * 0.2);
        ctx.quadraticCurveTo(0, r * 0.32, r * 0.3, r * 0.16);
        ctx.stroke();
      }
      glints(ctx, r, angle, big ? 3.2 : 2.6, big ? '#ffd0e0' : '#e8e2ff');
      break;
    }
  }
}

export function drawEnemy(ctx: Ctx, e: Enemy): void {
  const def = ENEMIES[e.kind];
  const lift = def.flying ? -10 + Math.sin(e.wobble) * 2 : Math.abs(Math.sin(e.wobble)) * -1.5;
  ctx.save();
  ctx.translate(e.x, e.y + lift);
  drawEnemyShape(ctx, e.kind, e.wobble, e.angle, e.hitFlash);
  if (e.slowFactor < 1) {
    ctx.strokeStyle = 'rgba(230,240,255,0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.ellipse(0, def.radius * 0.5, def.radius + 5, (def.radius + 5) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  if (e.hp < e.maxHp) {
    const w = def.boss ? 46 : Math.max(16, def.radius * 2);
    const x = Math.round(e.x - w / 2);
    const y = Math.round(e.y + lift - def.radius - (def.boss ? 24 : 10));
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1.5, y - 1.5, w + 3, 6);
    ctx.fillStyle = '#3a2a3a';
    ctx.fillRect(x, y, w, 3);
    const k = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = k > 0.5 ? '#e8d5a8' : k > 0.25 ? '#e8a84a' : '#c84a2a';
    ctx.fillRect(x, y, w * k, 3);
  }
}

export { MURK };
