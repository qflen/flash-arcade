/**
 * Kettle Rattle's stationery: ballpoint, felt-tip, pencil and highlighter strokes, plus a
 * hand-built single-stroke glyph set. Everything on screen is drawn through these so the
 * game looks like it was doodled in the back of a maths book.
 */

export type Pt = [number, number];

export const PAPER = '#fbfaf3';
export const FEINT = '#b8d4ee';
export const MARGIN = '#f08a8a';
export const BLUE = '#1f3c9a';
export const PENCIL = '#6b6b6b';
export const RED = '#e8322e';
export const GREEN = '#2fa84a';
export const ORANGE = '#ff9a1c';
export const HILITE = '#fff24a';
export const FELT_BLACK = '#1c1a1e';

type Ctx = CanvasRenderingContext2D;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable pseudo-random 0..1 for any number. */
export function hash(n: number): number {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth 1D value noise in -1..1. */
export function noise(x: number, seed = 0): number {
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  const a = hash(i + seed * 131.7) * 2 - 1;
  const b = hash(i + 1 + seed * 131.7) * 2 - 1;
  return a + (b - a) * s;
}

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function resample(pts: Pt[], step: number): Pt[] {
  if (pts.length < 2) return pts.slice();
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

export interface StrokeOpts {
  /** Base width in px. */
  w?: number;
  /** Width variation 0..1 (pen pressure). */
  vary?: number;
  /** Perpendicular wobble in px. */
  wob?: number;
  seed?: number;
  color?: string;
  alpha?: number;
  /** Taper fraction at each end. */
  taper?: number;
  /** Key the wobble to world position instead of arc length, so long scrolling lines stay still. */
  world?: boolean;
  step?: number;
}

/** Fills a variable-width ribbon around a centreline: the basis of every pen in the game. */
export function ribbon(ctx: Ctx, pts: Pt[], o: StrokeOpts = {}): void {
  const w = o.w ?? 2;
  const vary = o.vary ?? 0.25;
  const wob = o.wob ?? 0.6;
  const seed = o.seed ?? 1;
  const taper = o.taper ?? 0.12;
  const P = resample(pts, o.step ?? 3);
  if (P.length < 2) return;
  const acc = [0];
  for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = acc[acc.length - 1] || 1;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(P.length - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    const nx = -dy;
    const ny = dx;
    const key = o.world ? (P[i][0] * 0.9 + P[i][1] * 0.35) : acc[i];
    const t = acc[i] / L;
    let tw = 1;
    if (taper > 0 && L > 12) {
      if (t < taper) tw = 0.45 + 0.55 * (t / taper);
      else if (t > 1 - taper) tw = 0.45 + 0.55 * ((1 - t) / taper);
    }
    const width = Math.max(0.3, w * tw * (1 + vary * noise(key / 14, seed)));
    const off = wob * noise(key / 26, seed + 7);
    const cx = P[i][0] + nx * off;
    const cy = P[i][1] + ny * off;
    left.push([cx + (nx * width) / 2, cy + (ny * width) / 2]);
    right.push([cx - (nx * width) / 2, cy - (ny * width) / 2]);
  }
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (const p of left) ctx.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * (o.alpha ?? 1);
  ctx.fillStyle = o.color ?? BLUE;
  ctx.fill();
  ctx.globalAlpha = prev;
}

/** Blue ballpoint: uneven ink from a second offset pass, pressure 1.5-2.5 px, the odd blob where the pen lands. */
export function ballpoint(ctx: Ctx, pts: Pt[], o: StrokeOpts & { blob?: boolean } = {}): void {
  if (pts.length < 2) return;
  const seed = o.seed ?? 1;
  const w = o.w ?? 2;
  const color = o.color ?? BLUE;
  const alpha = o.alpha ?? 1;
  ribbon(ctx, pts, { wob: 0.55, vary: 0.25, taper: 0.08, ...o, w, seed, color, alpha: 0.9 * alpha });
  const shifted = pts.map(([x, y]) => [x + 0.5, y + 0.35] as Pt);
  ribbon(ctx, shifted, { wob: 0.55, vary: 0.4, taper: 0.2, ...o, w: w * 0.55, seed: seed + 3, color, alpha: 0.6 * alpha });
  if ((o.blob ?? true) && hash(seed * 3.1) < 0.3) {
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * 0.85 * alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pts[0][0] + 0.3, pts[0][1], w * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = prev;
  }
}

/** Grey pencil: thin, grainy, two light passes. */
export function pencil(ctx: Ctx, pts: Pt[], o: StrokeOpts = {}): void {
  if (pts.length < 2) return;
  const seed = o.seed ?? 5;
  const w = o.w ?? 1.1;
  const a = o.alpha ?? 0.7;
  ribbon(ctx, pts, { wob: 0.7, vary: 0.5, taper: 0.2, ...o, w, seed, color: o.color ?? PENCIL, alpha: a * 0.65 });
  const shifted = pts.map(([x, y]) => [x - 0.4, y + 0.5] as Pt);
  ribbon(ctx, shifted, { wob: 0.9, vary: 0.6, taper: 0.3, ...o, w: w * 0.7, seed: seed + 9, color: o.color ?? PENCIL, alpha: a * 0.45 });
}

/** Felt-tip line: a broad stroke with darker streaks along its length where the nib dragged. */
export function felt(ctx: Ctx, pts: Pt[], o: StrokeOpts = {}): void {
  if (pts.length < 2) return;
  const w = o.w ?? 4;
  const seed = o.seed ?? 11;
  const color = o.color ?? RED;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'multiply';
  ribbon(ctx, pts, { wob: 0.5, vary: 0.12, taper: 0.04, ...o, w, seed, color, alpha: 0.82 * (o.alpha ?? 1) });
  for (let s = 0; s < 2; s++) {
    const off = (s ? 0.28 : -0.22) * w;
    const P = resample(pts, 3);
    const lane: Pt[] = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(P.length - 1, i + 1)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - ((b[1] - a[1]) / d) * off, p[1] + ((b[0] - a[0]) / d) * off];
    });
    ribbon(ctx, lane, { wob: 0.4, vary: 0.6, taper: 0.2, w: w * 0.22, seed: seed + 17 * (s + 1), color, alpha: 0.35 * (o.alpha ?? 1), world: o.world });
  }
  ctx.globalCompositeOperation = prevOp;
}

