/**
 * Volt & Moss drawing kit: painted Flash-era industrial look (gradient fills, bevelled
 * iron plates, rivets, stamped labels, stencil lettering, seven-segment LCD digits).
 * Everything is drawn in code; nothing here is shared with other games.
 */

/** Dark brown-green ink used for every outline. */
export const INK = '#1b1a14';

export const PAL = {
  duskTeal: '#1f3d4a',
  hazeViolet: '#4b3f63',
  brick: '#6b4a3a',
  mortar: '#3b5a3a',
  iron: '#5a6670',
  rust: '#8a4b2a',
  sodium: '#ffc65a',
  live: '#39d0ff',
  spark: '#fff27a',
  bramble: '#7b3fa0',
  thorn: '#d9c3ff',
  tar: '#191020',
  tarSheen: '#6a5a7a',
  cream: '#efe6cf',
  enamelRed: '#b8322a',
  amber: '#ffb43a',
  copper: '#c9773a',
  brass: '#c9a04a',
  leaf: '#6fae3a',
  leafDark: '#3f7a2a',
} as const;

export const FONT_STACK = '"Arial Black", "Arial", "Liberation Sans", sans-serif';
export const MONO_STACK = '"Courier New", "Liberation Mono", "Courier", monospace';

export type Ctx = CanvasRenderingContext2D;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(x: number, y: number, k = 0): number {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 1-D value noise in -1..1. */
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

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}

function toRGB(c: string): [number, number, number] {
  if (c.startsWith('rgb')) {
    const m = c.match(/[\d.]+/g)!.map(Number);
    return [m[0], m[1], m[2]];
  }
  const h = c.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function rgba(c: string, a: number): string {
  const [r, g, b] = toRGB(c);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}

export function lerpc(a: string, b: string, t: number): string {
  const A = toRGB(a);
  const B = toRGB(b);
  return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeOutBack = (x: number, s = 1.70158) => {
  const t = x - 1;
  return 1 + t * t * ((s + 1) * t + s);
};
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

/** Critically-damped-ish spring on {x, v} toward target. */
export function spring(s: { x: number; v: number }, target: number, dt: number, k = 300, d = 18): void {
  s.v += ((target - s.x) * k - s.v * d) * dt;
  s.x += s.v * dt;
}

/** Fill a path with a linear gradient from c1 at (x0,y0) to c2 at (x1,y1). */
export function painted(ctx: Ctx, path: Path2D, c1: string, c2: string, x0: number, y0: number, x1: number, y1: number): void {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fill(path);
}

/** Random flecks of colour clipped to a path: paint grain, grime and dirt. */
export function speckle(ctx: Ctx, path: Path2D | null, x: number, y: number, w: number, h: number, col: string, n: number, seed: number, size = 1.6, a = 0.25): void {
  const r = rng(seed);
  ctx.save();
  if (path) ctx.clip(path);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rgba(col, a * (0.4 + r() * 0.6));
    ctx.fillRect(x + r() * w, y + r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
  ctx.restore();
}

/** A soft painterly blob (used for cloud bands and grime), blurred where the canvas supports filters. */
export function brush(ctx: Ctx, x: number, y: number, rx: number, ry: number, col: string, a: number, seed: number, blur = 6): void {
  const n = noise1(seed);
  const p = new Path2D();
  for (let k = 0; k <= 40; k++) {
    const an = (k / 40) * Math.PI * 2;
    const r = 1 + 0.22 * n(k * 0.55);
    p.lineTo(x + Math.cos(an) * rx * r, y + Math.sin(an) * ry * r);
  }
  p.closePath();
  ctx.save();
  ctx.filter = 'blur(' + blur + 'px)';
  ctx.globalAlpha = a;
  ctx.fillStyle = col;
  ctx.fill(p);
  ctx.restore();
}

/** Domed screw or rivet head; slot=true cuts a screwdriver slot at a seeded angle. */
export function rivet(ctx: Ctx, x: number, y: number, r = 3, slot = false, seed = 1): void {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 0.3, x, y, r);
  g.addColorStop(0, '#d8dde0');
  g.addColorStop(0.5, '#8a949a');
  g.addColorStop(1, '#3a4248');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,20,20,0.7)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  if (slot) {
    const a = rng(seed)() * 3;
    ctx.strokeStyle = 'rgba(20,20,20,0.8)';
    ctx.lineWidth = Math.max(0.8, r * 0.36);
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * r * 0.7, y - Math.sin(a) * r * 0.7);
    ctx.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
    ctx.stroke();
  }
}

