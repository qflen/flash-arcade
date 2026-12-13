/**
 * The pen, the brush and the paper: everything in Thistlewick's Tower is drawn with these.
 * Lines are filled polygons around a centreline (thick-thin, tapered, a little wobbly),
 * shadows are hatching, colour is translucent watercolour wash that misses the line.
 */
export type Pt = [number, number];

export const INK = '#2a1d14';
export const PAPER = '#efe4c8';
export const SEPIA = '#9a6a3c';
export const NIGHT = '#5d7186';
export const LAMP = '#f2b84b';
export const RUST = '#a5432f';
export const VERD = '#5f8f7c';
export const SHEET = '#f6eed8';
export const MONO = '"Courier New", "Liberation Mono", "FreeMono", monospace';

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TABLE = (() => {
  const r = rng(1871);
  const v = new Float32Array(4096);
  for (let i = 0; i < v.length; i++) v[i] = r() * 2 - 1;
  return v;
})();

/** Smooth 1D noise in -1..1; each seed reads a different stretch of one shared table. */
export function noise(seed: number, x: number): number {
  const o = Math.floor(Math.abs(seed) * 97.31) & 4095;
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  return TABLE[(o + i) & 4095] * (1 - s) + TABLE[(o + i + 1) & 4095] * s;
}

function grid(seed: number): (x: number, y: number) => number {
  const r = rng(seed);
  const P = 128;
  const v = new Float32Array(P * P);
  for (let i = 0; i < v.length; i++) v[i] = r();
  const at = (x: number, y: number) => v[(y & 127) * P + (x & 127)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (at(xi, yi) * (1 - sx) + at(xi + 1, yi) * sx) * (1 - sy) + (at(xi, yi + 1) * (1 - sx) + at(xi + 1, yi + 1) * sx) * sy;
  };
}

export function fbm(n: (x: number, y: number) => number, x: number, y: number, octaves = 4): number {
  let s = 0, a = 0.5, f = 1, t = 0;
  for (let i = 0; i < octaves; i++) {
    s += n(x * f, y * f) * a;
    t += a;
    a *= 0.5;
    f *= 2;
  }
  return s / t;
}

export function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Draws once into an offscreen canvas. */
export function cached(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  draw(c.getContext('2d')!);
  return c;
}

const sprites = new Map<string, { c: HTMLCanvasElement; ox: number; oy: number }>();
/** A small cached drawing, made once per key, blitted with its origin at (x, y). */
export function sprite(g: CanvasRenderingContext2D, key: string, x: number, y: number, box: [number, number, number, number], draw: (g: CanvasRenderingContext2D) => void): void {
  let s = sprites.get(key);
  if (!s) {
    const [bx, by, bw, bh] = box;
    const c = cached(bw, bh, (cg) => {
      cg.translate(-bx, -by);
      draw(cg);
    });
    s = { c, ox: bx, oy: by };
    sprites.set(key, s);
  }
  g.drawImage(s.c, x + s.ox, y + s.oy);
}

export function resample(pts: Pt[], step = 3): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

export interface InkOpts {
  /** Base nib width. */
  w?: number;
  /** Fraction of the length tapered at each end. */
  taper?: number;
  /** Perpendicular wobble in px. */
  wob?: number;
  /** Width variation 0..1. */
  vary?: number;
  seed?: number;
  color?: string;
  /** Extra length past the ends, like a quick stroke overshooting its corner. */
  overshoot?: number;
  step?: number;
  /** Thicker where the stroke faces down-right (the shadow side). */
  shade?: number;
}