export interface FillOpts {
  angle?: number;
  spacing?: number;
  seed?: number;
  alpha?: number;
  /** Px the colouring-in spills past the outline on one side. */
  overshoot?: number;
  width?: number;
}

/** Felt-tip colouring-in: visible parallel streaks clipped to the shape, with gaps and a little spill. */
export function feltFill(ctx: Ctx, path: Path2D, box: [number, number, number, number], color: string, o: FillOpts = {}): void {
  const ang = o.angle ?? -0.9;
  const sp = o.spacing ?? 3;
  const r = rng(o.seed ?? 21);
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0) / 2 + 4;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const lines: [number, number, number, number, number][] = [];
  for (let s = -R; s < R; s += sp * (0.85 + r() * 0.3)) {
    const px = cx - dy * s;
    const py = cy + dx * s;
    const a = -R + r() * 6;
    const b = R - r() * 6;
    if (r() < 0.12) {
      const gap = a + (b - a) * (0.3 + r() * 0.4);
      lines.push([px + dx * a, py + dy * a, px + dx * (gap - 3), py + dy * (gap - 3), r()]);
      lines.push([px + dx * (gap + 2), py + dy * (gap + 2), px + dx * b, py + dy * b, r()]);
    } else lines.push([px + dx * a, py + dy * a, px + dx * b, py + dy * b, r()]);
  }
  const draw = (filter: (v: number) => boolean, alpha: number): void => {
    for (const [ax, ay, bx, by, v] of lines) {
      if (!filter(v)) continue;
      ctx.globalAlpha = alpha * (0.75 + v * 0.35);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx + (v - 0.5) * 1.5, by + (v - 0.5) * 1.5);
      ctx.stroke();
    }
  };
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = color;
  ctx.lineWidth = o.width ?? sp * 1.15;
  ctx.lineCap = 'round';
  ctx.save();
  ctx.clip(path);
  draw(() => true, o.alpha ?? 0.7);
  ctx.restore();
  const os = o.overshoot ?? 1.5;
  if (os > 0) {
    ctx.translate(os * 0.8, -os * 0.6);
    ctx.clip(path);
    draw((v) => v < 0.3, (o.alpha ?? 0.7) * 0.8);
  }
  ctx.restore();
}

