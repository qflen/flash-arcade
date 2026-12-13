/** Hand-painted drawing primitives: brushy ink strokes, painted fills, texture. */

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

export const INK = '#1e140f';

/** Small deterministic PRNG so painted detail is stable between frames and reloads. */
export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1D value noise in -1..1. */
export function noise1(seed: number): (x: number) => number {
  const r = rng(seed);
  const v: number[] = [];
  for (let i = 0; i < 256; i++) v.push(r() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return v[i & 255] * (1 - s) + v[(i + 1) & 255] * s;
  };
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function hexRgb(c: string): [number, number, number] {
  if (c.startsWith('rgb')) {
    const m = c.match(/[\d.]+/g)!.map(Number);
    return [m[0], m[1], m[2]];
  }
  const h = c.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function rgba(c: string, a: number): string {
  const [r, g, b] = hexRgb(c);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}

export function mix(a: string, b: string, t: number): string {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
}

function resample(pts: Pt[], step: number): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

export interface InkOpts {
  w?: number;
  taper?: number;
  wob?: number;
  vary?: number;
  seed?: number;
  color?: string;
  step?: number;
}

/** A variable-width, tapered ink stroke, filled as one polygon around the centreline. */
export function ink(ctx: Ctx, pts: Pt[], o: InkOpts = {}): void {
  const w = o.w ?? 2;
  const taper = Math.max(0.001, o.taper ?? 0.25);
  const wob = o.wob ?? 0.6;
  const vary = o.vary ?? 0.4;
  const seed = o.seed ?? 1;
  const P = resample(pts, o.step ?? 3);
  if (P.length < 2) return;
  const n = noise1(seed);
  const n2 = noise1(seed + 77);
  let L = 0;
  const acc = [0];
  for (let i = 1; i < P.length; i++) {
    L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    acc.push(L);
  }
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
    const t = acc[i] / (L || 1);
    let tw = 1;
    if (t < taper) tw = 0.2 + 0.8 * (t / taper);
    else if (t > 1 - taper) tw = 0.2 + 0.8 * ((1 - t) / taper);
    const width = Math.max(0.3, w * tw * (1 + vary * n(acc[i] / 16)));
    const off = wob * n2(acc[i] / 26);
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
  ctx.fillStyle = o.color ?? INK;
  ctx.fill();
}

/** Brushy painted outline: drawn twice, 1 px apart, at different alpha, broken into a few strokes. */
export function brushLine(ctx: Ctx, pts: Pt[], w = 2.6, seed = 1, closed = true, color = INK): void {
  const ring = closed ? [...pts, pts[0]] : pts;
  const r = rng(seed);
  const segs: Pt[][] = [];
  let cur: Pt[] = [ring[0]];
  for (let i = 1; i < ring.length; i++) {
    cur.push(ring[i]);
    if (cur.length > 3 && r() < 0.3 && i < ring.length - 1) {
      segs.push(cur);
      cur = [ring[i]];
    }
  }
  segs.push(cur);
  ctx.save();
  for (const [k, s] of segs.entries()) {
    ctx.globalAlpha = 0.45;
    ink(ctx, s.map(([x, y]) => [x + 1, y + 1] as Pt), { w: w * 1.1, taper: 0.18, seed: seed + k * 7 + 3, color, wob: 0.5 });
    ctx.globalAlpha = 1;
    ink(ctx, s, { w, taper: 0.18, seed: seed + k * 7, color, wob: 0.5 });
  }
  ctx.restore();
}

export function pathOf(pts: Pt[], close = true): Path2D {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  if (close) p.closePath();
  return p;
}

/** Irregular blob outline around (cx, cy). */
export function blobPts(cx: number, cy: number, rx: number, ry: number, seed: number, amp = 0.12, n = 22): Pt[] {
  const no = noise1(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + amp * no(i * 0.9);
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

/** Wobbles every vertex of a polygon a little so straight edges look hand-cut. */
export function rough(pts: Pt[], amt: number, seed: number, step = 7): Pt[] {
  const r = rng(seed);
  return resample([...pts, pts[0]], step)
    .slice(0, -1)
    .map(([x, y]) => [x + (r() - 0.5) * amt, y + (r() - 0.5) * amt] as Pt);
}

export function gradFill(ctx: Ctx, path: Path2D, c1: string, c2: string, x0: number, y0: number, x1: number, y1: number): void {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fill(path);
}

/** Short brush-stroke highlights or shadows scattered inside a clip path. */
export function dabs(ctx: Ctx, clip: Path2D | null, box: [number, number, number, number], color: string, count: number, seed: number, len = 6, w = 1.6, alpha = 0.35, angle = -0.6): void {
  const r = rng(seed);
  ctx.save();
  if (clip) ctx.clip(clip);
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    const x = box[0] + r() * (box[2] - box[0]);
    const y = box[1] + r() * (box[3] - box[1]);
    const a = angle + (r() - 0.5) * 0.8;
    const l = len * (0.5 + r());
    ctx.globalAlpha = alpha * (0.4 + r() * 0.6);
    ctx.lineWidth = w * (0.6 + r() * 0.8);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 2, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 2, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.restore();
}

export function speckle(ctx: Ctx, clip: Path2D | null, box: [number, number, number, number], color: string, count: number, seed: number, size = 1.5, alpha = 0.3): void {
  const r = rng(seed);
  ctx.save();
  if (clip) ctx.clip(clip);
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.3 + r() * 0.7);
    const s = size * (0.5 + r());
    ctx.fillRect(box[0] + r() * (box[2] - box[0]), box[1] + r() * (box[3] - box[1]), s, s * (0.6 + r() * 0.6));
  }
  ctx.restore();
}

/** Soft painted blob (blurred), for washes of colour on the ground and sky. */
export function wash(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, alpha: number, seed: number, blur = 8): void {
  ctx.save();
  ctx.filter = 'blur(' + blur + 'px)';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fill(pathOf(blobPts(x, y, rx, ry, seed, 0.22, 26)));
  ctx.restore();
}

const radialCache = new Map<string, HTMLCanvasElement>();

/** One cached radial light texture per colour; tinted pools are drawn from it with 'lighter'. */
export function lightTex(color: string, size = 128): HTMLCanvasElement {
  const key = color + size;
  let c = radialCache.get(key);
  if (c) return c;
  c = makeCanvas(size, size);
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, rgba(color, 1));
  grad.addColorStop(0.3, rgba(color, 0.55));
  grad.addColorStop(0.65, rgba(color, 0.16));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  radialCache.set(key, c);
  return c;
}

export function light(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  if (alpha <= 0 || r <= 0) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = alpha;
  ctx.drawImage(lightTex(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = prev;
}

/** A brass bolt head with a slot. */
export function bolt(ctx: Ctx, x: number, y: number, r = 3, seed = 1): void {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, 0.3, x, y, r);
  g.addColorStop(0, '#fff0b8');
  g.addColorStop(0.45, '#c9a04a');
  g.addColorStop(1, '#5a4018');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,18,8,0.85)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  const a = rng(seed)() * Math.PI;
  ctx.strokeStyle = 'rgba(40,24,8,0.8)';
  ctx.lineWidth = Math.max(0.8, r * 0.3);
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(a) * r * 0.65, y - Math.sin(a) * r * 0.65);
  ctx.lineTo(x + Math.cos(a) * r * 0.65, y + Math.sin(a) * r * 0.65);
  ctx.stroke();
}

