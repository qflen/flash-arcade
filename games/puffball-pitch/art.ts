/** art.ts: Puffball Pitch's own drawing kit. TV-sport Flash graphics: bevelled bars, starbursts, slanted gold sport capitals and brushy ink. */

export type Pt = [number, number];

export const INK = '#1d1726';
export const NAVY = '#0b2456';
export const BLUE = '#1f4fa0';
export const BLUE_BEVEL = '#6aa0ff';
export const GOLD = '#ffcc22';
export const GOLD_DARK = '#b88400';
export const MINT = '#5fd6a0';
export const CORAL = '#ff6a5a';
export const PUFF = '#fffbe8';
export const PUFF_SHADE = '#d8d0b8';
export const UI_FONT = '"Arial Black", "Arial", "Liberation Sans", sans-serif';

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const noiseCache = new Map<number, (x: number) => number>();
export function noise1(seed: number): (x: number) => number {
  const hit = noiseCache.get(seed);
  if (hit) return hit;
  const r = rng(seed);
  const v = Array.from({ length: 256 }, () => r() * 2 - 1);
  const fn = (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return v[i & 255] * (1 - s) + v[(i + 1) & 255] * s;
  };
  noiseCache.set(seed, fn);
  return fn;
}

export const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function easeOutBack(t: number, k = 1.70158): number {
  const u = t - 1;
  return 1 + (k + 1) * u * u * u + k * u * u;
}