/** Pencil shading: loose parallel scribbles clipped to a path. */
export function pencilHatch(ctx: Ctx, path: Path2D | null, box: [number, number, number, number], o: FillOpts = {}): void {
  const ang = o.angle ?? 0.9;
  const sp = o.spacing ?? 4;
  const r = rng(o.seed ?? 31);
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0) / 2 + 2;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  ctx.save();
  if (path) ctx.clip(path);
  ctx.strokeStyle = PENCIL;
  ctx.lineWidth = o.width ?? 0.9;
  ctx.lineCap = 'round';
  for (let s = -R; s < R; s += sp * (0.75 + r() * 0.5)) {
    const px = cx - dy * s;
    const py = cy + dx * s;
    const a = -R * (0.6 + r() * 0.4);
    const b = R * (0.6 + r() * 0.4);
    ctx.globalAlpha = (o.alpha ?? 0.5) * (0.6 + r() * 0.5);
    ctx.beginPath();
    ctx.moveTo(px + dx * a, py + dy * a);
    ctx.lineTo(px + dx * b + (r() - 0.5), py + dy * b + (r() - 0.5));
    ctx.stroke();
  }
  ctx.restore();
}

/** A yellow highlighter swipe behind text: translucent, streaky, never quite straight. */
export function highlighter(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 41, color = HILITE): void {
  const r = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const tilt = (r() - 0.5) * 4;
  const passes = 2;
  for (let p = 0; p < passes; p++) {
    const yy = y + (p ? h * 0.18 : 0) + (r() - 0.5) * 2;
    const hh = h * (p ? 0.7 : 0.85);
    ctx.globalAlpha = p ? 0.32 : 0.55;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - 3 + r() * 3, yy + tilt * 0.5);
    ctx.lineTo(x + w + r() * 5, yy - tilt * 0.5 + (r() - 0.5) * 2);
    ctx.lineTo(x + w + 2 + r() * 5, yy + hh - tilt * 0.5);
    ctx.lineTo(x - 2 + r() * 3, yy + hh + tilt * 0.5 + (r() - 0.5) * 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = '#d9c500';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.15);
  ctx.lineTo(x + w + 3, y + h * 0.12 - tilt * 0.5);
  ctx.moveTo(x + 1, y + h * 0.88);
  ctx.lineTo(x + w + 4, y + h * 0.85 - tilt * 0.5);
  ctx.stroke();
  ctx.restore();
}

/** Points of a hand-drawn circle that overshoots where it started. */
export function circlePts(cx: number, cy: number, r: number, seed = 1, overlap = 0.18, sy = 1): Pt[] {
  const st = hash(seed * 7.7) * Math.PI * 2;
  const n = Math.max(14, Math.ceil(r * 1.1));
  const pts: Pt[] = [];
  const total = Math.PI * 2 * (1 + overlap);
  for (let i = 0; i <= n * (1 + overlap); i++) {
    const a = st + (i / n) * Math.PI * 2;
    if (a - st > total) break;
    const k = 1 + 0.05 * noise(i * 0.5, seed) + (i / n) * 0.04;
    pts.push([cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k * sy]);
  }
  return pts;
}