/** Iron chain of alternating oval links between two points. */
export function chain(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, link = 8): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / link));
  const ang = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    ctx.save();
    ctx.translate(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    ctx.rotate(ang);
    if (i % 2) {
      ctx.fillStyle = INK;
      ctx.fillRect(-link * 0.62, -1.6, link * 1.24, 3.2);
      ctx.fillStyle = '#8a8478';
      ctx.fillRect(-link * 0.55, -0.6, link * 1.1, 1.2);
    } else {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, link * 0.62, link * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#a8a294';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, link * 0.62, link * 0.34, 0, Math.PI, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.restore();
  }
}

const grainCache = new Map<string, HTMLCanvasElement>();

/** A tile of painted wood grain (vertical or horizontal planks are drawn from it). */
export function woodTex(base: string, dark: string, light: string, seed = 3, w = 256, h = 256): HTMLCanvasElement {
  const key = base + dark + light + seed + 'x' + w + 'x' + h;
  let c = grainCache.get(key);
  if (c) return c;
  c = makeCanvas(w, h);
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < 70; i++) {
    const y0 = r() * h;
    const amp = 1 + r() * 3;
    const ph = r() * 6;
    const fr = 0.01 + r() * 0.02;
    g.strokeStyle = r() < 0.6 ? dark : light;
    g.globalAlpha = 0.12 + r() * 0.25;
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    for (let x = -4; x <= w + 4; x += 6) {
      const y = y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 3.1 + ph) * amp * 0.3;
      if (x < 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const kx = r() * w;
    const ky = r() * h;
    g.globalAlpha = 0.45;
    g.strokeStyle = dark;
    g.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(kx, ky, 5 + k * 3, 2 + k * 1.5, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  grainCache.set(key, c);
  return c;
}
