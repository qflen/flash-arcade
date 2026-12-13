/**
 * House drawing kit for Bun Voyage: one even brown ink line, two-tone cel shading with soft
 * Flash gradients on big surfaces, a sign-painter brush script built from glyph paths, and the
 * stamped LCD digits of the cash register. Everything else in the game is drawn with these.
 */

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

export const W = 960;
export const H = 600;
export const COL_W = 96;

export const INK = '#3a2418';
export const UI = '"Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';

export const C = {
  teal: '#2f9c95',
  tealSh: '#237872',
  tealHi: '#5cbdb4',
  tomato: '#e0483a',
  tomatoSh: '#b53327',
  cream: '#fff2dc',
  creamSh: '#ead6b4',
  sky: ['#8fd0e8', '#e6f6f8'] as const,
  dusk: ['#f2a46a', '#ffd9a0'] as const,
  steel: '#c9d0d6',
  steelSh: '#9aa4ad',
  steelHi: '#eef2f5',
  wood: '#b07a4a',
  woodSh: '#8a5a33',
  woodHi: '#cf9a66',
  paper: '#fffaf0',
  paperSh: '#efe3cc',
  ticketRed: '#e04a4a',
  brown: '#3a2418',
  text: '#4a2e1c',
  chalk: '#2c3a33',
  gold: '#f2b632',
  goldSh: '#c4861b',
};

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return [c, c.getContext('2d')!];
}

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

// ------------------------------------------------------------------ paths

export function rr(x: number, y: number, w: number, h: number, r: number | number[] = 6): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

export function ell(cx: number, cy: number, rx: number, ry: number, rot = 0, a0 = 0, a1 = Math.PI * 2): Path2D {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, rot, a0, a1);
  if (a1 - a0 < Math.PI * 2) p.closePath();
  return p;
}

export function poly(pts: Pt[], close = true): Path2D {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  if (close) p.closePath();
  return p;
}

/** Smooth Catmull-Rom curve through `pts`, as one Path2D. */
export function curve(pts: Pt[], closed = true, p = new Path2D()): Path2D {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  p.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    p.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6,
      p2[0], p2[1],
    );
  }
  if (closed) p.closePath();
  return p;
}

/** Points sampled along an open Catmull-Rom curve. */
export function sampleCurve(pts: Pt[], per = 8): Pt[] {
  const n = pts.length;
  if (n < 2) return pts.slice();
  const at = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
  const out: Pt[] = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[n - 1]);
  return out;
}

// ------------------------------------------------------------------ ink & cel

export function line(ctx: Ctx, path: Path2D, w = 1.75, color = INK): void {
  ctx.lineWidth = w;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.stroke(path);
}

export function stroke(ctx: Ctx, pts: Pt[], w = 1.75, color = INK, smooth = true): void {
  line(ctx, smooth && pts.length > 2 ? curve(pts, false) : poly(pts, false), w, color);
}

type Fill = string | CanvasGradient | CanvasPattern;

export interface CelOpts {
  /** Shadow tone, laid as a crescent on the side away from the light (top-left). */
  shade?: string;
  /** Offset of the lit shape; the uncovered rim becomes shadow. Default (-4, -4) scaled. */
  dx?: number;
  dy?: number;
  /** Outline width; 0 for none. */
  lw?: number;
}

/** Fill a shape with a base tone and a clean cel-shadow crescent, then ink it. */
export function cel(ctx: Ctx, path: Path2D, base: Fill, o: CelOpts = {}): void {
  ctx.fillStyle = base;
  if (o.shade) {
    ctx.save();
    ctx.clip(path);
    ctx.fillStyle = o.shade;
    ctx.fill(path);
    ctx.translate(o.dx ?? -4, o.dy ?? -4);
    ctx.fillStyle = base;
    ctx.fill(path);
    ctx.restore();
  } else ctx.fill(path);
  if ((o.lw ?? 1.75) > 0) line(ctx, path, o.lw ?? 1.75);
}

