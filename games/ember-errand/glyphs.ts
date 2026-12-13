/**
 * Cut-paper capitals and digits for the Ember Errand title and level numbers. Each glyph is a
 * faceted outline on a 100-unit-tall grid (curves are a few straight snips, the way scissors
 * cut them) plus optional counters. Drawn as two layers: a dark backing and a coloured face.
 */
import { cutOutline, grain, polyPath, rng, type Ctx, type Pt } from './paper';

interface Glyph {
  w: number;
  outer: Pt[];
  holes?: Pt[][];
}

const G: Record<string, Glyph> = {
  E: { w: 62, outer: [[0, 0], [62, 0], [60, 22], [26, 22], [26, 39], [54, 38], [55, 60], [26, 60], [26, 78], [63, 77], [62, 100], [0, 100]] },
  M: { w: 86, outer: [[0, 100], [3, 0], [29, 0], [43, 44], [57, 0], [83, 0], [86, 100], [63, 100], [61, 46], [49, 84], [37, 84], [24, 46], [22, 100]] },
  N: { w: 72, outer: [[0, 100], [0, 0], [24, 0], [50, 50], [49, 0], [72, 0], [72, 100], [50, 100], [23, 47], [24, 100]] },
  R: { w: 68, outer: [[0, 0], [42, 0], [58, 6], [66, 19], [66, 36], [58, 48], [45, 54], [68, 100], [42, 100], [24, 59], [24, 100], [0, 100]], holes: [[[24, 20], [38, 20], [44, 26], [44, 34], [38, 40], [24, 40]]] },
  B: { w: 70, outer: [[0, 0], [44, 0], [58, 5], [64, 15], [64, 32], [56, 44], [66, 52], [70, 66], [70, 82], [62, 95], [46, 100], [0, 100]], holes: [[[24, 18], [38, 18], [42, 23], [42, 32], [37, 38], [24, 38]], [[24, 56], [40, 56], [46, 62], [46, 75], [40, 82], [24, 82]]] },
  D: { w: 73, outer: [[0, 0], [38, 0], [56, 6], [68, 20], [73, 40], [73, 60], [68, 80], [56, 94], [38, 100], [0, 100]], holes: [[[24, 20], [34, 20], [44, 26], [49, 40], [49, 60], [44, 74], [34, 80], [24, 80]]] },
  A: { w: 78, outer: [[0, 100], [26, 0], [52, 0], [78, 100], [54, 100], [49, 80], [29, 80], [24, 100]], holes: [[[33, 61], [45, 61], [39, 33]]] },
  '0': { w: 64, outer: [[18, 0], [46, 0], [60, 12], [64, 34], [64, 66], [60, 88], [46, 100], [18, 100], [4, 88], [0, 66], [0, 34], [4, 12]], holes: [[[25, 20], [39, 20], [42, 30], [42, 70], [39, 80], [25, 80], [22, 70], [22, 30]]] },
  '1': { w: 46, outer: [[4, 22], [26, 0], [44, 0], [44, 100], [22, 100], [22, 32], [10, 40]] },
  '2': { w: 62, outer: [[2, 24], [10, 6], [28, 0], [46, 2], [58, 12], [62, 28], [58, 44], [32, 78], [62, 78], [62, 100], [0, 100], [0, 84], [36, 44], [38, 30], [32, 22], [24, 22], [20, 32], [2, 32]] },
  '3': { w: 64, outer: [[2, 14], [18, 2], [36, 0], [54, 6], [62, 20], [60, 36], [50, 48], [62, 58], [64, 76], [56, 92], [38, 100], [18, 100], [2, 90], [6, 72], [20, 80], [34, 80], [42, 72], [40, 62], [28, 58], [22, 58], [22, 40], [30, 40], [38, 34], [40, 26], [34, 20], [22, 20], [12, 28]] },
  '4': { w: 68, outer: [[36, 0], [58, 0], [58, 60], [68, 60], [68, 80], [58, 80], [58, 100], [36, 100], [36, 80], [0, 80], [0, 62]], holes: [[[36, 30], [17, 60], [36, 60]]] },
  '5': { w: 66, outer: [[8, 0], [60, 0], [58, 22], [28, 22], [26, 38], [42, 36], [58, 44], [66, 62], [62, 84], [48, 98], [26, 100], [8, 94], [0, 80], [18, 72], [28, 80], [40, 78], [44, 66], [38, 56], [26, 56], [18, 62], [4, 56]] },
  '6': { w: 66, outer: [[46, 0], [54, 18], [34, 22], [26, 34], [24, 42], [38, 38], [54, 42], [64, 56], [66, 74], [58, 92], [40, 100], [22, 100], [6, 90], [0, 70], [0, 44], [6, 22], [20, 6]], holes: [[[24, 62], [30, 56], [40, 56], [44, 64], [44, 76], [38, 82], [28, 82], [23, 74]]] },
  '7': { w: 64, outer: [[0, 0], [64, 0], [64, 18], [36, 100], [12, 100], [40, 22], [0, 22]] },
  '8': { w: 64, outer: [[32, 0], [50, 4], [60, 16], [58, 34], [50, 46], [62, 58], [64, 76], [56, 92], [34, 100], [14, 96], [2, 82], [2, 62], [12, 48], [6, 36], [6, 18], [16, 4]], holes: [[[26, 18], [38, 18], [42, 26], [38, 36], [26, 36], [22, 26]], [[24, 58], [40, 58], [44, 68], [40, 80], [24, 80], [20, 68]]] },
};
G['9'] = { w: 66, outer: G['6'].outer.map(([x, y]) => [66 - x, 100 - y] as Pt), holes: G['6'].holes!.map((h) => h.map(([x, y]) => [66 - x, 100 - y] as Pt)) };