/** Wobbly rectangle drawn as four separate strokes that overshoot at the corners. */
export function boxPts(x: number, y: number, w: number, h: number, seed = 1): Pt[][] {
  const r = rng(seed);
  const o = () => 2 + r() * 4;
  const j = () => (r() - 0.5) * 2.5;
  return [
    [[x - o(), y + j()], [x + w + o(), y + j()]],
    [[x + w + j(), y - o()], [x + w + j(), y + h + o()]],
    [[x + w + o(), y + h + j()], [x - o(), y + h + j()]],
    [[x + j(), y + h + o()], [x + j(), y - o()]],
  ];
}

// ------------------------------------------------------------------ glyphs

/**
 * Single-stroke handwriting, drawn on a 10-unit cap height. Baseline y = 10, x-height y = 4,
 * descenders to y = 13. Paths use M, L and Q only.
 */
const G: Record<string, [number, string]> = {
  A: [7, 'M0 10 L3.5 0 L7 10 M1.4 6.3 L5.6 6.3'],
  B: [6.2, 'M1 10 L1 0 L3.5 0 Q5.8 0 5.8 2.5 Q5.8 4.8 3.5 4.8 L1 4.8 M3.5 4.8 Q6.2 4.8 6.2 7.4 Q6.2 10 3.5 10 L1 10'],
  C: [6.2, 'M5.8 1.6 Q5 0 3.3 0 Q0.4 0 0.4 5 Q0.4 10 3.3 10 Q5 10 5.8 8.4'],
  D: [6.6, 'M1 0 L1 10 L2.8 10 Q6.2 10 6.2 5 Q6.2 0 2.8 0 L1 0'],
  E: [5.8, 'M5.4 0 L1 0 L1 10 L5.4 10 M1 4.8 L4.4 4.8'],
  F: [5.6, 'M5.4 0 L1 0 L1 10 M1 4.8 L4.4 4.8'],
  G: [6.8, 'M5.9 1.6 Q5 0 3.3 0 Q0.4 0 0.4 5 Q0.4 10 3.3 10 Q6.2 10 6.2 5.8 L3.6 5.8'],
  H: [6.6, 'M1 0 L1 10 M5.6 0 L5.6 10 M1 5 L5.6 5'],
  I: [3, 'M1.5 0 L1.5 10 M0.2 0 L2.8 0 M0.2 10 L2.8 10'],
  J: [5.2, 'M4.4 0 L4.4 6.8 Q4.4 10 2.3 10 Q0.6 10 0.3 8.2'],
  K: [6.2, 'M1 0 L1 10 M5.6 0 L1.2 6 M2.8 4.2 L5.8 10'],
  L: [5.4, 'M1 0 L1 10 L5 10'],
  M: [7.8, 'M0.6 10 L1 0 L3.8 6.2 L6.6 0 L7 10'],
  N: [6.6, 'M1 10 L1 0 L5.6 10 L5.6 0'],
  O: [6.8, 'M3.3 0 Q0.4 0 0.4 5 Q0.4 10 3.3 10 Q6.2 10 6.2 5 Q6.2 0 3.3 0'],
  P: [6.2, 'M1 10 L1 0 L3.2 0 Q5.8 0 5.8 2.7 Q5.8 5.4 3.2 5.4 L1 5.4'],
  Q: [6.8, 'M3.3 0 Q0.4 0 0.4 5 Q0.4 10 3.3 10 Q6.2 10 6.2 5 Q6.2 0 3.3 0 M3.8 7.2 L6.4 10.6'],
  R: [6.4, 'M1 10 L1 0 L3.2 0 Q5.8 0 5.8 2.7 Q5.8 5.4 3.2 5.4 L1 5.4 M3.2 5.4 L5.8 10'],
  S: [6, 'M5.2 1.4 Q4.4 0 2.9 0 Q0.6 0 0.6 2.4 Q0.6 4.4 2.9 5 Q5.4 5.6 5.4 7.6 Q5.4 10 2.9 10 Q1 10 0.3 8.4'],
  T: [6.4, 'M0.2 0 L6 0 M3.1 0 L3.1 10'],
  U: [6.6, 'M1 0 L1 6.6 Q1 10 3.2 10 Q5.4 10 5.4 6.6 L5.4 0'],
  V: [6.6, 'M0.4 0 L3.2 10 L6 0'],
  W: [8.6, 'M0.2 0 L1.9 10 L4.2 3.8 L6.4 10 L8.2 0'],
  X: [6.2, 'M0.6 0 L5.4 10 M5.4 0 L0.6 10'],
  Y: [6.2, 'M0.4 0 L3 4.8 L5.6 0 M3 4.8 L3 10'],
  Z: [6, 'M0.6 0 L5.2 0 L0.6 10 L5.2 10'],
  '0': [6, 'M2.9 0 Q0.4 0 0.4 5 Q0.4 10 2.9 10 Q5.4 10 5.4 5 Q5.4 0 2.9 0'],
  '1': [4, 'M0.6 1.8 L2.4 0 L2.4 10'],
  '2': [5.8, 'M0.6 2 Q1 0 3 0 Q5.2 0 5.2 2.6 Q5.2 4.6 0.6 10 L5.2 10'],
  '3': [5.8, 'M0.6 1 Q1.6 0 2.9 0 Q5.1 0 5.1 2.4 Q5.1 4.7 2.4 4.7 M2.4 4.7 Q5.4 4.7 5.4 7.3 Q5.4 10 2.8 10 Q1.1 10 0.3 8.8'],
  '4': [6, 'M4.2 10 L4.2 0 L0.3 6.8 L5.6 6.8'],
  '5': [5.8, 'M5 0 L1.1 0 L0.7 4.4 Q1.6 3.6 2.9 3.6 Q5.3 3.6 5.3 6.8 Q5.3 10 2.7 10 Q1 10 0.3 8.8'],
  '6': [5.8, 'M4.8 0.8 Q4 0 2.9 0 Q0.4 0 0.4 5.4 Q0.4 10 2.9 10 Q5.3 10 5.3 7.1 Q5.3 4.3 2.9 4.3 Q1 4.3 0.5 6'],
  '7': [5.6, 'M0.4 0 L5.2 0 L2 10'],
  '8': [6, 'M2.9 4.7 Q0.8 4.7 0.8 2.4 Q0.8 0 2.9 0 Q5 0 5 2.4 Q5 4.7 2.9 4.7 Q0.4 4.7 0.4 7.3 Q0.4 10 2.9 10 Q5.4 10 5.4 7.3 Q5.4 4.7 2.9 4.7'],
  '9': [5.8, 'M5 4 Q4.4 5.6 2.7 5.6 Q0.4 5.6 0.4 2.8 Q0.4 0 2.8 0 Q5.2 0 5.2 4.6 Q5.2 10 2.5 10 Q1.2 10 0.6 9.2'],
  a: [5.2, 'M4.2 5.4 Q3.6 4 2.4 4 Q0.4 4 0.4 7 Q0.4 10 2.3 10 Q3.8 10 4.2 8 M4.2 4 L4.2 10'],
  b: [5.4, 'M0.8 0 L0.8 10 M0.8 7 Q0.8 4 2.8 4 Q4.8 4 4.8 7 Q4.8 10 2.8 10 Q0.8 10 0.8 7'],
  c: [4.8, 'M4.2 5 Q3.6 4 2.5 4 Q0.4 4 0.4 7 Q0.4 10 2.5 10 Q3.6 10 4.2 9'],
  d: [5.4, 'M4.4 0 L4.4 10 M4.4 7 Q4.4 4 2.4 4 Q0.4 4 0.4 7 Q0.4 10 2.4 10 Q4.4 10 4.4 7'],
  e: [5, 'M0.5 7 L4.3 7 Q4.3 4 2.4 4 Q0.4 4 0.4 7 Q0.4 10 2.5 10 Q3.7 10 4.3 9'],
  f: [3.8, 'M3.4 0.6 Q2.9 0 2.2 0 Q1.2 0 1.2 1.6 L1.2 10 M0 4.4 L3 4.4'],
  g: [5.2, 'M4.3 7 Q4.3 4 2.4 4 Q0.4 4 0.4 6.8 Q0.4 9.6 2.4 9.6 Q4.3 9.6 4.3 7 M4.3 4 L4.3 11 Q4.3 13 2.3 13 Q1 13 0.4 12'],
  h: [5.2, 'M0.8 0 L0.8 10 M0.8 6.6 Q1.2 4 2.8 4 Q4.4 4 4.4 6 L4.4 10'],
  i: [2.2, 'M1 4.2 L1 10 M1 1.9 L1.1 2.3'],
  j: [2.8, 'M1.6 4.2 L1.6 11.6 Q1.6 13 0.4 13 M1.6 1.9 L1.7 2.3'],
  k: [4.8, 'M0.8 0 L0.8 10 M4.2 4 L0.9 7.4 M2.2 6.2 L4.4 10'],
  l: [2.4, 'M1 0 L1 9 Q1 10 1.8 10'],
  m: [7.6, 'M0.8 4 L0.8 10 M0.8 6.2 Q1.2 4 2.4 4 Q3.8 4 3.8 6 L3.8 10 M3.8 6 Q4.2 4 5.4 4 Q6.8 4 6.8 6 L6.8 10'],
  n: [5.2, 'M0.8 4 L0.8 10 M0.8 6.4 Q1.2 4 2.8 4 Q4.4 4 4.4 6 L4.4 10'],
  o: [5.2, 'M2.5 4 Q0.4 4 0.4 7 Q0.4 10 2.5 10 Q4.6 10 4.6 7 Q4.6 4 2.5 4'],
  p: [5.4, 'M0.8 4 L0.8 13 M0.8 7 Q0.8 4 2.8 4 Q4.8 4 4.8 7 Q4.8 10 2.8 10 Q0.8 10 0.8 7'],
  q: [5.6, 'M4.4 4 L4.4 13 L5.2 12.4 M4.4 7 Q4.4 4 2.4 4 Q0.4 4 0.4 7 Q0.4 10 2.4 10 Q4.4 10 4.4 7'],
  r: [4, 'M0.8 4 L0.8 10 M0.8 6.6 Q1.4 4 3.6 4.2'],
  s: [4.4, 'M3.8 4.8 Q3.2 4 2.1 4 Q0.6 4 0.6 5.4 Q0.6 6.6 2.1 7 Q3.8 7.4 3.8 8.6 Q3.8 10 2 10 Q0.8 10 0.3 9.2'],
  t: [3.6, 'M1.4 1.4 L1.4 9 Q1.4 10 2.6 10 L3 9.8 M0 4.4 L3 4.4'],
  u: [5.2, 'M0.8 4 L0.8 8 Q0.8 10 2.4 10 Q4.2 10 4.2 7.6 M4.2 4 L4.2 10'],
  v: [5, 'M0.3 4 L2.4 10 L4.5 4'],
  w: [7, 'M0.2 4 L1.6 10 L3.4 5.4 L5.2 10 L6.6 4'],
  x: [4.8, 'M0.5 4 L4.1 10 M4.1 4 L0.5 10'],
  y: [5, 'M0.4 4 L2.4 9.6 M4.4 4 L2 11.6 Q1.6 13 0.4 12.8'],
  z: [4.8, 'M0.6 4 L4 4 L0.6 10 L4 10'],
  ' ': [3, ''],
  '.': [1.8, 'M0.8 9.5 L0.9 10'],
  ',': [2, 'M1 9.4 L0.5 11.4'],
  '!': [2.2, 'M1 0 L1.1 7 M1 9.5 L1.1 10'],
  '?': [5, 'M0.5 2 Q0.8 0 2.4 0 Q4.4 0 4.4 2.2 Q4.4 3.8 2.4 5 L2.4 7 M2.4 9.5 L2.5 10'],
  ':': [2, 'M0.9 4.6 L1 5 M0.9 9.5 L1 10'],
  '-': [3.8, 'M0.4 6.4 L3.2 6.2'],
  "'": [1.8, 'M0.9 0 L0.6 2.6'],
  '/': [4.2, 'M3.6 0 L0.4 10.6'],
  '+': [4.6, 'M0.4 6.2 L4 6.2 M2.2 4.2 L2.2 8.2'],
  '=': [4.6, 'M0.4 5.4 L4 5.2 M0.4 7.6 L4 7.4'],
  '(': [2.8, 'M2.2 0 Q0.2 5 2.2 11'],
  ')': [2.8, 'M0.4 0 Q2.4 5 0.4 11'],
  '&': [6, 'M5.4 10 L1.4 3.4 Q0.8 2.2 1.6 0.8 Q2.2 0 3 0 Q4.4 0 4.4 1.6 Q4.4 3 1.6 5.4 Q0.2 6.6 0.4 8.2 Q0.8 10 2.6 10 Q4.2 10 5.4 7'],
  '↑': [4.6, 'M2.2 10 L2.2 1 M0.4 3 L2.2 0.6 L4 3'],
  '↓': [4.6, 'M2.2 0 L2.2 9 M0.4 7 L2.2 9.4 L4 7'],
  '←': [6.2, 'M5.6 5.6 L0.6 5.6 M2.6 3.6 L0.4 5.6 L2.6 7.6'],
  '→': [6.2, 'M0.4 5.6 L5.4 5.6 M3.4 3.6 L5.6 5.6 L3.4 7.6'],
  '#': [6, 'M2 1 L1.4 10 M4.6 1 L4 10 M0.4 4 L5.6 4 M0.2 7 L5.4 7'],
  '*': [4.4, 'M2.2 1 L2.2 6 M0.2 2.4 L4.2 4.6 M4.2 2.4 L0.2 4.6'],
};