/** One pen stroke along a polyline, built as a filled polygon. */
export function inkLine(g: CanvasRenderingContext2D, pts: Pt[], o: InkOpts = {}): void {
  if (pts.length < 2) return;
  const w = o.w ?? 2, taper = o.taper ?? 0.25, wob = o.wob ?? 0.8, vary = o.vary ?? 0.45, seed = o.seed ?? 1;
  let P = resample(pts, o.step ?? 2.5);
  if (o.overshoot) {
    const os = o.overshoot;
    const a = P[0], b = P[1], c = P[P.length - 1], d = P[P.length - 2];
    const da = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, dc = Math.hypot(c[0] - d[0], c[1] - d[1]) || 1;
    P = [[a[0] + ((a[0] - b[0]) / da) * os * 0.5, a[1] + ((a[1] - b[1]) / da) * os * 0.5], ...P, [c[0] + ((c[0] - d[0]) / dc) * os, c[1] + ((c[1] - d[1]) / dc) * os]];
  }
  const acc = [0];
  let L = 0;
  for (let i = 1; i < P.length; i++) {
    L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    acc.push(L);
  }
  const left: Pt[] = [], right: Pt[] = [];
  const tp = Math.max(0.001, taper);
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    const nx = -dy, ny = dx;
    const t = acc[i] / (L || 1);
    let tw = 1;
    if (t < tp) tw = 0.25 + 0.75 * (t / tp);
    else if (t > 1 - tp) tw = 0.25 + 0.75 * ((1 - t) / tp);
    let width = w * tw * (1 + vary * noise(seed, acc[i] / 18));
    if (o.shade) width *= 1 + o.shade * Math.max(0, nx * 0.7 + ny * 0.7);
    width = Math.max(0.35, width);
    const off = wob * noise(seed + 77, acc[i] / 30);
    const cx = P[i][0] + nx * off, cy = P[i][1] + ny * off;
    left.push([cx + (nx * width) / 2, cy + (ny * width) / 2]);
    right.push([cx - (nx * width) / 2, cy - (ny * width) / 2]);
  }
  g.beginPath();
  g.moveTo(left[0][0], left[0][1]);
  for (const p of left) g.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
  g.fillStyle = o.color ?? INK;
  g.fill();
}

/** A closed (or open) outline drawn edge by edge, each edge overshooting its corner a little. */
export function inkPoly(g: CanvasRenderingContext2D, pts: Pt[], o: InkOpts & { open?: boolean } = {}): void {
  const seed = o.seed ?? 3;
  const r = rng(seed);
  const n = o.open ? pts.length - 1 : pts.length;
  for (let i = 0; i < n; i++) {
    inkLine(g, [pts[i], pts[(i + 1) % pts.length]], { taper: 0.18, ...o, seed: seed + i * 13, overshoot: (o.overshoot ?? 3) * (0.3 + r()) });
  }
}