export function lin(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: (string | [number, string])[]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => (typeof s === 'string' ? g.addColorStop(i / Math.max(1, stops.length - 1), s) : g.addColorStop(s[0], s[1])));
  return g;
}

export function rad(ctx: Ctx, x: number, y: number, r0: number, r1: number, stops: (string | [number, string])[]): CanvasGradient {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach((s, i) => (typeof s === 'string' ? g.addColorStop(i / Math.max(1, stops.length - 1), s) : g.addColorStop(s[0], s[1])));
  return g;
}

/** Brushed-steel fill: a vertical sheen gradient with fine horizontal streaks, cached per size. */
const steelCache = new Map<string, HTMLCanvasElement>();
export function steelPlate(w: number, h: number, seed = 1, tone = C.steel): HTMLCanvasElement {
  const key = `${w}x${h}:${seed}:${tone}`;
  const hit = steelCache.get(key);
  if (hit) return hit;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = lin(g, 0, 0, w, h, [[0, '#dfe4e8'], [0.35, tone], [0.55, '#e8ecef'], [1, C.steelSh]]);
  g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < h * 1.2; i++) {
    const y = r() * h;
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(110,122,134,0.22)';
    g.fillRect(r() * w * 0.4 - 10, y, w * (0.4 + r() * 0.8), r() < 0.8 ? 0.6 : 1.2);
  }
  steelCache.set(key, c);
  return c;
}

// ------------------------------------------------------------------ text

export function txt(
  ctx: Ctx, s: string, x: number, y: number, size: number, color: string = C.text,
  o: { align?: CanvasTextAlign; weight?: string; stroke?: string; sw?: number; italic?: boolean; base?: CanvasTextBaseline; maxW?: number } = {},
): void {
  ctx.font = `${o.italic ? 'italic ' : ''}${o.weight ?? 'bold'} ${size}px ${UI}`;
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = o.base ?? 'alphabetic';
  if (o.stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = o.sw ?? 3;
    ctx.strokeStyle = o.stroke;
    ctx.strokeText(s, x, y, o.maxW);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y, o.maxW);
}

export function textW(ctx: Ctx, s: string, size: number, weight = 'bold'): number {
  ctx.font = `${weight} ${size}px ${UI}`;
  return ctx.measureText(s).width;
}

// ------------------------------------------------------------------ LCD digits

const SEG: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc',
  '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '', '$': 'afgcd', 'E': 'afged', 'r': 'eg',
  'o': 'cdeg', 'P': 'abfge', 'A': 'abcefg', 'S': 'afgcd', 'L': 'fed', 'U': 'bcdef', 'H': 'bcefg',
};