const parsed = new Map<string, Pt[][]>();

function glyph(ch: string): [number, Pt[][]] {
  const def = G[ch] ?? G[ch.toUpperCase()] ?? G[' '];
  let polys = parsed.get(ch);
  if (!polys) {
    polys = [];
    const toks = def[1].match(/[MLQ]|-?[\d.]+/g) ?? [];
    let cur: Pt[] | null = null;
    let cmd = '';
    let last: Pt = [0, 0];
    for (let i = 0; i < toks.length;) {
      if (/[MLQ]/.test(toks[i])) cmd = toks[i++];
      if (cmd === 'M') {
        last = [+toks[i], +toks[i + 1]];
        i += 2;
        cur = [last];
        polys.push(cur);
        cmd = 'L';
      } else if (cmd === 'L') {
        last = [+toks[i], +toks[i + 1]];
        i += 2;
        cur!.push(last);
      } else if (cmd === 'Q') {
        const c: Pt = [+toks[i], +toks[i + 1]];
        const p: Pt = [+toks[i + 2], +toks[i + 3]];
        i += 4;
        for (let k = 1; k <= 6; k++) {
          const t = k / 6;
          const u = 1 - t;
          cur!.push([u * u * last[0] + 2 * u * t * c[0] + t * t * p[0], u * u * last[1] + 2 * u * t * c[1] + t * t * p[1]]);
        }
        last = p;
      } else i++;
    }
    parsed.set(ch, polys);
  }
  return [def[0], polys];
}