export function ellipsePts(cx: number, cy: number, rx: number, ry: number, seed = 5, from = 0, sweep = Math.PI * 2, extra = 0.25): Pt[] {
  const st = from + (sweep >= Math.PI * 2 ? rng(seed)() * 6.28 : 0);
  const N = Math.max(14, Math.ceil(Math.max(rx, ry) * 0.7 * (sweep / 6.28)));
  const pts: Pt[] = [];
  const total = sweep >= Math.PI * 2 ? sweep + extra : sweep;
  for (let i = 0; i <= N; i++) {
    const a = st + (i / N) * total;
    const k = 1 + 0.02 * noise(seed, i * 0.7);
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

export function inkCircle(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, o: InkOpts & { sy?: number } = {}): void {
  inkLine(g, ellipsePts(cx, cy, r, r * (o.sy ?? 1), o.seed ?? 5), { taper: 0.12, ...o });
}

export function pathOf(pts: Pt[], close = true): Path2D {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  if (close) p.closePath();
  return p;
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number): Path2D {
  const p = new Path2D();
  p.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  return p;
}

export function rectPts(x: number, y: number, w: number, h: number): Pt[] {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
}

/** Hand-ruled version of a polygon: resampled and jittered. */
export function wobbly(pts: Pt[], amt: number, seed: number, step = 8): Pt[] {
  const r = rng(seed);
  return resample([...pts, pts[0]], step).slice(0, -1).map(([x, y]) => [x + (r() - 0.5) * amt, y + (r() - 0.5) * amt] as Pt);
}

export interface HatchOpts {
  angle?: number;
  spacing?: number;
  w?: number;
  color?: string;
  alpha?: number;
  seed?: number;
  /** Second pass at a crossing angle. */
  cross?: boolean;
}

/** Parallel pen hatching inside `clip` (or the box), with uneven spacing and length. */
export function hatch(g: CanvasRenderingContext2D, clip: Path2D | null, box: [number, number, number, number], o: HatchOpts = {}): void {
  const passes = o.cross ? [o.angle ?? 0.8, (o.angle ?? 0.8) + 1.25] : [o.angle ?? 0.8];
  g.save();
  if (clip) g.clip(clip);
  g.globalAlpha *= o.alpha ?? 0.8;
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0) / 2 + 6;
  let seed = o.seed ?? 9;
  for (const ang of passes) {
    const r = rng(seed++);
    const sp = o.spacing ?? 7;
    const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
    for (let s = -R; s < R; s += sp * (0.8 + r() * 0.45)) {
      const px = cx + nx * s, py = cy + ny * s;
      const L = R * (0.75 + r() * 0.3);
      const j = (r() - 0.5) * R * 0.3;
      inkLine(g, [[px - dx * L + dx * j, py - dy * L + dy * j], [px + dx * L, py + dy * L]], { w: (o.w ?? 0.9) * (0.7 + r() * 0.6), taper: 0.12, wob: 0.5, vary: 0.4, color: o.color ?? INK, seed: Math.floor(r() * 1e6), step: 6 });
    }
  }
  g.restore();
}

let grainPat: { g: CanvasRenderingContext2D; p: CanvasPattern } | null = null;
function grain(g: CanvasRenderingContext2D): CanvasPattern {
  if (grainPat && grainPat.g === g) return grainPat.p;
  let tile = grainTile;
  if (!tile) {
    const n = grid(7);
    const r = rng(42);
    tile = grainTile = makeCanvas(256, 256);
    const tg = tile.getContext('2d')!;
    const id = tg.createImageData(256, 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const v = fbm(n, (x / 256) * 32, (y / 256) * 32, 2) * 0.7 + fbm(n, (x / 256) * 96 + 50, (y / 256) * 96, 1) * 0.3;
        const k = (y * 256 + x) * 4;
        const t = Math.max(0, Math.min(1, (v - 0.45) * 1.6 + (r() < 0.06 ? 0.5 : 0)));
        id.data[k] = 60;
        id.data[k + 1] = 42;
        id.data[k + 2] = 30;
        id.data[k + 3] = 255 * t;
      }
    }
    tg.putImageData(id, 0, 0);
  }
  const p = g.createPattern(tile, 'repeat')!;
  grainPat = { g, p };
  return p;
}
let grainTile: HTMLCanvasElement | null = null;

export interface WashOpts {
  alpha?: number;
  seed?: number;
  dx?: number;
  dy?: number;
  /** Pooled edge width. */
  edge?: number;
  /** Granulation strength (0 = none). */
  gran?: number;
}

/** Watercolour: a translucent fill that misses the line, with a pooled darker edge and granulation. */
export function wash(g: CanvasRenderingContext2D, path: Path2D, color: string, o: WashOpts = {}): void {
  const a = o.alpha ?? 0.5;
  const r = rng(o.seed ?? 11);
  const dx = o.dx ?? r() * 4 - 2, dy = o.dy ?? r() * 4 - 2;
  g.save();
  g.translate(dx, dy);
  g.globalAlpha = a;
  g.fillStyle = color;
  g.fill(path);
  if ((o.edge ?? 2) > 0) {
    g.globalAlpha = Math.min(1, a * 0.75);
    g.filter = 'blur(1px)';
    g.strokeStyle = color;
    g.lineWidth = o.edge ?? 2;
    g.stroke(path);
    g.filter = 'none';
  }
  const gr = o.gran ?? 0.22;
  if (gr > 0) {
    g.clip(path);
    g.globalAlpha = gr;
    g.fillStyle = grain(g);
    const m = g.getTransform();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    g.setTransform(m);
  }
  g.restore();
}