export interface CutStyle {
  face: string | ((h: number) => CanvasGradient | string);
  back: string;
  /** Backing offset in px. */
  offset?: number;
  /** Letter spacing in glyph units (negative overlaps). */
  track?: number;
  seed?: number;
  /** Max random tilt per letter, radians. */
  tilt?: number;
  /** Max random vertical hop per letter, px. */
  hop?: number;
}

export function wordWidth(text: string, size: number, track = 4): number {
  let w = 0;
  for (const ch of text) w += ((G[ch]?.w ?? 40) + track) * (size / 100);
  return w - track * (size / 100);
}

interface Placed {
  ch: string;
  x: number;
  y: number;
  rot: number;
  seed: number;
}

/** Lays out `text` with its top-left at (x, y) and draws each letter as layered cut paper. Returns letter centres. */
export function drawCutWord(ctx: Ctx, text: string, x: number, y: number, size: number, st: CutStyle): Array<{ x: number; y: number; w: number }> {
  const k = size / 100;
  const r = rng(st.seed ?? 5);
  const track = st.track ?? 4;
  const placed: Placed[] = [];
  let cx = x;
  for (const ch of text) {
    const g = G[ch];
    if (!g) {
      cx += (40 + track) * k;
      continue;
    }
    placed.push({ ch, x: cx, y: y + (r() - 0.5) * 2 * (st.hop ?? 0), rot: (r() - 0.5) * 2 * (st.tilt ?? 0), seed: Math.floor(r() * 1e6) });
    cx += (g.w + track) * k;
  }
  const off = st.offset ?? 3;
  const centres: Array<{ x: number; y: number; w: number }> = [];
  for (const p of placed) {
    const g = G[p.ch];
    const w = g.w * k;
    ctx.save();
    ctx.translate(p.x + w / 2, p.y + size / 2);
    ctx.rotate(p.rot);
    const tf = (pts: Pt[]): Pt[] => pts.map(([px, py]) => [(px - g.w / 2) * k, (py - 50) * k] as Pt);
    const jag = Math.max(0.5, size / 70);
    const outer = cutOutline(tf(g.outer), p.seed, jag, Math.max(8, size / 6));
    const holes = (g.holes ?? []).map((h, i) => cutOutline(tf(h), p.seed + i + 1, jag * 0.7, Math.max(6, size / 8)));
    const backOuter = cutOutline(tf(g.outer), p.seed + 50, jag * 1.2, Math.max(8, size / 6)).map(([px, py]) => [px * 1.02 + off * 0.6, py * 1.02 + off] as Pt);
    const backHoles = (g.holes ?? []).map((h, i) => cutOutline(tf(h), p.seed + 60 + i, jag, Math.max(6, size / 8)).map(([px, py]) => [px * 0.96 + off * 0.6, py * 0.96 + off] as Pt));
    layer(ctx, backOuter, backHoles, st.back, size, 0.32);
    const face = typeof st.face === 'function' ? st.face(size) : st.face;
    layer(ctx, outer, holes, face, size, 0);
    ctx.restore();
    centres.push({ x: p.x + w / 2, y: p.y, w });
  }
  return centres;
}

function layer(ctx: Ctx, outer: Pt[], holes: Pt[][], fill: string | CanvasGradient, size: number, shadowA: number): void {
  const path = new Path2D();
  polyPath(path, outer);
  for (const h of holes) polyPath(path, h);
  ctx.save();
  if (shadowA > 0) {
    ctx.shadowColor = `rgba(30,30,45,${shadowA})`;
    ctx.shadowBlur = Math.max(3, size / 22);
    ctx.shadowOffsetX = Math.max(2, size / 40);
    ctx.shadowOffsetY = Math.max(2.5, size / 30);
  } else {
    ctx.shadowColor = 'rgba(30,30,45,0.18)';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetX = 0.8;
    ctx.shadowOffsetY = 1;
  }
  ctx.fillStyle = fill;
  ctx.fill(path, 'evenodd');
  ctx.restore();
  ctx.save();
  ctx.clip(path, 'evenodd');
  grain(ctx, -size, -size, size * 2, size * 2, 0.8);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = Math.max(0.6, size / 110);
  ctx.stroke(path);
  ctx.restore();
}

/** Cut-paper number centred on (x, y). */
export function drawCutNumber(ctx: Ctx, n: number | string, x: number, y: number, size: number, st: CutStyle): void {
  const s = String(n);
  const w = wordWidth(s, size, st.track ?? 2);
  drawCutWord(ctx, s, x - w / 2, y - size / 2, size, { track: 2, ...st });
}