/** Seven-segment readout. Returns the width drawn. Unlit segments are ghosted. */
export function lcd(ctx: Ctx, s: string, x: number, y: number, h: number, on = '#ff8a3d', off = 'rgba(255,138,61,0.06)'): number {
  const w = h * 0.52;
  const t = Math.max(1.6, h * 0.13);
  const gap = h * 0.18;
  let cx = x;
  for (const ch of s) {
    if (ch === ':' || ch === '.') {
      ctx.fillStyle = on;
      if (ch === ':') ctx.fillRect(cx + t * 0.2, y + h * 0.28, t, t);
      ctx.fillRect(cx + t * 0.2, y + h * 0.72, t, t);
      cx += t * 2;
      continue;
    }
    const lit = SEG[ch] ?? '';
    const segs: Record<string, [number, number, number, number]> = {
      a: [cx + t * 0.6, y, w - t * 1.2, t],
      g: [cx + t * 0.6, y + h / 2 - t / 2, w - t * 1.2, t],
      d: [cx + t * 0.6, y + h - t, w - t * 1.2, t],
      f: [cx, y + t * 0.6, t, h / 2 - t * 0.9],
      b: [cx + w - t, y + t * 0.6, t, h / 2 - t * 0.9],
      e: [cx, y + h / 2 + t * 0.3, t, h / 2 - t * 0.9],
      c: [cx + w - t, y + h / 2 + t * 0.3, t, h / 2 - t * 0.9],
    };
    const sk = h * 0.08;
    for (const k of 'abcdefg') {
      const [sx, sy, sw, sh] = segs[k];
      ctx.fillStyle = lit.includes(k) ? on : off;
      const lean = (yy: number) => sk * (1 - (yy - y) / h);
      ctx.beginPath();
      if (sw > sh) {
        ctx.moveTo(sx + lean(sy + sh / 2), sy + sh / 2);
        ctx.lineTo(sx + sh / 2 + lean(sy), sy);
        ctx.lineTo(sx + sw - sh / 2 + lean(sy), sy);
        ctx.lineTo(sx + sw + lean(sy + sh / 2), sy + sh / 2);
        ctx.lineTo(sx + sw - sh / 2 + lean(sy + sh), sy + sh);
        ctx.lineTo(sx + sh / 2 + lean(sy + sh), sy + sh);
      } else {
        ctx.moveTo(sx + sw / 2 + lean(sy), sy);
        ctx.lineTo(sx + sw + lean(sy + sw / 2), sy + sw / 2);
        ctx.lineTo(sx + sw + lean(sy + sh - sw / 2), sy + sh - sw / 2);
        ctx.lineTo(sx + sw / 2 + lean(sy + sh), sy + sh);
        ctx.lineTo(sx + lean(sy + sh - sw / 2), sy + sh - sw / 2);
        ctx.lineTo(sx + lean(sy + sw / 2), sy + sw / 2);
      }
      ctx.closePath();
      ctx.fill();
    }
    if (ch === '$' && lit) {
      ctx.fillStyle = on;
      ctx.fillRect(cx + w / 2 - t / 3 + sk * 0.5, y - t * 0.6, t * 0.66, h + t * 1.2);
    }
    cx += w + gap;
  }
  return cx - x - gap;
}

export function lcdWidth(s: string, h: number): number {
  const w = h * 0.52, t = Math.max(1.6, h * 0.13), gap = h * 0.18;
  let n = 0;
  for (const ch of s) n += ch === ':' || ch === '.' ? t * 2 : w + gap;
  return n - gap;
}

// ------------------------------------------------------------------ brush script

/**
 * A sign-painter's brush script, drawn as centre-line strokes in x-height units (baseline 0,
 * x-height -1, caps -2). Stroke width follows the direction of travel: heavy on the pull-down,
 * a hairline on the way up, which is what gives a painted sign its thick-thin rhythm.
 */