/** Cream paper: fibre grain, big soft blotches, foxed darker edges, a few foxing spots. */
export function paperSheet(w: number, h: number, seed: number, edge = 30, spots = 20): HTMLCanvasElement {
  return cached(w, h, (g) => {
    const n = grid(seed), m = grid(seed + 9);
    const q = 4;
    const lw = Math.ceil(w / q) + 1, lh = Math.ceil(h / q) + 1;
    const low = makeCanvas(lw, lh);
    const lg = low.getContext('2d')!;
    const id = lg.createImageData(lw, lh);
    const pc = [239, 228, 200], fc = [217, 196, 154];
    for (let y = 0; y < lh; y++) {
      for (let x = 0; x < lw; x++) {
        const X = x * q, Y = y * q;
        const big = fbm(n, X / 150, Y / 150, 4);
        const ex = Math.min(X, w - X, Y, h - Y);
        let fox = Math.max(0, 1 - ex / edge) * (0.55 + 0.7 * fbm(m, X / 30, Y / 30, 3));
        fox = Math.min(1, fox * fox * 1.5 + Math.max(0, big - 0.6) * 0.9);
        const k = (y * lw + x) * 4;
        const v = (fbm(m, X / 60, Y / 60, 2) - 0.5) * 10;
        for (let c = 0; c < 3; c++) id.data[k + c] = pc[c] * (1 - fox) + fc[c] * fox + v;
        id.data[k + 3] = 255;
      }
    }
    lg.putImageData(id, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(low, 0, 0, lw * q, lh * q);
    // fibres and tooth
    const r = rng(seed + 3);
    g.save();
    g.globalAlpha = 0.05;
    g.fillStyle = INK;
    for (let i = 0; i < (w * h) / 90; i++) g.fillRect(r() * w, r() * h, 1, 1);
    g.globalAlpha = 0.06;
    g.strokeStyle = '#8a6a44';
    g.lineWidth = 0.6;
    for (let i = 0; i < (w * h) / 2600; i++) {
      const x = r() * w, y = r() * h, a = r() * 6.28, l = 4 + r() * 10;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    g.restore();
    for (let i = 0; i < spots; i++) {
      const x = r() * w, y = r() * h;
      const e = Math.min(x, w - x, y, h - y);
      if (e > 90 && r() < 0.75) continue;
      g.fillStyle = rgba('#a07a48', 0.08 + r() * 0.12);
      g.beginPath();
      g.arc(x, y, 0.8 + r() * 3, 0, 7);
      g.fill();
    }
  });
}

export function coffeeRing(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, seed = 4): void {
  const r = rng(seed);
  g.save();
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    const st = r() * 6;
    for (let a = 0; a <= Math.PI * 1.8; a += 0.05) {
      const rr = R * (1 + 0.025 * Math.sin(a * 5 + i)) - i;
      g.lineTo(cx + Math.cos(a + st) * rr, cy + Math.sin(a + st) * rr);
    }
    g.strokeStyle = rgba('#8a5a2a', 0.1 + i * 0.05);
    g.lineWidth = 1.5 + i * 1.2;
    g.filter = 'blur(0.8px)';
    g.stroke();
  }
  g.filter = 'none';
  g.fillStyle = rgba('#a87a48', 0.05);
  g.beginPath();
  g.arc(cx, cy, R, 0, 7);
  g.fill();
  g.restore();
}

export function stain(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, seed = 6, color = '#b08850', a = 0.08): void {
  const pts = ellipsePts(cx, cy, R, R * 0.8, seed);
  const r = rng(seed);
  const p = pathOf(pts.map(([x, y]) => [x + (r() - 0.5) * R * 0.3, y + (r() - 0.5) * R * 0.3] as Pt));
  wash(g, p, color, { alpha: a, seed, edge: 3, gran: 0 });
}

let pageCache: HTMLCanvasElement | null = null;
/** The bare page (960 x 600) every screen is drawn on. */
export function page(): HTMLCanvasElement {
  pageCache ??= paperSheet(960, 600, 23, 34, 30);
  return pageCache;
}