export type Pen = 'ball' | 'pencil' | 'felt';

export interface TextStyle {
  /** Cap height in px. */
  size: number;
  pen?: Pen;
  color?: string;
  /** Stroke width in px. */
  w?: number;
  seed?: number;
  /** Forward lean of the handwriting. */
  slant?: number;
  /** Extra space between letters, in units of cap height / 10. */
  track?: number;
  /** Baseline climb per letter, in px. */
  climb?: number;
}

/** Lays out text as strokes; x, y is the start of the baseline. */
export function textStrokes(text: string, x: number, y: number, st: TextStyle): Pt[][] {
  const s = st.size / 10;
  const slant = st.slant ?? 0.12;
  const seed = st.seed ?? 3;
  const out: Pt[][] = [];
  let cx = 0;
  for (let i = 0; i < text.length; i++) {
    const [adv, polys] = glyph(text[i]);
    const h1 = hash(seed * 1.3 + i * 7.1);
    const h2 = hash(seed * 2.9 + i * 3.7);
    const h3 = hash(seed * 4.1 + i * 5.3);
    const rot = (h1 - 0.5) * 0.09;
    const dy = (h2 - 0.5) * 0.55 - (st.climb ?? 0) * i / s;
    const sc = 1 + (h3 - 0.5) * 0.09;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    for (const poly of polys) {
      out.push(poly.map(([gx, gy]) => {
        const lx = (gx - adv / 2) * sc;
        const ly = (gy - 10) * sc;
        const rx = lx * cos - ly * sin + adv / 2 - ly * slant;
        const ry = lx * sin + ly * cos + 10 + dy;
        return [x + (cx + rx) * s, y + (ry - 10) * s] as Pt;
      }));
    }
    cx += adv + (st.track ?? 0.7);
  }
  return out;
}