export interface PlateOpts {
  base?: string;
  r?: number;
  seed?: number;
  rust?: number;
  line?: number;
  screws?: boolean;
  /** Screw inset from the corners. */
  m?: number;
  /** Bevel strength 0..1 (1 = raised, negative = pressed in). */
  bevel?: number;
  grain?: boolean;
}

/** A bevelled, grainy metal plate with corner screws (the Flash Bevel filter look). */
export function plate(ctx: Ctx, x: number, y: number, w: number, h: number, o: PlateOpts = {}): Path2D {
  const base = o.base ?? PAL.iron;
  const seed = o.seed ?? 1;
  const p = new Path2D();
  p.roundRect(x, y, w, h, o.r ?? 4);
  painted(ctx, p, lerpc(base, '#ffffff', 0.18), lerpc(base, '#000000', 0.28), x, y, x + w * 0.3, y + h);
  if (o.grain !== false) {
    speckle(ctx, p, x, y, w, h, '#2a2018', Math.min(600, Math.floor((w * h) / 40)), seed, 1.4, 0.3);
    speckle(ctx, p, x, y, w, h, '#c8d0d4', Math.min(300, Math.floor((w * h) / 120)), seed + 5, 1, 0.25);
  }
  if (o.rust) {
    const rr = rng(seed + 9);
    ctx.save();
    ctx.clip(p);
    for (let i = 0; i < o.rust; i++) {
      const rx = x + rr() * w;
      const ry = y + h * (0.45 + rr() * 0.55);
      const rad = 6 + rr() * 12;
      const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rad);
      g.addColorStop(0, 'rgba(138,75,42,0.55)');
      g.addColorStop(1, 'rgba(138,75,42,0)');
      ctx.fillStyle = g;
      ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
    }
    ctx.restore();
  }
  const bv = o.bevel ?? 1;
  ctx.save();
  ctx.clip(p);
  ctx.lineWidth = 2;
  ctx.strokeStyle = bv > 0 ? 'rgba(255,255,255,' + 0.35 * bv + ')' : 'rgba(0,0,0,' + 0.45 * -bv + ')';
  ctx.beginPath();
  ctx.moveTo(x + 1, y + h - 1);
  ctx.lineTo(x + 1, y + 1);
  ctx.lineTo(x + w - 1, y + 1);
  ctx.stroke();
  ctx.strokeStyle = bv > 0 ? 'rgba(0,0,0,' + 0.45 * bv + ')' : 'rgba(255,255,255,' + 0.3 * -bv + ')';
  ctx.beginPath();
  ctx.moveTo(x + w - 1, y + 1);
  ctx.lineTo(x + w - 1, y + h - 1);
  ctx.lineTo(x + 1, y + h - 1);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = o.line ?? 1.6;
  ctx.stroke(p);
  if (o.screws !== false) {
    const m = o.m ?? 6;
    const sr = Math.min(2.6, h / 8);
    rivet(ctx, x + m, y + m, sr, true, seed + 1);
    rivet(ctx, x + w - m, y + m, sr, true, seed + 2);
    rivet(ctx, x + m, y + h - m, sr, true, seed + 3);
    rivet(ctx, x + w - m, y + h - m, sr, true, seed + 4);
  }
  return p;
}

export interface StampOpts {
  size?: number;
  color?: string;
  align?: CanvasTextAlign;
  track?: number;
  weight?: string;
  font?: string;
  /** Embossed (light top-left, dark bottom-right) vs. debossed into the plate. */
  emboss?: boolean;
}