interface Glyph { adv: number; s: Pt[][] }
const DOT = (x: number, y: number): Pt[] => [[x, y], [x + 0.02, y + 0.03]];
const G: Record<string, Glyph> = {
  a: { adv: 1.0, s: [[[0, -0.28], [0.3, -0.62], [0.62, -0.95], [0.35, -0.98], [0.1, -0.7], [0.04, -0.28], [0.2, 0.0], [0.5, -0.2], [0.72, -0.72], [0.76, -1.0], [0.66, -0.4], [0.7, -0.02], [0.86, -0.04], [1.02, -0.3]]] },
  b: { adv: 0.9, s: [[[0, -0.25], [0.36, -1.15], [0.55, -1.85], [0.42, -2.02], [0.24, -1.65], [0.14, -0.6], [0.12, 0.0], [0.26, -0.55], [0.5, -0.95], [0.72, -0.82], [0.62, -0.25], [0.32, 0.0], [0.56, -0.14], [0.92, -0.32]]] },
  c: { adv: 0.82, s: [[[0, -0.28], [0.3, -0.7], [0.62, -0.98], [0.62, -0.8], [0.5, -0.95], [0.2, -0.75], [0.08, -0.32], [0.24, -0.01], [0.55, -0.06], [0.84, -0.32]]] },
  d: { adv: 1.0, s: [[[0, -0.28], [0.3, -0.62], [0.62, -0.95], [0.35, -0.98], [0.1, -0.7], [0.04, -0.28], [0.2, 0.0], [0.5, -0.22], [0.75, -0.9], [0.92, -1.95], [0.8, -1.2], [0.68, -0.35], [0.72, -0.02], [0.86, -0.04], [1.02, -0.3]]] },
  e: { adv: 0.8, s: [[[0, -0.26], [0.38, -0.45], [0.6, -0.78], [0.5, -1.0], [0.24, -0.86], [0.08, -0.42], [0.22, -0.02], [0.52, -0.05], [0.82, -0.32]]] },
  f: { adv: 0.62, s: [[[0, -0.26], [0.36, -0.95], [0.62, -1.7], [0.56, -2.02], [0.34, -1.8], [0.24, -0.8], [0.18, 0.3], [0.1, 0.86], [-0.04, 0.88], [0.04, 0.4], [0.34, 0.02], [0.64, -0.3]], [[0.02, -0.98], [0.3, -1.02], [0.58, -1.04]]] },
  g: { adv: 1.0, s: [[[0, -0.28], [0.3, -0.62], [0.62, -0.95], [0.35, -0.98], [0.1, -0.7], [0.04, -0.28], [0.2, 0.0], [0.5, -0.22], [0.72, -0.78], [0.78, -1.0], [0.72, 0.2], [0.58, 0.8], [0.28, 0.94], [0.18, 0.7], [0.48, 0.3], [0.8, 0.04], [1.02, -0.3]]] },
  h: { adv: 0.92, s: [[[0, -0.25], [0.36, -1.15], [0.52, -1.85], [0.4, -2.02], [0.22, -1.65], [0.12, -0.6], [0.08, 0.0], [0.24, -0.62], [0.48, -0.98], [0.68, -0.86], [0.62, -0.3], [0.68, -0.02], [0.94, -0.3]]] },
  i: { adv: 0.52, s: [[[0, -0.26], [0.22, -0.78], [0.3, -1.0], [0.2, -0.36], [0.26, -0.01], [0.54, -0.3]], DOT(0.38, -1.36)] },
  j: { adv: 0.6, s: [[[0, -0.26], [0.22, -0.78], [0.32, -1.0], [0.28, 0.2], [0.14, 0.8], [-0.1, 0.92], [-0.05, 0.55], [0.3, 0.1], [0.62, -0.3]], DOT(0.42, -1.36)] },
  k: { adv: 0.9, s: [[[0, -0.25], [0.36, -1.15], [0.52, -1.85], [0.4, -2.02], [0.22, -1.65], [0.12, -0.6], [0.08, 0.0]], [[0.16, -0.48], [0.48, -0.96], [0.66, -0.82], [0.4, -0.52], [0.2, -0.48], [0.44, -0.36], [0.56, -0.02], [0.9, -0.3]]] },
  l: { adv: 0.52, s: [[[0, -0.26], [0.38, -1.15], [0.54, -1.85], [0.42, -2.02], [0.24, -1.65], [0.14, -0.55], [0.2, -0.01], [0.54, -0.3]]] },
  m: { adv: 1.18, s: [[[0, -0.1], [0.12, -0.82], [0.16, -1.0], [0.1, -0.4], [0.06, 0.0], [0.2, -0.7], [0.4, -1.0], [0.55, -0.8], [0.48, 0.0], [0.6, -0.72], [0.8, -1.0], [0.96, -0.84], [0.9, -0.26], [0.96, -0.01], [1.2, -0.3]]] },
  n: { adv: 0.9, s: [[[0, -0.1], [0.12, -0.82], [0.16, -1.0], [0.1, -0.4], [0.06, 0.0], [0.22, -0.7], [0.46, -1.0], [0.66, -0.84], [0.6, -0.26], [0.66, -0.01], [0.92, -0.3]]] },
  o: { adv: 0.92, s: [[[0, -0.28], [0.25, -0.7], [0.52, -1.0], [0.2, -0.86], [0.05, -0.42], [0.22, -0.01], [0.56, -0.14], [0.72, -0.6], [0.56, -0.98], [0.48, -0.8], [0.72, -0.76], [0.96, -0.84]]] },
  p: { adv: 0.9, s: [[[0, -0.22], [0.2, -0.8], [0.26, -1.02], [0.2, 0.0], [0.1, 0.9]], [[0.2, -0.6], [0.44, -0.98], [0.72, -0.8], [0.66, -0.2], [0.38, 0.0], [0.2, -0.16], [0.54, -0.1], [0.9, -0.32]]] },
  q: { adv: 0.98, s: [[[0, -0.28], [0.3, -0.62], [0.62, -0.95], [0.35, -0.98], [0.1, -0.7], [0.04, -0.28], [0.2, 0.0], [0.5, -0.22], [0.72, -0.78], [0.78, -1.0], [0.7, 0.9]], [[0.72, 0.3], [0.86, 0.02], [1.0, -0.3]]] },
  r: { adv: 0.76, s: [[[0, -0.22], [0.2, -0.8], [0.26, -1.0], [0.18, -0.3], [0.14, 0.0], [0.24, -0.6], [0.44, -0.92], [0.62, -0.96], [0.66, -0.78], [0.56, -0.62]]] },
  s: { adv: 0.74, s: [[[0, -0.26], [0.34, -0.7], [0.54, -1.04], [0.44, -0.7], [0.58, -0.36], [0.44, -0.01], [0.1, -0.06], [0.3, -0.12], [0.74, -0.3]]] },
  t: { adv: 0.68, s: [[[0, -0.26], [0.3, -0.8], [0.46, -1.55], [0.34, -0.7], [0.28, -0.1], [0.42, -0.01], [0.7, -0.3]], [[0.08, -1.0], [0.4, -1.04], [0.7, -1.06]]] },
  u: { adv: 0.94, s: [[[0, -0.2], [0.12, -0.82], [0.16, -1.0], [0.1, -0.3], [0.24, 0.0], [0.54, -0.4], [0.72, -1.0], [0.62, -0.3], [0.68, -0.01], [0.96, -0.3]]] },
  v: { adv: 0.88, s: [[[0, -0.2], [0.12, -0.82], [0.18, -1.0], [0.25, -0.4], [0.34, 0.0], [0.54, -0.45], [0.74, -1.0], [0.62, -0.94], [0.64, -0.8], [0.9, -0.86]]] },
  w: { adv: 1.15, s: [[[0, -0.2], [0.12, -0.82], [0.15, -1.0], [0.18, -0.35], [0.3, 0.0], [0.48, -0.55], [0.55, -0.8], [0.58, -0.3], [0.7, 0.0], [0.9, -0.5], [1.0, -1.0], [0.92, -0.95], [0.95, -0.8], [1.18, -0.86]]] },
  x: { adv: 0.92, s: [[[0, -0.2], [0.24, -0.9], [0.4, -0.95], [0.54, -0.5], [0.64, -0.05], [0.82, 0.0], [0.96, -0.3]], [[0.74, -1.0], [0.5, -0.55], [0.24, -0.05], [0.08, 0.0]]] },
  y: { adv: 0.94, s: [[[0, -0.2], [0.12, -0.82], [0.16, -1.0], [0.1, -0.3], [0.24, 0.0], [0.54, -0.4], [0.72, -1.0], [0.66, 0.2], [0.5, 0.8], [0.2, 0.95], [0.1, 0.7], [0.4, 0.3], [0.74, 0.04], [0.98, -0.3]]] },
  z: { adv: 0.84, s: [[[0, -0.26], [0.26, -0.86], [0.7, -0.96], [0.3, -0.3], [0.1, 0.0], [0.5, -0.04], [0.6, 0.4], [0.44, 0.86], [0.34, 0.6], [0.6, 0.1], [0.86, -0.3]]] },
  A: { adv: 1.18, s: [[[-0.05, 0.0], [0.4, -1.0], [0.8, -2.02], [0.86, -1.0], [0.9, -0.02], [1.18, -0.3]], [[0.22, -0.78], [0.6, -0.88], [1.0, -0.92]]] },
  B: { adv: 1.22, s: [[[0.36, -1.86], [0.38, -1.0], [0.24, 0.0]], [[-0.02, -1.6], [0.5, -2.02], [1.0, -1.86], [0.95, -1.32], [0.46, -1.06], [1.06, -0.82], [1.0, -0.2], [0.5, 0.02], [0.14, -0.1], [0.62, -0.12], [1.22, -0.32]]] },
  C: { adv: 1.04, s: [[[1.06, -1.7], [0.92, -2.02], [0.46, -1.8], [0.1, -1.0], [0.24, -0.08], [0.7, 0.0], [1.06, -0.3]]] },
  D: { adv: 1.2, s: [[[0.4, -1.9], [0.42, -1.0], [0.3, 0.0]], [[-0.02, -1.6], [0.6, -2.02], [1.16, -1.5], [1.06, -0.5], [0.55, 0.0], [0.1, -0.1], [0.5, -0.2]]] },
  E: { adv: 1.06, s: [[[1.0, -1.8], [0.76, -2.02], [0.36, -1.82], [0.46, -1.3], [0.76, -1.1], [0.26, -0.96], [0.1, -0.4], [0.45, 0.0], [0.84, -0.1], [1.08, -0.3]]] },
  F: { adv: 0.96, s: [[[0.42, -1.9], [0.42, -1.0], [0.26, 0.0], [0.04, -0.04]], [[-0.02, -1.74], [0.6, -1.96], [1.16, -2.02]], [[0.16, -1.0], [0.5, -1.04], [0.82, -1.06]]] },
  G: { adv: 1.18, s: [[[1.06, -1.7], [0.92, -2.02], [0.46, -1.8], [0.1, -1.0], [0.24, -0.08], [0.7, 0.0], [0.94, -0.6], [1.0, -1.0], [0.95, 0.2], [0.8, 0.85], [0.55, 0.9], [0.6, 0.5], [0.95, 0.02], [1.2, -0.3]]] },
  H: { adv: 1.24, s: [[[0.3, -1.96], [0.32, -1.0], [0.18, 0.0]], [[1.06, -2.02], [1.0, -1.0], [0.95, -0.02], [1.24, -0.3]], [[-0.06, -0.94], [0.6, -1.04], [1.2, -1.06]]] },
  I: { adv: 0.74, s: [[[0.1, -1.76], [0.5, -1.96], [0.82, -2.0]], [[0.5, -1.92], [0.4, -0.9], [0.3, 0.0], [0.62, -0.22]]] },
  J: { adv: 0.95, s: [[[0.3, -1.76], [0.7, -1.96], [1.12, -2.0]], [[0.82, -1.96], [0.7, -0.6], [0.55, 0.4], [0.3, 0.85], [0.05, 0.8], [0.0, 0.5], [0.3, 0.1], [0.8, -0.3]]] },
  U: { adv: 1.25, s: [[[0.0, -1.7], [0.25, -2.02], [0.3, -1.2], [0.2, -0.3], [0.45, 0.0], [0.85, -0.4], [1.05, -1.2], [1.15, -2.0], [1.0, -0.8], [0.98, -0.1], [1.1, 0.0], [1.3, -0.3]]] },
  L: { adv: 1.0, s: [[[0.9, -1.86], [0.7, -2.02], [0.46, -1.7], [0.36, -0.8], [0.2, -0.1], [0.0, -0.06], [0.16, -0.2], [0.6, 0.0], [1.0, -0.22]]] },
  M: { adv: 1.34, s: [[[0.0, -0.04], [0.2, -1.2], [0.36, -2.02], [0.55, -1.0], [0.64, -0.3], [0.85, -1.2], [1.1, -2.02], [1.1, -1.0], [1.05, -0.02], [1.34, -0.3]]] },
  N: { adv: 1.22, s: [[[0.0, -0.04], [0.2, -1.2], [0.36, -2.02], [0.56, -1.0], [0.86, 0.0], [1.0, -1.0], [1.1, -1.86], [1.26, -2.02]]] },
  O: { adv: 1.14, s: [[[0.76, -2.02], [0.26, -1.72], [0.05, -0.8], [0.35, 0.0], [0.85, -0.3], [1.05, -1.2], [0.8, -1.96], [0.56, -1.8]]] },
  P: { adv: 1.04, s: [[[0.42, -1.9], [0.42, -1.0], [0.3, 0.0]], [[-0.02, -1.56], [0.56, -2.02], [1.06, -1.8], [1.0, -1.2], [0.56, -0.96], [0.36, -1.0]]] },
  R: { adv: 1.2, s: [[[0.42, -1.9], [0.42, -1.0], [0.3, 0.0]], [[-0.02, -1.56], [0.56, -2.02], [1.06, -1.8], [1.0, -1.2], [0.56, -0.96], [0.46, -1.0], [0.7, -0.8], [0.84, -0.2], [0.94, -0.02], [1.2, -0.3]]] },
  S: { adv: 1.08, s: [[[1.06, -1.76], [0.86, -2.02], [0.46, -1.9], [0.36, -1.5], [0.76, -1.0], [0.9, -0.45], [0.55, 0.0], [0.1, -0.15], [0.05, -0.4], [0.6, -0.2], [1.1, -0.3]]] },
  T: { adv: 1.1, s: [[[0.0, -1.76], [0.6, -1.96], [1.26, -2.02]], [[0.7, -1.96], [0.62, -1.0], [0.5, 0.0], [0.28, -0.06]]] },
  V: { adv: 1.18, s: [[[0.0, -1.7], [0.24, -2.02], [0.4, -1.4], [0.55, 0.0], [0.86, -1.0], [1.14, -1.8], [1.34, -2.02], [1.24, -1.7]]] },
  W: { adv: 1.4, s: [[[0.0, -1.8], [0.2, -2.02], [0.25, -1.0], [0.35, 0.0], [0.6, -1.2], [0.7, -1.5], [0.8, -0.6], [0.9, 0.0], [1.2, -1.0], [1.4, -2.0], [1.3, -1.8]]] },
  '.': { adv: 0.36, s: [DOT(0.12, -0.08)] },
  '!': { adv: 0.5, s: [[[0.42, -2.0], [0.3, -1.0], [0.2, -0.5]], DOT(0.14, -0.08)] },
  "'": { adv: 0.3, s: [[[0.3, -2.0], [0.2, -1.5]]] },
  '&': { adv: 1.1, s: [[[1.0, -0.1], [0.5, -0.9], [0.4, -1.6], [0.6, -2.0], [0.8, -1.6], [0.3, -0.9], [0.1, -0.3], [0.4, 0.0], [0.8, -0.4], [1.0, -0.8]]] },
};
const SPACE_ADV = 0.42;