export function textWidth(text: string, size: number, track = 0.7): number {
  let w = 0;
  for (const ch of text) w += glyph(ch)[0] + track;
  return (w - track) * (size / 10);
}

export function penStroke(ctx: Ctx, pts: Pt[], st: { pen?: Pen; color?: string; w?: number; seed?: number; size?: number }): void {
  const pen = st.pen ?? 'ball';
  const size = st.size ?? 14;
  if (pen === 'pencil') pencil(ctx, pts, { w: st.w ?? Math.max(1, size * 0.09), seed: st.seed, color: st.color, step: 1.5, taper: 0.15 });
  else if (pen === 'felt') felt(ctx, pts, { w: st.w ?? size * 0.24, seed: st.seed, color: st.color ?? RED, step: 2 });
  else ballpoint(ctx, pts, { w: st.w ?? Math.min(2.6, Math.max(1.3, size * 0.11)), seed: st.seed, color: st.color ?? BLUE, step: 1.5, wob: 0.25, blob: false });
}

interface Cached { c: HTMLCanvasElement; ox: number; oy: number; w: number }
const textCache = new Map<string, Cached>();

/** Draws handwritten text with its baseline at y. Rendered once into a cached bitmap. */
export function write(ctx: Ctx, text: string, x: number, y: number, st: TextStyle, align: 'left' | 'center' | 'right' = 'left'): number {
  const key = `${text}|${st.size}|${st.pen}|${st.color}|${st.w}|${st.seed}|${st.slant}|${st.track}|${st.climb}`;
  let e = textCache.get(key);
  if (!e) {
    const w = textWidth(text, st.size, st.track);
    const pad = Math.ceil(st.size * 0.6 + 6);
    const climb = Math.abs(st.climb ?? 0) * text.length;
    const c = canvas(w + pad * 2, st.size * 1.5 + pad * 2 + climb);
    const g = c.getContext('2d')!;
    const ox = pad;
    const oy = pad + st.size + climb;
    for (const [i, poly] of textStrokes(text, ox, oy, st).entries()) penStroke(g, poly, { ...st, seed: (st.seed ?? 3) * 31 + i });
    if (textCache.size > 400) textCache.clear();
    e = { c, ox, oy, w };
    textCache.set(key, e);
  }
  const dx = align === 'center' ? -e.w / 2 : align === 'right' ? -e.w : 0;
  ctx.drawImage(e.c, Math.round(x + dx - e.ox), Math.round(y - e.oy));
  return e.w;
}