/** Stamped capitals with a 1 px dark bottom-right inner shadow (embossed plate lettering). */
export function stamp(ctx: Ctx, text: string, x: number, y: number, o: StampOpts = {}): number {
  ctx.save();
  ctx.font = (o.weight ?? '900') + ' ' + (o.size ?? 16) + 'px ' + (o.font ?? FONT_STACK);
  ctx.textAlign = o.align ?? 'left';
  ctx.textBaseline = 'middle';
  const c = ctx as Ctx & { letterSpacing?: string };
  if (c.letterSpacing !== undefined) c.letterSpacing = (o.track ?? 1) + 'px';
  const w = ctx.measureText(text).width;
  if (o.emboss !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(text, x + 1, y + 1.2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillText(text, x - 0.6, y - 0.6);
  }
  ctx.fillStyle = o.color ?? PAL.cream;
  ctx.fillText(text, x, y);
  ctx.restore();
  return w;
}

export function textWidth(ctx: Ctx, text: string, size: number, track = 1, font = FONT_STACK, weight = '900'): number {
  ctx.save();
  ctx.font = weight + ' ' + size + 'px ' + font;
  const c = ctx as Ctx & { letterSpacing?: string };
  if (c.letterSpacing !== undefined) c.letterSpacing = track + 'px';
  const w = ctx.measureText(text).width;
  ctx.restore();
  return w;
}

/** Typewriter text (work orders, notes). */
export function typed(ctx: Ctx, text: string, x: number, y: number, size: number, color = '#2a2018', align: CanvasTextAlign = 'left'): void {
  ctx.save();
  ctx.font = 'bold ' + size + 'px ' + MONO_STACK;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function wrapLines(ctx: Ctx, text: string, maxW: number, size: number, font = MONO_STACK, weight = 'bold'): string[] {
  ctx.save();
  ctx.font = weight + ' ' + size + 'px ' + font;
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (ctx.measureText(next).width > maxW && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  ctx.restore();
  return out;
}

// ---------------------------------------------------------------- chains, cables, switches

/** A chain of alternating links from (x0,y0) to (x1,y1). */
export function chain(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, link = 9, w = 1): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(len / link));
  const ang = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    ctx.save();
    ctx.translate(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    ctx.rotate(ang + (i % 2 ? Math.PI / 2 : 0));
    ctx.beginPath();
    if (i % 2) ctx.ellipse(0, 0, 1.2 * w, 2 * w, Math.PI / 2, 0, Math.PI * 2);
    else ctx.ellipse(0, 0, (link / 1.5) * 0.5 * w + 1.5, 2.6 * w, 0, 0, Math.PI * 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3 * w;
    ctx.stroke();
    ctx.strokeStyle = '#9aa4aa';
    ctx.lineWidth = 1.3 * w;
    ctx.stroke();
    ctx.restore();
  }
}

/** Insulated cable: ink edge, coloured core, thin sheen. */
export function cable(ctx: Ctx, path: Path2D, core: string, w = 4): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 3;
  ctx.stroke(path);
  ctx.strokeStyle = core;
  ctx.lineWidth = w;
  ctx.stroke(path);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = Math.max(0.8, w * 0.3);
  ctx.stroke(path);
  ctx.restore();
}

/** A jagged spark polyline from (x,y) heading roughly along angle a. */
export function spark(ctx: Ctx, x: number, y: number, a: number, len: number, seed: number, col: string = PAL.live, w = 1.4): void {
  const r = rng(seed);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let px = x;
  let py = y;
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    px += (Math.cos(a) * len) / steps + (r() - 0.5) * len * 0.45;
    py += (Math.sin(a) * len) / steps + (r() - 0.5) * len * 0.45;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** Additive radial glow. */
export function glow(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/**
 * A toggle switch drawn in slight perspective on a bolted base. on tilts the lever up-right.
 * Returns nothing; (x, y) is the top-left of the base.
 */
export function toggleSwitch(ctx: Ctx, x: number, y: number, w: number, h: number, on: boolean, label: string, push = 0): void {
  plate(ctx, x, y + push, w, h, { base: '#4a545c', seed: Math.round(x), m: 4.5, bevel: 1 - push });
  const cx = x + w / 2;
  const cy = y + h * 0.58 + push;
  // collar
  ctx.fillStyle = '#20262a';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(on ? 0.55 : -0.55);
  const kg = ctx.createLinearGradient(-3, 0, 3, 0);
  kg.addColorStop(0, '#eef2f4');
  kg.addColorStop(1, '#6a767e');
  ctx.fillStyle = INK;
  ctx.fillRect(-3, -h * 0.5, 6, h * 0.5);
  ctx.fillStyle = kg;
  ctx.fillRect(-2, -h * 0.5 + 1, 4, h * 0.5 - 1);
  ctx.beginPath();
  ctx.arc(0, -h * 0.5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
  if (label) stamp(ctx, label, cx, y + h + 8 + push, { size: 8, align: 'center', color: PAL.cream, track: 1 });
}

/** An indicator lamp; on lights it with an additive glow. */
export function lamp(ctx: Ctx, x: number, y: number, r: number, col: string, on: boolean, off = '#3a4a3a'): void {
  if (on) glow(ctx, x, y, r * 3.4, col, 0.75);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0.3, x, y, r);
  g.addColorStop(0, on ? '#ffffff' : lerpc(off, '#ffffff', 0.25));
  g.addColorStop(0.4, on ? col : off);
  g.addColorStop(1, on ? lerpc(col, '#000000', 0.35) : lerpc(off, '#000000', 0.4));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

// ---------------------------------------------------------------- seven-segment LCD

const SEGS: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcfgd', '-': 'g', ' ': '',
};

/** Amber seven-segment digits drawn as segments, with ghost segments unlit. Returns the end x. */
export function lcd(ctx: Ctx, text: string, x: number, y: number, h: number, col: string = PAL.amber): number {
  const w = h * 0.52;
  const lw = Math.max(1.6, h * 0.13);
  const g = lw * 0.9;
  const segs: Record<string, [number, number, number, number]> = {
    a: [0, 0, w, 0], b: [w, 0, w, h / 2], c: [w, h / 2, w, h], d: [0, h, w, h], e: [0, h / 2, 0, h], f: [0, 0, 0, h / 2], g: [0, h / 2, w, h / 2],
  };
  ctx.save();
  ctx.lineCap = 'round';
  let cx = x;
  for (const ch of text) {
    if (ch === ':' || ch === '.') {
      ctx.fillStyle = col;
      ctx.shadowColor = rgba(col, 0.8);
      ctx.shadowBlur = 5;
      const d = lw * 1.05;
      if (ch === ':') {
        ctx.fillRect(cx + 1, y + h * 0.28 - d / 2, d, d);
        ctx.fillRect(cx + 1, y + h * 0.72 - d / 2, d, d);
      } else ctx.fillRect(cx + 1, y + h - d / 2, d, d);
      cx += d + 4;
      continue;
    }
    const on = SEGS[ch] ?? '';
    const sk = h * 0.08;
    for (const k of 'abcdefg') {
      const lit = on.includes(k);
      const [x0, y0, x1, y1] = segs[k];
      const horiz = y0 === y1;
      ctx.strokeStyle = lit ? col : rgba(col, 0.09);
      ctx.shadowColor = lit ? rgba(col, 0.8) : 'transparent';
      ctx.shadowBlur = lit ? 6 : 0;
      ctx.lineWidth = lw;
      ctx.beginPath();
      const sx0 = cx + x0 + sk * (1 - y0 / h) + (horiz ? g : 0);
      const sx1 = cx + x1 + sk * (1 - y1 / h) - (horiz ? g : 0);
      ctx.moveTo(sx0, y + y0 + (horiz ? 0 : g));
      ctx.lineTo(sx1, y + y1 - (horiz ? 0 : g));
      ctx.stroke();
    }
    cx += w + lw + 3;
  }
  ctx.restore();
  return cx;
}

export function lcdWidth(text: string, h: number): number {
  const w = h * 0.52;
  const lw = Math.max(1.6, h * 0.13);
  let cx = 0;
  for (const ch of text) cx += ch === ':' || ch === '.' ? lw * 1.05 + 4 : w + lw + 3;
  return cx;
}

/** A round cream gauge with a coloured needle showing value of max. */
export function gauge(ctx: Ctx, cx: number, cy: number, r: number, value: number, max: number, col: string, icon: (x: number, y: number) => void): void {
  const p = new Path2D();
  p.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#2a3036';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
  ctx.fill();
  painted(ctx, p, '#f6eed8', '#c8b890', cx - r, cy - r, cx + r, cy + r);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke(p);
  icon(cx, cy + r * 0.38);
  const a0 = Math.PI * 0.8;
  const span = Math.PI * 1.4;
  const n = Math.max(1, max);
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * span;
    ctx.strokeStyle = INK;
    ctx.lineWidth = i === n ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66);
    ctx.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
    ctx.stroke();
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(184,50,42,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, a0 + span * 0.85, a0 + span);
  ctx.stroke();
  ctx.restore();
  const a = a0 + (Math.min(value, n) / n) * span;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.35, cy - r * 0.4, r * 0.35, r * 0.18, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- stencil lettering

/** Centreline glyphs on a 100-unit cap height: [advance, SVG path with M/L/Q/Z]. */
const GLYPHS: Record<string, [number, string]> = {
  A: [60, 'M5 100 L30 0 L55 100 M16 62 L44 62'],
  B: [60, 'M8 100 L8 0 L30 0 Q52 0 52 24 Q52 48 30 48 L8 48 M30 48 Q56 48 56 74 Q56 100 30 100 L8 100'],
  C: [58, 'M54 16 Q46 0 30 0 Q4 0 4 50 Q4 100 30 100 Q46 100 54 84'],
  D: [60, 'M8 0 L8 100 L24 100 Q56 100 56 50 Q56 0 24 0 Z'],
  E: [54, 'M50 0 L8 0 L8 100 L50 100 M8 48 L40 48'],
  F: [52, 'M50 0 L8 0 L8 100 M8 48 L40 48'],
  G: [60, 'M54 16 Q46 0 30 0 Q4 0 4 50 Q4 100 30 100 Q56 100 56 58 L34 58'],
  H: [60, 'M8 0 L8 100 M52 0 L52 100 M8 50 L52 50'],
  I: [18, 'M9 0 L9 100'],
  K: [58, 'M8 0 L8 100 M52 0 L10 60 M26 42 L54 100'],
  L: [50, 'M8 0 L8 100 L48 100'],
  M: [70, 'M6 100 L10 0 L35 62 L60 0 L64 100'],
  N: [60, 'M8 100 L8 0 L52 100 L52 0'],
  O: [60, 'M30 0 Q4 0 4 50 Q4 100 30 100 Q56 100 56 50 Q56 0 30 0 Z'],
  P: [56, 'M8 100 L8 0 L28 0 Q54 0 54 27 Q54 54 28 54 L8 54'],
  R: [58, 'M8 100 L8 0 L28 0 Q54 0 54 27 Q54 54 28 54 L8 54 M28 54 L54 100'],
  S: [56, 'M50 14 Q42 0 28 0 Q6 0 6 24 Q6 44 28 50 Q52 56 52 76 Q52 100 28 100 Q10 100 3 84'],
  T: [58, 'M2 0 L56 0 M29 0 L29 100'],
  U: [60, 'M8 0 L8 66 Q8 100 30 100 Q52 100 52 66 L52 0'],
  V: [60, 'M4 0 L30 100 L56 0'],
  W: [72, 'M2 0 L17 100 L36 38 L55 100 L70 0'],
  Y: [58, 'M4 0 L29 48 L54 0 M29 48 L29 100'],
  '0': [56, 'M28 0 Q4 0 4 50 Q4 100 28 100 Q52 100 52 50 Q52 0 28 0 Z'],
  '1': [34, 'M6 18 L22 0 L22 100'],
  '2': [56, 'M6 20 Q10 0 30 0 Q52 0 52 26 Q52 46 6 100 L52 100'],
  '3': [56, 'M6 12 Q14 0 28 0 Q52 0 52 24 Q52 48 26 48 Q54 48 54 74 Q54 100 28 100 Q12 100 4 88'],
  '4': [58, 'M40 100 L40 0 L4 66 L56 66'],
  '5': [56, 'M50 0 L12 0 L8 44 Q18 38 30 38 Q54 38 54 68 Q54 100 28 100 Q12 100 4 88'],
  '6': [56, 'M48 8 Q40 0 30 0 Q4 0 4 56 Q4 100 30 100 Q54 100 54 70 Q54 42 30 42 Q12 42 5 58'],
  '7': [56, 'M4 0 L52 0 L20 100'],
  '8': [58, 'M29 0 Q8 0 8 24 Q8 48 29 48 Q50 48 50 24 Q50 0 29 0 Z M29 48 Q4 48 4 74 Q4 100 29 100 Q54 100 54 74 Q54 48 29 48 Z'],
  '9': [56, 'M52 44 Q46 58 28 58 Q4 58 4 30 Q4 0 28 0 Q54 0 54 40 Q54 100 26 100 Q14 100 7 93'],
  '!': [22, 'M11 0 L11 64 M11 92 L11 100'],
  '-': [44, 'M6 54 L38 54'],
  ' ': [30, ''],
};

/** Stencil bridges (cuts through counters), in glyph units: [x0, y0, x1, y1]. */
const BRIDGES: Record<string, [number, number, number, number][]> = {
  O: [[30, -4, 30, 12], [30, 88, 30, 104]],
  '0': [[28, -4, 28, 12], [28, 88, 28, 104]],
  D: [[2, 40, 20, 40]],
  A: [[30, -6, 30, 16]],
  R: [[2, 27, 20, 27]],
  P: [[2, 27, 20, 27]],
  B: [[2, 24, 20, 24], [2, 74, 20, 74]],
  '8': [[29, -4, 29, 10], [29, 90, 29, 104]],
  '6': [[30, 88, 30, 104]],
  '9': [[28, -4, 28, 12]],
  Q: [[30, -4, 30, 12]],
};

function svgPolys(d: string, tf: (x: number, y: number) => [number, number]): [number, number][][] {
  const toks = d.match(/[MLQZ]|-?[\d.]+/g) ?? [];
  const polys: [number, number][][] = [];
  let cur: [number, number][] = [];
  let i = 0;
  let cmd = '';
  let start: [number, number] = [0, 0];
  let last: [number, number] = [0, 0];
  while (i < toks.length) {
    const t = toks[i];
    if (/[MLQZ]/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'Z') {
        cur.push(tf(start[0], start[1]));
        continue;
      }
    }
    if (cmd === 'M') {
      const p: [number, number] = [+toks[i], +toks[i + 1]];
      i += 2;
      cur = [tf(p[0], p[1])];
      polys.push(cur);
      start = p;
      last = p;
      cmd = 'L';
    } else if (cmd === 'L') {
      const p: [number, number] = [+toks[i], +toks[i + 1]];
      i += 2;
      cur.push(tf(p[0], p[1]));
      last = p;
    } else if (cmd === 'Q') {
      const c: [number, number] = [+toks[i], +toks[i + 1]];
      const p: [number, number] = [+toks[i + 2], +toks[i + 3]];
      i += 4;
      for (let k = 1; k <= 10; k++) {
        const s = k / 10;
        const u = 1 - s;
        cur.push(tf(u * u * last[0] + 2 * u * s * c[0] + s * s * p[0], u * u * last[1] + 2 * u * s * c[1] + s * s * p[1]));
      }
      last = p;
    } else i++;
  }
  return polys;
}

export interface StencilOpts {
  size?: number;
  weight?: number;
  track?: number;
  seed?: number;
  color?: string;
  chips?: number;
  bridge?: number;
  wobble?: number;
  overspray?: number;
}

export function stencilWidth(text: string, o: StencilOpts = {}): number {
  const s = (o.size ?? 80) / 100;
  let w = 0;
  for (const ch of text) {
    const g = GLYPHS[ch.toUpperCase()];
    w += (g ? g[0] : 30) * s + (o.track ?? 4) * s;
  }
  return w;
}

/**
 * Sprayed stencil lettering: thick square-ended strokes from centreline glyphs, stencil bridges
 * cut through the counters, a soft overspray halo, and chips knocked out of the paint.
 * (x, y) is the left end of the baseline. Draws via an offscreen layer; meant for cached art.
 */
export function stencil(ctx: Ctx, text: string, x: number, y: number, o: StencilOpts = {}): number {
  const size = o.size ?? 80;
  const s = size / 100;
  const wgt = o.weight ?? 20;
  const seed = o.seed ?? 3;
  const r = rng(seed);
  const tw = stencilWidth(text, o);
  const pad = wgt * s + 12;
  const [L, g] = makeCanvas(tw + pad * 2, size * 1.2 + pad * 2);
  const ox = pad;
  const oy = pad + size * 1.05;
  let cx = ox;
  for (const ch of text) {
    const G = GLYPHS[ch.toUpperCase()];
    if (!G) {
      cx += 30 * s;
      continue;
    }
    const [adv, d] = G;
    const rot = (r() - 0.5) * (o.wobble ?? 0.04);
    const dy = (r() - 0.5) * size * 0.03;
    const gx = cx;
    const tf = (px: number, py: number): [number, number] => {
      const lx = px - adv / 2;
      const ly = py - 50;
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      return [gx + (adv * s) / 2 + (lx * c - ly * sn) * s, oy + dy - 50 * s + (lx * sn + ly * c) * s];
    };
    g.save();
    g.lineWidth = wgt * s;
    g.lineCap = 'square';
    g.lineJoin = 'miter';
    g.miterLimit = 3;
    g.strokeStyle = '#000';
    for (const poly of svgPolys(d, tf)) {
      g.beginPath();
      g.moveTo(poly[0][0], poly[0][1]);
      for (const p of poly.slice(1)) g.lineTo(p[0], p[1]);
      g.stroke();
    }
    g.restore();
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = (o.bridge ?? 4) * s;
    g.lineCap = 'butt';
    for (const [a, b, c2, d2] of BRIDGES[ch.toUpperCase()] ?? []) {
      const p1 = tf(a, b);
      const p2 = tf(c2, d2);
      g.beginPath();
      g.moveTo(p1[0], p1[1]);
      g.lineTo(p2[0], p2[1]);
      g.stroke();
    }
    g.restore();
    cx += adv * s + (o.track ?? 4) * s;
  }
  const [out, og] = makeCanvas(L.width, L.height);
  og.filter = 'blur(' + Math.max(1, size * 0.03) + 'px)';
  og.globalAlpha = o.overspray ?? 0.35;
  og.drawImage(L, 0, 0);
  og.filter = 'none';
  og.globalAlpha = 1;
  og.drawImage(L, 0, 0);
  og.globalCompositeOperation = 'source-in';
  og.fillStyle = o.color ?? '#1f2a30';
  og.fillRect(0, 0, out.width, out.height);
  og.globalCompositeOperation = 'destination-out';
  const rr = rng(seed + 5);
  og.lineCap = 'round';
  for (let i = 0; i < (o.chips ?? 40); i++) {
    const px = ox + rr() * tw;
    const py = oy - size + rr() * size;
    og.globalAlpha = 0.5 + rr() * 0.5;
    og.lineWidth = (0.8 + rr() * 1.6) * Math.max(0.6, s * 1.4);
    const a = rr() * Math.PI;
    const l = (2 + rr() * 7) * Math.max(0.6, s * 1.3);
    og.beginPath();
    og.moveTo(px, py);
    og.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    og.stroke();
    if (rr() < 0.3) {
      og.beginPath();
      og.arc(px, py, (1.5 + rr() * 2.5) * Math.max(0.6, s * 1.3), 0, Math.PI * 2);
      og.fill();
    }
  }
  ctx.drawImage(out, x - ox, y - oy);
  return x + tw;
}

// ---------------------------------------------------------------- small icons

export function boltPath(cx: number, cy: number, h: number): Path2D {
  const s = h / 20;
  const p = new Path2D();
  p.moveTo(cx + 2.5 * s, cy - 10 * s);
  p.lineTo(cx - 6 * s, cy + 1.5 * s);
  p.lineTo(cx - 0.5 * s, cy + 1.5 * s);
  p.lineTo(cx - 3 * s, cy + 10 * s);
  p.lineTo(cx + 6.5 * s, cy - 2 * s);
  p.lineTo(cx + 0.8 * s, cy - 2 * s);
  p.closePath();
  return p;
}

export function seedPath(cx: number, cy: number, h: number): Path2D {
  const s = h / 20;
  const p = new Path2D();
  p.moveTo(cx, cy - 10 * s);
  p.quadraticCurveTo(cx + 9 * s, cy - 2 * s, cx + 5 * s, cy + 8 * s);
  p.quadraticCurveTo(cx, cy + 11 * s, cx - 5 * s, cy + 8 * s);
  p.quadraticCurveTo(cx - 9 * s, cy - 2 * s, cx, cy - 10 * s);
  p.closePath();
  return p;
}

/** A painted bolt-shaped spark gem (Volt's) or seed (Moss's), centred at (x, y). */
export function gemIcon(ctx: Ctx, who: 'volt' | 'moss', x: number, y: number, h: number): void {
  if (who === 'volt') {
    const b = boltPath(x, y, h);
    painted(ctx, b, '#fff6a0', '#e0a81e', x - h * 0.35, y - h / 2, x + h * 0.35, y + h / 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.2, h * 0.08);
    ctx.lineJoin = 'round';
    ctx.stroke(b);
  } else {
    const s = seedPath(x, y, h);
    painted(ctx, s, '#c8f08a', '#3f8a2a', x - h * 0.4, y - h / 2, x + h * 0.4, y + h / 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.2, h * 0.08);
    ctx.stroke(s);
    ctx.strokeStyle = 'rgba(20,60,20,0.6)';
    ctx.lineWidth = Math.max(0.8, h * 0.05);
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.38);
    ctx.quadraticCurveTo(x + h * 0.1, y, x, y + h * 0.38);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(x - h * 0.15, y - h * 0.15, h * 0.08, h * 0.15, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A brass padlock centred at (cx, cy), scale s (1 = 26 px tall). */
export function padlock(ctx: Ctx, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, -4, 7, Math.PI, 0);
  ctx.lineTo(7, 0);
  ctx.moveTo(-7, -4);
  ctx.lineTo(-7, 0);
  ctx.stroke();
  ctx.strokeStyle = '#b8c0c6';
  ctx.lineWidth = 3;
  ctx.stroke();
  const body = new Path2D();
  body.roundRect(-10, -1, 20, 16, 2.5);
  painted(ctx, body, '#f0d080', '#8a6420', -10, -1, 6, 15);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke(body);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-1, 5, 2, 6);
  ctx.fillStyle = 'rgba(255,255,230,0.5)';
  ctx.fillRect(-8, 1, 2, 11);
  ctx.restore();
}

/** A bevelled cream key cap with a stamped legend; (cx, cy) is its centre. */
export function keyCap(ctx: Ctx, cx: number, cy: number, label: string, w = 28, h = 26): void {
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x - 1, y - 1, w + 2, h + 4, 4);
  ctx.fill();
  const base = new Path2D();
  base.roundRect(x, y, w, h + 2, 3.5);
  painted(ctx, base, '#cfc6ae', '#8a826e', x, y, x, y + h + 2);
  const top = new Path2D();
  top.roundRect(x + 3, y + 1.5, w - 6, h - 6, 2.5);
  painted(ctx, top, '#fbf6e6', '#ddd3b8', x, y, x + w * 0.4, y + h);
  if (label === '<' || label === '>' || label === '^' || label === 'v') {
    const a = { '<': Math.PI, '>': 0, '^': -Math.PI / 2, v: Math.PI / 2 }[label];
    ctx.save();
    ctx.translate(cx, cy - 2);
    ctx.rotate(a);
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-3.5, -5);
    ctx.lineTo(-3.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    stamp(ctx, label, cx, cy - 2, { size: label.length > 2 ? 9 : 12, align: 'center', color: '#2a2a2a', emboss: false, track: 0.5 });
  }
}