const scriptCache = new Map<string, { strokes: Path2D[]; width: number }>();

/** Builds the filled brush strokes for `str` at x-height `size`, starting at the origin on the baseline. */
export function scriptShape(str: string, size: number, o: { slant?: number; weight?: number; track?: number } = {}): { strokes: Path2D[]; width: number } {
  const slant = o.slant ?? 0.22;
  const weight = o.weight ?? 1;
  const key = `${str}|${size}|${slant}|${weight}|${o.track ?? 0}`;
  const hit = scriptCache.get(key);
  if (hit) return hit;
  const strokes: Path2D[] = [];
  let pen = 0;
  const thick = 0.24 * weight * size;
  const thin = 0.055 * size + 0.4;
  for (const ch of str) {
    if (ch === ' ') {
      pen += SPACE_ADV * size;
      continue;
    }
    const g = G[ch] ?? G[ch.toLowerCase()];
    if (!g) {
      pen += 0.6 * size;
      continue;
    }
    for (const s of g.s) {
      const pts = s.map(([x, y]) => [pen + (x - y * slant) * size, y * size] as Pt);
      const isDot = s.length === 2 && Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) < 0.1;
      if (isDot) {
        const p = new Path2D();
        p.ellipse(pts[0][0], pts[0][1], thick * 0.55, thick * 0.62, 0.4, 0, Math.PI * 2);
        strokes.push(p);
        continue;
      }
      const P = sampleCurve(pts, 10);
      const widths: number[] = P.map((_, i) => {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        const down = Math.max(0, (dy / l) * 0.9 + (-dx / l) * 0.25);
        return thin + (thick - thin) * Math.pow(Math.min(1, down), 0.8);
      });
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 1; i < widths.length - 1; i++) widths[i] = (widths[i - 1] + widths[i] * 2 + widths[i + 1]) / 4;
      }
      const left: Pt[] = [], right: Pt[] = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        dx /= l;
        dy /= l;
        const end = Math.min(i, P.length - 1 - i);
        const taper = end < 3 ? 0.55 + end * 0.15 : 1;
        const w = widths[i] * taper / 2;
        left.push([P[i][0] - dy * w, P[i][1] + dx * w]);
        right.push([P[i][0] + dy * w, P[i][1] - dx * w]);
      }
      const p = new Path2D();
      p.moveTo(left[0][0], left[0][1]);
      for (const q of left) p.lineTo(q[0], q[1]);
      const e = P[P.length - 1];
      p.arc(e[0], e[1], (widths[widths.length - 1] * 0.55) / 2, 0, 0);
      for (let i = right.length - 1; i >= 0; i--) p.lineTo(right[i][0], right[i][1]);
      p.closePath();
      strokes.push(p);
    }
    pen += (g.adv + (o.track ?? 0)) * size;
  }
  const res = { strokes, width: pen };
  scriptCache.set(key, res);
  return res;
}