function hexRgb(h: string): [number, number, number] {
  const s = h.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
export function mix(a: string, b: string, t: number): string {
  const A = hexRgb(a), B = hexRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export function rgba(h: string, a: number): string {
  const [r, g, b] = hexRgb(h);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/* ------------------------------------------------------------- geometry */

/** Closed Catmull-Rom curve through control points, as a dense polyline. */
export function smoothLoop(ctrl: Pt[], seg = 8): Pt[] {
  const n = ctrl.length;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    for (let k = 0; k < seg; k++) {
      const t = k / seg, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

/** Open Catmull-Rom curve through control points. */
export function smoothLine(ctrl: Pt[], seg = 8): Pt[] {
  const pts = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  const out: Pt[] = [];
  for (let i = 1; i < pts.length - 2; i++) {
    const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2];
    for (let k = 0; k < seg; k++) {
      const t = k / seg, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

export function ellipsePts(cx: number, cy: number, rx: number, ry: number, n = 28, start = 0): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = start + (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as Pt;
  });
}

export function polyPath(pts: Pt[], close = true): Path2D {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  if (close) p.closePath();
  return p;
}

/**
 * Brushy ink stroke: a filled polygon around the centreline whose width swells and tapers,
 * like a Flash brush-tool line. For closed shapes pass closed=true; the seam overlaps and tapers.
 */
export function inkStroke(ctx: CanvasRenderingContext2D, pts: Pt[], o: { w?: number; taper?: number; vary?: number; seed?: number; color?: string; closed?: boolean } = {}): void {
  const w = o.w ?? 3;
  const taper = o.taper ?? 0.18;
  const vary = o.vary ?? 0.35;
  const n = noise1(o.seed ?? 1);
  let P = pts;
  if (o.closed) {
    const extra = Math.max(2, Math.floor(pts.length * 0.06));
    P = [...pts, ...pts.slice(0, extra)];
  }
  if (P.length < 2) return;
  const acc = [0];
  for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = acc[acc.length - 1] || 1;
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    const t = acc[i] / L;
    let k = 1;
    if (t < taper) k = 0.2 + 0.8 * (t / taper);
    else if (t > 1 - taper) k = 0.2 + 0.8 * ((1 - t) / taper);
    const ww = Math.max(0.3, w * k * (1 + vary * n(acc[i] / 14))) / 2;
    left.push([P[i][0] - dy * ww, P[i][1] + dx * ww]);
    right.push([P[i][0] + dy * ww, P[i][1] - dx * ww]);
  }
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (const p of left) ctx.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fillStyle = o.color ?? INK;
  ctx.fill();
}

/* --------------------------------------------------------------- shapes */

export function roundRectPath(x: number, y: number, w: number, h: number, r: number, skew = 0): Path2D {
  const p = new Path2D();
  const c: Pt[] = [[x + skew, y], [x + w + skew, y], [x + w - skew, y + h], [x - skew, y + h]];
  p.moveTo((c[0][0] + c[1][0]) / 2, y);
  for (let i = 1; i <= 4; i++) {
    const a = c[i % 4], b = c[(i + 1) % 4];
    p.arcTo(a[0], a[1], b[0], b[1], r);
  }
  p.closePath();
  return p;
}

export interface BarStyle {
  top?: string;
  bottom?: string;
  bevel?: string;
  outline?: string;
  r?: number;
  skew?: number;
  shadow?: boolean;
  glow?: number;
}

/** The period TV-graphic bar: glossy split gradient, 1 px white inner highlight, 1 px dark outline, Flash drop shadow. */
export function bevelBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, st: BarStyle = {}): Path2D {
  const top = st.top ?? '#3d72cf';
  const bottom = st.bottom ?? BLUE;
  const bevel = st.bevel ?? BLUE_BEVEL;
  const r = st.r ?? Math.min(8, h / 3);
  const p = roundRectPath(x, y, w, h, r, st.skew ?? 0);
  ctx.save();
  if (st.shadow !== false) {
    ctx.save();
    ctx.translate(4, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fill(p);
    ctx.restore();
  }
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, mix(bevel, '#ffffff', 0.25));
  g.addColorStop(0.48, top);
  g.addColorStop(0.52, bottom);
  g.addColorStop(1, mix(bottom, '#000000', 0.25));
  ctx.fillStyle = g;
  ctx.fill(p);
  if (st.glow) {
    ctx.save();
    ctx.clip(p);
    ctx.globalAlpha = st.glow * 0.35;
    ctx.fillStyle = '#ffffff';
    ctx.fill(p);
    ctx.restore();
  }
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke(roundRectPath(x + 1, y + 1, w - 2, h - 2, Math.max(1, r - 1), st.skew ?? 0));
  ctx.restore();
  ctx.strokeStyle = st.outline ?? NAVY;
  ctx.lineWidth = 1.5;
  ctx.stroke(p);
  ctx.restore();
  return p;
}

/** White italic label with a 1 px dark under-shadow, as on TV score bars. */
export function barText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, o: { color?: string; align?: CanvasTextAlign; italic?: boolean; shadow?: string; maxW?: number } = {}): void {
  ctx.save();
  ctx.font = (o.italic === false ? '' : 'italic ') + '900 ' + size + 'px ' + UI_FONT;
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = o.shadow ?? 'rgba(5,16,45,0.85)';
  ctx.fillText(text, x + 1.2, y + 1.6, o.maxW);
  ctx.fillStyle = o.color ?? '#ffffff';
  ctx.fillText(text, x, y, o.maxW);
  ctx.restore();
}

/** Irregular sticker starburst (no two spikes the same). */
export function starburst(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, o: { points?: number; inner?: number; rot?: number; seed?: number; fill?: string; edge?: string; line?: number; shadow?: boolean; ry?: number } = {}): void {
  const n = o.points ?? 18;
  const rr = rng(o.seed ?? 4);
  const inner = o.inner ?? 0.78;
  const sy = (o.ry ?? r) / r;
  const p = new Path2D();
  for (let i = 0; i < n * 2; i++) {
    const a = (o.rot ?? 0) + (i / (n * 2)) * Math.PI * 2;
    const k = i % 2 === 0 ? 1 - rr() * 0.08 : inner + (rr() - 0.5) * 0.06;
    const px = x + Math.cos(a) * r * k, py = y + Math.sin(a) * r * k * sy;
    if (i === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
  ctx.save();
  if (o.shadow !== false) {
    ctx.save();
    ctx.translate(4, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill(p);
    ctx.restore();
  }
  const fill = o.fill ?? GOLD;
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, mix(fill, '#ffffff', 0.55));
  g.addColorStop(0.6, fill);
  g.addColorStop(1, mix(fill, '#a05a00', 0.35));
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.lineJoin = 'miter';
  ctx.lineWidth = o.line ?? 2.5;
  ctx.strokeStyle = o.edge ?? '#a8410a';
  ctx.stroke(p);
  ctx.restore();
}

/* ------------------------------------------------------- sport lettering */

/** Hand-built block capitals: centrelines on a 100-unit cap height, stroked heavy with square ends. */
const GLYPHS: Record<string, [number, string]> = {
  A: [64, 'M12 88 L12 32 L26 12 L38 12 L52 32 L52 88 M12 56 L52 56'],
  B: [64, 'M12 88 L12 12 L42 12 L50 20 L50 40 L42 49 L12 49 M42 49 L53 58 L53 80 L45 88 L12 88'],
  C: [62, 'M52 22 L44 12 L20 12 L12 20 L12 80 L20 88 L44 88 L52 78'],
  D: [64, 'M12 88 L12 12 L38 12 L52 26 L52 74 L38 88 Z'],
  E: [60, 'M50 12 L12 12 L12 88 L50 88 M12 50 L42 50'],
  F: [58, 'M50 12 L12 12 L12 88 M12 50 L42 50'],
  G: [64, 'M52 22 L44 12 L20 12 L12 20 L12 80 L20 88 L44 88 L52 80 L52 56 L34 56'],
  H: [64, 'M12 12 L12 88 M52 12 L52 88 M12 50 L52 50'],
  I: [24, 'M12 12 L12 88'],
  J: [60, 'M50 12 L50 80 L42 88 L20 88 L12 80 L12 70'],
  K: [62, 'M12 12 L12 88 M12 52 L26 52 L52 12 M26 52 L52 88'],
  L: [56, 'M12 12 L12 88 L50 88'],
  M: [78, 'M12 88 L12 12 L39 52 L66 12 L66 88'],
  N: [64, 'M12 88 L12 12 L52 88 L52 12'],
  O: [64, 'M20 12 L44 12 L52 20 L52 80 L44 88 L20 88 L12 80 L12 20 Z'],
  P: [62, 'M12 88 L12 12 L44 12 L52 20 L52 46 L44 54 L12 54'],
  Q: [66, 'M20 12 L44 12 L52 20 L52 80 L44 88 L20 88 L12 80 L12 20 Z M38 74 L58 98'],
  R: [62, 'M12 88 L12 12 L44 12 L52 20 L52 46 L44 54 L12 54 M34 54 L52 88'],
  S: [62, 'M52 22 L44 12 L20 12 L12 20 L12 42 L20 50 L44 50 L52 58 L52 80 L44 88 L20 88 L12 78'],
  T: [60, 'M6 12 L54 12 M30 12 L30 88'],
  U: [64, 'M12 12 L12 80 L20 88 L44 88 L52 80 L52 12'],
  V: [64, 'M12 12 L12 58 L32 88 L52 58 L52 12'],
  W: [78, 'M12 12 L12 88 L39 62 L66 88 L66 12'],
  X: [62, 'M12 12 L52 88 M52 12 L12 88'],
  Y: [62, 'M10 12 L10 32 L31 52 L52 32 L52 12 M31 52 L31 88'],
  Z: [60, 'M12 12 L50 12 L12 88 L50 88'],
  '0': [62, 'M20 12 L42 12 L50 20 L50 80 L42 88 L20 88 L12 80 L12 20 Z'],
  '1': [44, 'M10 24 L26 12 L26 88'],
  '2': [62, 'M12 22 L20 12 L44 12 L52 20 L52 40 L44 48 L20 56 L12 64 L12 88 L52 88'],
  '3': [62, 'M12 20 L20 12 L44 12 L52 20 L52 42 L44 50 L24 50 M44 50 L52 58 L52 80 L44 88 L20 88 L12 80'],
  '4': [62, 'M42 88 L42 12 L12 62 L56 62'],
  '5': [62, 'M52 12 L12 12 L12 48 L44 48 L52 56 L52 80 L44 88 L20 88 L12 80'],
  '6': [62, 'M50 18 L44 12 L20 12 L12 20 L12 80 L20 88 L44 88 L52 80 L52 56 L44 48 L12 48'],
  '7': [60, 'M10 12 L52 12 L52 26 L28 88'],
  '8': [64, 'M20 12 L44 12 L52 20 L52 42 L44 50 L20 50 L12 42 L12 20 Z M20 50 L44 50 L52 58 L52 80 L44 88 L20 88 L12 80 L12 58 Z'],
  '9': [62, 'M52 52 L20 52 L12 44 L12 20 L20 12 L44 12 L52 20 L52 80 L44 88 L20 88 L14 82'],
  '!': [28, 'M14 12 L14 54 M14 85 L14 88'],
  '?': [62, 'M12 22 L20 12 L44 12 L52 20 L52 38 L32 50 L32 56 M32 85 L32 88'],
  ':': [26, 'M13 34 L13 38 M13 76 L13 80'],
  '-': [50, 'M12 52 L38 52'],
  "'": [24, 'M12 12 L12 34'],
  '.': [26, 'M13 84 L13 88'],
  ' ': [30, ''],
};

function glyphPolys(d: string): Pt[][] {
  const toks = d.match(/[MLZ]|-?[\d.]+/g) ?? [];
  const polys: Pt[][] = [];
  let cur: Pt[] | null = null;
  let i = 0;
  let cmd = '';
  while (i < toks.length) {
    const t = toks[i];
    if (t === 'M' || t === 'L' || t === 'Z') {
      cmd = t;
      i++;
      if (cmd === 'Z' && cur) cur.push(cur[0]);
      continue;
    }
    const p: Pt = [+toks[i], +toks[i + 1]];
    i += 2;
    if (cmd === 'M') {
      cur = [p];
      polys.push(cur);
      cmd = 'L';
    } else cur?.push(p);
  }
  return polys;
}

export interface SportStyle {
  size: number;
  fill?: [string, string, string];
  outline?: string;
  outlineW?: number;
  shadow?: number;
  weight?: number;
  slant?: number;
  track?: number;
  shine?: boolean;
}

const RES = 2;
const sportCache = new Map<string, { c: HTMLCanvasElement; w: number; h: number; ox: number; oy: number }>();

/**
 * Heavy italic sport capitals: glyph paths slanted (12 degrees by default), a light-top dark-bottom
 * fill gradient, a dark outline, a hard drop shadow and a white specular stripe over the upper third.
 * Rendered once per string and style, then blitted.
 */
export function sportText(text: string, st: SportStyle): { c: HTMLCanvasElement; w: number; h: number; ox: number; oy: number } {
  const key = text + '|' + JSON.stringify(st);
  const hit = sportCache.get(key);
  if (hit) return hit;
  const s = st.size / 100;
  const weight = (st.weight ?? 20) * s;
  const ol = st.outlineW ?? Math.max(3, st.size * 0.05);
  const sh = st.shadow ?? Math.max(3, Math.round(st.size * 0.07));
  const slant = Math.tan(((st.slant ?? 12) * Math.PI) / 180);
  const track = (st.track ?? 6) * s;
  let adv = 0;
  for (const ch of text) adv += (GLYPHS[ch] ?? GLYPHS[' '])[0] * s + track;
  adv -= track;
  const pad = weight / 2 + ol + 2;
  const w = adv + st.size * slant + pad * 2 + sh;
  const h = st.size + pad * 2 + sh;
  const ox = pad + st.size * slant;
  const oy = pad;
  const mk = () => {
    const c = makeCanvas(w * RES, h * RES);
    const g = c.getContext('2d')!;
    g.scale(RES, RES);
    return { c, g };
  };
  const strokeAll = (g: CanvasRenderingContext2D, lw: number, style: string | CanvasGradient, dx: number, dy: number) => {
    g.save();
    g.translate(dx, dy);
    g.lineWidth = lw;
    g.lineCap = 'square';
    g.lineJoin = 'miter';
    g.miterLimit = 2.2;
    g.strokeStyle = style;
    let x = ox;
    for (const ch of text) {
      const [a, d] = GLYPHS[ch] ?? GLYPHS[' '];
      for (const poly of glyphPolys(d)) {
        g.beginPath();
        poly.forEach(([px, py], i) => {
          const X = x + px * s - (py * s) * slant;
          const Y = oy + py * s;
          if (i === 0) g.moveTo(X, Y);
          else g.lineTo(X, Y);
        });
        if (poly.length === 2 && poly[0][0] === poly[1][0] && Math.abs(poly[0][1] - poly[1][1]) <= 4) g.lineTo(x + poly[1][0] * s - poly[1][1] * s * slant + 0.01, oy + poly[1][1] * s);
        g.stroke();
      }
      x += a * s + track;
    }
    g.restore();
  };
  const out = mk();
  const outline = st.outline ?? NAVY;
  strokeAll(out.g, weight + ol * 2, 'rgba(4,12,36,0.85)', sh, sh);
  strokeAll(out.g, weight + ol * 2, outline, 0, 0);
  const fill = mk();
  const [c0, c1, c2] = st.fill ?? ['#fff4b0', GOLD, GOLD_DARK];
  const grad = fill.g.createLinearGradient(0, oy, 0, oy + st.size);
  grad.addColorStop(0, c0);
  grad.addColorStop(0.45, c1);
  grad.addColorStop(1, c2);
  strokeAll(fill.g, weight, grad, 0, 0);
  if (st.shine !== false) {
    fill.g.save();
    fill.g.globalCompositeOperation = 'source-atop';
    fill.g.fillStyle = 'rgba(255,255,255,0.6)';
    fill.g.beginPath();
    fill.g.moveTo(0, oy + st.size * 0.1);
    fill.g.lineTo(w, oy + st.size * 0.04);
    fill.g.lineTo(w, oy + st.size * 0.24);
    fill.g.lineTo(0, oy + st.size * 0.34);
    fill.g.closePath();
    fill.g.fill();
    fill.g.restore();
  }
  out.g.setTransform(1, 0, 0, 1, 0, 0);
  out.g.drawImage(fill.c, 0, 0);
  const res = { c: out.c, w, h, ox, oy };
  sportCache.set(key, res);
  return res;
}

/** Draws sport lettering centred on (x, y) with an optional scale and rotation. */
export function drawSport(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, st: SportStyle, scale = 1, rot = 0): number {
  const t = sportText(text, st);
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (scale !== 1) ctx.scale(scale, scale);
  ctx.drawImage(t.c, -t.w / 2, -t.h / 2, t.w, t.h);
  ctx.restore();
  return t.w;
}