export interface ScriptStyle {
  fill?: Fill;
  /** Drop-shadow colour and offset. */
  shadow?: string;
  sx?: number;
  sy?: number;
  /** Outline colour and width. */
  line?: string;
  lw?: number;
  slant?: number;
  weight?: number;
  track?: number;
  align?: 'left' | 'center' | 'right';
}

/** Paints brush-script `str` at (x, baseline y). Returns its width. */
export function script(ctx: Ctx, str: string, x: number, y: number, size: number, st: ScriptStyle = {}): number {
  const { strokes, width } = scriptShape(str, size, st);
  const lw = st.lw ?? Math.max(1.5, size * 0.07);
  const ox = st.align === 'center' ? -width / 2 : st.align === 'right' ? -width : 0;
  ctx.save();
  ctx.translate(x + ox, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (st.shadow) {
    ctx.save();
    ctx.translate(st.sx ?? size * 0.09, st.sy ?? size * 0.11);
    ctx.strokeStyle = st.line ?? INK;
    ctx.lineWidth = lw * 2;
    for (const p of strokes) ctx.stroke(p);
    ctx.fillStyle = st.shadow;
    for (const p of strokes) ctx.fill(p);
    ctx.restore();
  }
  if (st.line !== 'none') {
    ctx.strokeStyle = st.line ?? INK;
    ctx.lineWidth = lw * 2;
    for (const p of strokes) ctx.stroke(p);
  }
  ctx.fillStyle = st.fill ?? C.cream;
  for (const p of strokes) ctx.fill(p);
  ctx.restore();
  return width;
}

export function scriptWidth(str: string, size: number, st: ScriptStyle = {}): number {
  return scriptShape(str, size, st).width;
}

/** Small LRU of pre-rendered sprites, so heavy vector drawings are rasterised once per pose. */
export class SpriteCache {
  private readonly m = new Map<string, HTMLCanvasElement>();
  constructor(private readonly max = 64) {}

  get(key: string, w: number, h: number, draw: (g: Ctx) => void): HTMLCanvasElement {
    const hit = this.m.get(key);
    if (hit) {
      this.m.delete(key);
      this.m.set(key, hit);
      return hit;
    }
    const [c, g] = makeCanvas(w, h);
    draw(g);
    this.m.set(key, c);
    if (this.m.size > this.max) this.m.delete(this.m.keys().next().value!);
    return c;
  }
}
