/** Carved wood, brass and parchment: the game's own UI kit. */
import { INK, bolt, dabs, gradFill, mix, pathOf, rgba, rng, rough, speckle, woodTex, type Ctx, type Pt } from './paint';

export const SERIF = 'Georgia, "DejaVu Serif", "Times New Roman", serif';
export const PARCH = '#e8d5a8';
export const BRASS = '#c9a04a';
export const BRASS_D = '#8a6a2a';
export const WOOD = '#7a4e2a';
export const WOOD_L = '#a8703f';

// ---------------------------------------------------------------- carved capitals

/** Hand-built chunky serif capitals on a 100-unit cap height: [advance, path]. Counters use even-odd. */
const GLYPHS: Record<string, [number, string]> = {
  L: [72, 'M0 0 H40 V9 H31 V82 H60 L64 66 H72 V100 H0 V91 H9 V9 H0 Z'],
  A: [84, 'M0 100 V91 H7 L33 0 H53 L77 91 H84 V100 H50 V91 H57 L52 74 H30 L26 91 H33 V100 Z M33 61 H49 L41 30 Z'],
  N: [86, 'M0 0 H28 L60 62 V9 H52 V0 H86 V9 H78 V100 H62 L26 38 V91 H34 V100 H0 V91 H8 V9 H0 Z'],
  T: [76, 'M0 0 H76 V30 H68 L64 12 H49 V91 H57 V100 H19 V91 H27 V12 H12 L8 30 H0 Z'],
  E: [70, 'M0 0 H66 V28 H58 L54 12 H31 V44 H48 L50 36 H56 V62 H50 L48 55 H31 V88 H56 L60 70 H70 V100 H0 V91 H9 V9 H0 Z'],
  R: [80, 'M0 0 H48 Q74 0 74 26 Q74 48 53 54 L70 91 H80 V100 H54 L36 58 H31 V91 H38 V100 H0 V91 H9 V9 H0 Z M31 12 V46 H44 Q52 46 52 29 Q52 12 44 12 Z'],
  W: [110, 'M0 0 H38 V9 H30 L40 64 L52 20 H62 L74 64 L82 9 H74 V0 H110 V9 H102 L84 100 H68 L57 54 L44 100 H28 L8 9 H0 Z'],
  C: [76, 'M72 32 H64 Q60 12 44 12 Q24 12 24 50 Q24 88 46 88 Q62 88 66 70 H74 L72 94 Q60 102 42 102 Q0 102 0 50 Q0 -2 44 -2 Q60 -2 72 6 Z'],
  H: [88, 'M0 0 H37 V9 H31 V42 H57 V9 H51 V0 H88 V9 H80 V91 H88 V100 H51 V91 H57 V56 H31 V91 H37 V100 H0 V91 H8 V9 H0 Z'],
  D: [82, 'M0 0 H40 Q82 0 82 50 Q82 100 40 100 H0 V91 H8 V9 H0 Z M31 12 V88 H40 Q58 88 58 50 Q58 12 40 12 Z'],
  O: [84, 'M42 -2 Q84 -2 84 50 Q84 102 42 102 Q0 102 0 50 Q0 -2 42 -2 Z M42 12 Q24 12 24 50 Q24 88 42 88 Q60 88 60 50 Q60 12 42 12 Z'],
  P: [74, 'M0 0 H46 Q72 0 72 28 Q72 56 46 56 H31 V91 H40 V100 H0 V91 H9 V9 H0 Z M31 12 V44 H42 Q50 44 50 28 Q50 12 42 12 Z'],
  U: [86, 'M0 0 H38 V9 H31 V62 Q31 86 46 86 Q60 86 60 62 V9 H52 V0 H86 V9 H79 V64 Q79 102 45 102 Q9 102 9 64 V9 H0 Z'],
  S: [70, 'M64 30 H56 Q52 12 36 12 Q22 12 22 25 Q22 36 40 42 Q68 51 68 73 Q68 102 34 102 Q16 102 4 94 L2 66 H10 Q16 88 34 88 Q48 88 48 77 Q48 66 30 60 Q2 51 2 28 Q2 -2 36 -2 Q52 -2 64 6 Z'],
  '!': [30, 'M4 0 H26 L22 70 H8 Z M15 78 Q26 78 26 89 Q26 100 15 100 Q4 100 4 89 Q4 78 15 78 Z'],
};

export interface CarveOpts {
  seed?: number;
  /** Degrees of random per-letter tilt. */
  tilt?: number;
  track?: number;
  wood?: [string, string, string];
  rim?: boolean;
}

export function carvedWidth(text: string, size: number, track = 6): number {
  let w = 0;
  for (const ch of text) w += ((GLYPHS[ch]?.[0] ?? 40) + track) * (size / 100);
  return w - track * (size / 100);
}

/** Builds the glyph outlines of a word as one Path2D, with per-letter tilt and bob. */
function wordPath(text: string, x: number, y: number, size: number, o: CarveOpts): Path2D {
  const s = size / 100;
  const r = rng(o.seed ?? 7);
  const track = o.track ?? 6;
  const p = new Path2D();
  let cx = x;
  for (const ch of text) {
    const gl = GLYPHS[ch];
    if (!gl) {
      cx += (40 + track) * s;
      continue;
    }
    const [adv, d] = gl;
    const rot = ((r() - 0.5) * (o.tilt ?? 5) * Math.PI) / 180;
    const dy = (r() - 0.5) * size * 0.05;
    const m = new DOMMatrix().translate(cx + (adv * s) / 2, y + dy + size / 2).rotate((rot * 180) / Math.PI).scale(s, s).translate(-adv / 2, -50);
    p.addPath(new Path2D(d), m);
    cx += (adv + track) * s;
  }
  return p;
}

/** Carved-wood capitals with a brass rim, wood-grain fill and a Flash-style bevel (light top-left, dark bottom-right). */
export function carve(ctx: Ctx, text: string, x: number, y: number, size: number, o: CarveOpts = {}): void {
  const s = size / 100;
  const p = wordPath(text, x, y, size, o);
  const [w1, w2, w3] = o.wood ?? ['#b07840', '#6a3e1e', '#3a2010'];
  ctx.save();
  ctx.lineJoin = 'round';
  // cast shadow
  ctx.save();
  ctx.translate(4 * s * 1.4, 7 * s * 1.4);
  ctx.filter = 'blur(' + Math.max(1, 3 * s) + 'px)';
  ctx.fillStyle = 'rgba(10,6,16,0.55)';
  ctx.fill(p, 'evenodd');
  ctx.lineWidth = 12 * s;
  ctx.strokeStyle = 'rgba(10,6,16,0.55)';
  ctx.stroke(p);
  ctx.restore();
  if (o.rim !== false) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 15 * s;
    ctx.stroke(p);
    const bg = ctx.createLinearGradient(0, y - 4 * s, 0, y + size);
    bg.addColorStop(0, '#fff0b0');
    bg.addColorStop(0.3, BRASS);
    bg.addColorStop(0.65, BRASS_D);
    bg.addColorStop(1, '#5a4018');
    ctx.strokeStyle = bg;
    ctx.lineWidth = 9 * s;
    ctx.stroke(p);
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6 * s;
    ctx.stroke(p);
  }
  // wood fill
  ctx.save();
  ctx.clip(p, 'evenodd');
  const grain = woodTex(w1, w3, mix(w1, '#ffffff', 0.3), (o.seed ?? 7) + 1);
  ctx.fillStyle = ctx.createPattern(grain, 'repeat')!;
  ctx.fillRect(x - 10, y - 10, carvedWidth(text, size, o.track) + 30, size + 30);
  const sh = ctx.createLinearGradient(0, y, 0, y + size);
  sh.addColorStop(0, 'rgba(255,220,160,0.25)');
  sh.addColorStop(0.55, 'rgba(0,0,0,0)');
  sh.addColorStop(1, rgba(w2, 0.6));
  ctx.fillStyle = sh;
  ctx.fillRect(x - 10, y - 10, carvedWidth(text, size, o.track) + 30, size + 30);
  // carved chamfer: a dark band inside every edge
  ctx.strokeStyle = 'rgba(40,18,6,0.5)';
  ctx.lineWidth = 9 * s;
  ctx.stroke(p);
  // bevel light (top-left) and dark (bottom-right)
  ctx.save();
  ctx.translate(2.2 * s * 1.6, 2.2 * s * 1.6);
  ctx.strokeStyle = 'rgba(255,236,190,0.75)';
  ctx.lineWidth = 3.4 * s * 1.4;
  ctx.stroke(p);
  ctx.restore();
  ctx.save();
  ctx.translate(-2.2 * s * 1.6, -2.2 * s * 1.6);
  ctx.strokeStyle = 'rgba(30,12,4,0.8)';
  ctx.lineWidth = 3.4 * s * 1.4;
  ctx.stroke(p);
  ctx.restore();
  // knife nicks
  dabs(ctx, null, [x, y, x + carvedWidth(text, size, o.track), y + size], '#2a1408', Math.floor(text.length * 5), (o.seed ?? 7) + 3, 5 * s * 1.6, 1.2, 0.5, 0.9);
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- lettering

/** Brass-stamped serif numbers and labels: parchment colour with a 1 px dark inner shadow. */
export function stamp(ctx: Ctx, text: string, x: number, y: number, size: number, color = PARCH, align: CanvasTextAlign = 'left', weight = 'bold', italic = false): void {
  ctx.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + SERIF;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(15,8,4,0.85)';
  ctx.fillText(text, x + 1, y + 1.5);
  ctx.fillStyle = 'rgba(20,10,4,0.9)';
  ctx.fillText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
}

/** Ink handwriting-ish serif on parchment. */
export function inkText(ctx: Ctx, text: string, x: number, y: number, size: number, color = '#3a2414', align: CanvasTextAlign = 'left', weight = 'normal', italic = false): void {
  ctx.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + SERIF;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function wrapLines(ctx: Ctx, s: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      out.push(line);
      line = word;
    } else line = test;
  }
  if (line) out.push(line);
  return out;
}

// ---------------------------------------------------------------- wood, brass, parchment

export function woodPattern(ctx: Ctx, dark = false, seed = 3): CanvasPattern {
  const t = dark ? woodTex('#4a2c16', '#1e1008', '#7a5030', seed) : woodTex('#8a5a30', '#3a2010', '#c89060', seed);
  return ctx.createPattern(t, 'repeat')!;
}

/** Planked wood board with bevelled edges. vertical = planks run top to bottom. */
export function woodBoard(ctx: Ctx, x: number, y: number, w: number, h: number, o: { dark?: boolean; seed?: number; planks?: number; vertical?: boolean; ruff?: number; line?: number } = {}): Path2D {
  const seed = o.seed ?? 5;
  const pts = rough([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o.ruff ?? 1.4, seed, 9);
  const p = pathOf(pts);
  ctx.save();
  const pat = woodPattern(ctx, o.dark, seed);
  if (o.vertical) pat.setTransform(new DOMMatrix().translate(x, y).rotate(90));
  else pat.setTransform(new DOMMatrix().translate(x, y));
  ctx.fillStyle = pat;
  ctx.fill(p);
  const sh = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
  sh.addColorStop(0, 'rgba(255,220,170,0.16)');
  sh.addColorStop(1, 'rgba(10,4,0,0.3)');
  ctx.fillStyle = sh;
  ctx.fill(p);
  ctx.clip(p);
  const n = o.planks ?? 0;
  const r = rng(seed);
  ctx.strokeStyle = 'rgba(15,6,2,0.7)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i < n; i++) {
    ctx.beginPath();
    if (o.vertical) {
      const px = x + (w * i) / n + (r() - 0.5) * 2;
      ctx.moveTo(px, y);
      ctx.lineTo(px + (r() - 0.5) * 2, y + h);
    } else {
      const py = y + (h * i) / n + (r() - 0.5) * 2;
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py + (r() - 0.5) * 2);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,220,170,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + h);
  ctx.lineTo(x + 1, y + 1.5);
  ctx.lineTo(x + w, y + 1.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.moveTo(x + w - 1, y);
  ctx.lineTo(x + w - 1, y + h - 1);
  ctx.lineTo(x, y + h - 1);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = o.line ?? 2.4;
  ctx.stroke(p);
  return p;
}

/** An L-shaped brass corner bracket with two bolts. sx/sy = which way the arms point. */
export function brassCorner(ctx: Ctx, x: number, y: number, sx: number, sy: number, len = 22): void {
  const t = 6;
  const pts: Pt[] = [[x, y], [x + sx * len, y], [x + sx * (len - 4), y + sy * t], [x + sx * t, y + sy * t], [x + sx * t, y + sy * (len - 4)], [x, y + sy * len]];
  const p = pathOf(pts);
  gradFill(ctx, p, '#f0d890', BRASS_D, x, y, x + sx * len, y + sy * len);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
  bolt(ctx, x + sx * (len - 7), y + sy * 3, 1.8, x + 1);
  bolt(ctx, x + sx * 3, y + sy * (len - 7), 1.8, y + 2);
}

export function brassFrame(ctx: Ctx, x: number, y: number, w: number, h: number, inset = 4): void {
  const outer = new Path2D();
  outer.rect(x, y, w, h);
  outer.rect(x + inset, y + inset, w - inset * 2, h - inset * 2);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#f6e0a0');
  g.addColorStop(0.4, BRASS);
  g.addColorStop(1, '#5a4018');
  ctx.fillStyle = g;
  ctx.fill(outer, 'evenodd');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
}

/** Torn parchment with burnt, uneven edges. */
export function parchment(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 9, o: { ruff?: number; edge?: boolean } = {}): Path2D {
  const pts = rough([[x, y], [x + w, y + 1], [x + w - 1, y + h], [x + 1, y + h - 1]], o.ruff ?? 3, seed, 6);
  const p = pathOf(pts);
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,4,0.4)';
  ctx.translate(3, 4);
  ctx.fill(p);
  ctx.restore();
  const g = ctx.createRadialGradient(x + w * 0.45, y + h * 0.4, Math.min(w, h) * 0.1, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, '#f2e2ba');
  g.addColorStop(0.7, PARCH);
  g.addColorStop(1, '#b89a68');
  ctx.fillStyle = g;
  ctx.fill(p);
  speckle(ctx, p, [x, y, x + w, y + h], '#7a5a30', Math.floor((w * h) / 90), seed + 1, 1.3, 0.3);
  ctx.save();
  ctx.clip(p);
  const r = rng(seed + 2);
  for (let i = 0; i < 3; i++) {
    const sx = x + r() * w;
    const sy = y + r() * h;
    const sr = 6 + r() * Math.min(60, Math.min(w, h) * 0.18);
    const sg = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr);
    sg.addColorStop(0, 'rgba(160,120,60,0.03)');
    sg.addColorStop(0.85, 'rgba(140,100,50,0.1)');
    sg.addColorStop(1, 'rgba(140,100,50,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  if (o.edge !== false) {
    ctx.strokeStyle = 'rgba(110,70,30,0.45)';
    ctx.lineWidth = 6;
    ctx.stroke(p);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,36,16,0.9)';
  ctx.lineWidth = 1.2;
  ctx.stroke(p);
  return p;
}

/** A rolled scroll: parchment band with a roll at each end. */
export function scroll(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 4): void {
  parchment(ctx, x + 8, y + 2, w - 16, h - 4, seed, { ruff: 1.5 });
  for (const rx of [x, x + w - 12]) {
    const p = new Path2D();
    p.roundRect(rx, y - 2, 12, h + 4, 5);
    gradFill(ctx, p, '#f0dcb0', '#9a7a48', rx, 0, rx + 12, 0);
    ctx.strokeStyle = 'rgba(60,36,16,0.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke(p);
    ctx.strokeStyle = 'rgba(90,60,30,0.6)';
    ctx.beginPath();
    ctx.moveTo(rx + 6, y);
    ctx.lineTo(rx + 6, y + h);
    ctx.stroke();
  }
}

export interface PlaqueOpts {
  size?: number;
  seed?: number;
  hot?: boolean;
  disabled?: boolean;
  color?: string;
  dark?: boolean;
  italic?: boolean;
}

/** A wooden plaque button: carved label, brass bolts down the right. */
export function plaque(ctx: Ctx, x: number, y: number, w: number, h: number, label: string, o: PlaqueOpts = {}): void {
  const seed = o.seed ?? label.length * 13;
  const p = woodBoard(ctx, x, y, w, h, { dark: o.dark, seed, ruff: 1.2, line: 2.4 });
  if (o.hot) {
    ctx.save();
    ctx.clip(p);
    ctx.fillStyle = 'rgba(255,207,90,0.22)';
    ctx.fill(p);
    ctx.restore();
    ctx.strokeStyle = '#ffcf5a';
    ctx.lineWidth = 1.6;
    ctx.stroke(p);
  }
  const bx = x + w - 9;
  if (h >= 30) {
    bolt(ctx, bx, y + 8, 2.8, seed);
    bolt(ctx, bx + 0.5, y + h - 8, 2.8, seed + 1);
  } else bolt(ctx, bx, y + h / 2, 2.4, seed);
  bolt(ctx, x + 7, y + h / 2 + 1, 2, seed + 2);
  const size = o.size ?? Math.min(20, h * 0.5);
  ctx.save();
  if (o.disabled) ctx.globalAlpha = 0.45;
  stamp(ctx, label, x + (w - 10) / 2 + 2, y + h / 2 + size * 0.34, size, o.color ?? PARCH, 'center', 'bold', o.italic);
  ctx.restore();
}

/** A round brass button with an engraved icon drawn by the caller. */
export function brassDisc(ctx: Ctx, x: number, y: number, r: number, hot = false, disabled = false): void {
  ctx.fillStyle = 'rgba(10,6,4,0.45)';
  ctx.beginPath();
  ctx.arc(x + 2, y + 3, r, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r);
  g.addColorStop(0, disabled ? '#a09888' : hot ? '#fff4c8' : '#f6e0a0');
  g.addColorStop(0.5, disabled ? '#7a7060' : BRASS);
  g.addColorStop(1, disabled ? '#3a342a' : '#5a4018');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,10,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r - 3.5, 0, Math.PI * 2);
  ctx.stroke();
}

export function star(ctx: Ctx, x: number, y: number, r: number, filled: boolean, rot = 0): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  const p = pathOf(pts);
  if (filled) {
    gradFill(ctx, p, '#fff0b0', '#8a6a2a', x - r, y - r, x + r * 0.6, y + r);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.2, r * 0.12);
    ctx.stroke(p);
    ctx.strokeStyle = 'rgba(255,250,220,0.7)';
    ctx.lineWidth = Math.max(0.8, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(pts[9][0], pts[9][1]);
    ctx.lineTo(pts[0][0], pts[0][1]);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(20,10,4,0.45)';
    ctx.fill(p);
    ctx.strokeStyle = 'rgba(20,10,4,0.7)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.stroke(p);
  }
}

export function coinPile(ctx: Ctx, x: number, y: number, s = 1): void {
  const coins: [number, number][] = [[-7, 4], [6, 5], [-1, 6], [-4, 0], [4, 0], [0, -4], [-2, -8]];
  for (const [cx, cy] of coins) {
    const px = x + cx * s;
    const py = y + cy * s;
    ctx.fillStyle = '#5a4018';
    ctx.beginPath();
    ctx.ellipse(px, py + 1.4 * s, 6 * s, 2.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(px - 6 * s, py, px + 6 * s, py);
    g.addColorStop(0, '#fff0b0');
    g.addColorStop(1, BRASS_D);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, 6 * s, 2.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
}

export function hourglass(ctx: Ctx, x: number, y: number, s: number, lit: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = lit ? '#5a3418' : '#3a2412';
  ctx.fillRect(-6, -9, 12, 2.4);
  ctx.fillRect(-6, 6.6, 12, 2.4);
  const glass = pathOf([[-4.5, -6.6], [4.5, -6.6], [0.8, 0], [4.5, 6.6], [-4.5, 6.6], [-0.8, 0]]);
  ctx.fillStyle = lit ? 'rgba(240,230,200,0.75)' : 'rgba(160,150,130,0.4)';
  ctx.fill(glass);
  ctx.fillStyle = lit ? '#e8b860' : '#7a6a50';
  ctx.fill(pathOf([[-2.6, 6.6], [2.6, 6.6], [0, 2.4]]));
  ctx.fill(pathOf([[-2.4, -3.6], [2.4, -3.6], [0, -0.6]]));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke(glass);
  ctx.restore();
}

export function hornIcon(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const p = new Path2D();
  p.moveTo(-16, 3);
  p.quadraticCurveTo(-4, 6, 8, -6);
  p.lineTo(14, -13);
  p.quadraticCurveTo(19, -6, 13, 2);
  p.quadraticCurveTo(0, 12, -16, 7);
  p.closePath();
  gradFill(ctx, p, '#f0e0c0', '#8a6a40', -16, -12, 16, 10);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke(p);
  for (const t of [-6, 2]) {
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(t, 6 - (t + 6) * 0.5);
    ctx.lineTo(t + 3, -1 - (t + 6) * 0.6);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2412';
  ctx.beginPath();
  ctx.ellipse(15, -5, 3, 7.5, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function bellIcon(ctx: Ctx, x: number, y: number, s: number, muted: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const p = new Path2D();
  p.moveTo(-2, -8);
  p.quadraticCurveTo(-6, -7, -6, 0);
  p.quadraticCurveTo(-6, 4, -9, 6);
  p.lineTo(9, 6);
  p.quadraticCurveTo(6, 4, 6, 0);
  p.quadraticCurveTo(6, -7, 2, -8);
  p.closePath();
  gradFill(ctx, p, '#fff0b0', '#6a4418', -6, -8, 8, 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 8, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-1.5, -11, 3, 3);
  if (muted) {
    ctx.strokeStyle = '#8a1a10';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(10, 10);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(40,20,8,0.8)';
    ctx.lineWidth = 1.2;
    for (const k of [1, 2]) {
      ctx.beginPath();
      ctx.arc(0, 0, 8 + k * 3.5, -0.5, 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 8 + k * 3.5, Math.PI - 0.5, Math.PI + 0.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function padlock(ctx: Ctx, x: number, y: number, s = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -6, 6.5, Math.PI, 0);
  ctx.lineTo(6.5, -2);
  ctx.moveTo(-6.5, -2);
  ctx.lineTo(-6.5, -6);
  ctx.stroke();
  ctx.strokeStyle = '#8a8478';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const body = pathOf([[-10, -3], [10, -4], [11, 11], [-10, 12]]);
  gradFill(ctx, body, '#7a7068', '#2a2420', -10, -4, 10, 12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke(body);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 3, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-1, 3, 2, 5);
  bolt(ctx, -7, 0, 1.3, 3);
  bolt(ctx, 7.5, 8.5, 1.3, 4);
  ctx.restore();
}

/** A wax seal: red when the place is open, dull grey and padlocked when not. */
export function waxSeal(ctx: Ctx, x: number, y: number, r: number, open: boolean, seed: number, mark: (g: Ctx) => void): void {
  const R = rng(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const k = 1 + (R() - 0.3) * 0.18 + (i % 5 === 0 ? 0.15 : 0);
    pts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]);
  }
  const p = pathOf(pts);
  ctx.fillStyle = 'rgba(10,4,2,0.4)';
  ctx.save();
  ctx.translate(2, 3);
  ctx.fill(p);
  ctx.restore();
  const base = open ? '#a82a22' : '#6a6460';
  gradFill(ctx, p, mix(base, '#ffffff', 0.25), mix(base, '#000000', 0.5), x - r, y - r, x + r, y + r);
  ctx.strokeStyle = mix(base, '#000000', 0.6);
  ctx.lineWidth = 1.2;
  ctx.stroke(p);
  ctx.strokeStyle = rgba(mix(base, '#000000', 0.55), 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,200,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  mark(ctx);
  ctx.restore();
}

/** A stone slab with chipped edges, cracks and moss. */
export function stoneSlab(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 31): Path2D {
  const R = rng(seed);
  const pts = rough([[x, y + 8], [x + 14, y], [x + w - 10, y + 2], [x + w, y + 14], [x + w - 3, y + h - 6], [x + w - 18, y + h], [x + 8, y + h - 2], [x - 2, y + h - 16]], 3, seed, 10);
  const p = pathOf(pts);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.translate(5, 7);
  ctx.fill(p);
  ctx.restore();
  gradFill(ctx, p, '#b4b4b8', '#5e5e66', x, y, x + w * 0.4, y + h);
  speckle(ctx, p, [x, y, x + w, y + h], '#1e1e24', Math.floor((w * h) / 30), seed + 1, 1.6, 0.4);
  speckle(ctx, p, [x, y, x + w, y + h], '#c8c8cc', Math.floor((w * h) / 80), seed + 2, 1.2, 0.3);
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = 'rgba(15,15,20,0.7)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    let cx = x + R() * w;
    let cy = R() < 0.5 ? y : y + h;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let k = 0; k < 5; k++) {
      cx += (R() - 0.5) * 30;
      cy += (cy < y + h / 2 ? 1 : -1) * (8 + R() * 14);
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,220,230,0.25)';
  ctx.lineWidth = 3;
  ctx.stroke(p);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = R() < 0.5 ? 'rgba(80,110,60,0.8)' : 'rgba(50,80,40,0.8)';
    const mx = R() < 0.5 ? x + R() * w * 0.25 : x + w - R() * w * 0.2;
    ctx.beginPath();
    ctx.ellipse(mx, y + h - R() * h * 0.3, 2 + R() * 4, 1.5 + R() * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 2.6;
  ctx.stroke(p);
  return p;
}

/** Chiselled letters: dark cut with a light lower lip. */
export function chisel(ctx: Ctx, text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'center', italic = false): void {
  ctx.font = (italic ? 'italic ' : '') + 'bold ' + size + 'px ' + SERIF;
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(236,236,240,0.6)';
  ctx.fillText(text, x + 1, y + 1.5);
  ctx.fillStyle = '#16161c';
  ctx.fillText(text, x, y);
  ctx.fillStyle = 'rgba(52,52,62,0.95)';
  ctx.fillText(text, x + 0.7, y + 1);
}

/** Heater-shaped wooden shield with a brass rim and nails. */
export function shield(ctx: Ctx, cx: number, top: number, w: number, h: number, seed = 51): Path2D {
  const p = new Path2D();
  p.moveTo(cx - w / 2, top + 6);
  p.quadraticCurveTo(cx - w * 0.1, top - 6, cx + w * 0.02, top + 4);
  p.quadraticCurveTo(cx + w * 0.2, top - 8, cx + w / 2 + 2, top + 4);
  p.lineTo(cx + w / 2 - 2, top + h * 0.45);
  p.quadraticCurveTo(cx + w * 0.42, top + h * 0.85, cx + 4, top + h);
  p.quadraticCurveTo(cx - w * 0.44, top + h * 0.82, cx - w / 2, top + h * 0.42);
  p.closePath();
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.translate(6, 9);
  ctx.fill(p);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = woodPattern(ctx, false, seed);
  ctx.fill(p);
  ctx.clip(p);
  const sh = ctx.createLinearGradient(cx - w / 2, top, cx + w / 2, top + h);
  sh.addColorStop(0, 'rgba(255,220,160,0.2)');
  sh.addColorStop(1, 'rgba(20,8,0,0.45)');
  ctx.fillStyle = sh;
  ctx.fill(p);
  ctx.strokeStyle = 'rgba(20,8,2,0.75)';
  ctx.lineWidth = 2;
  const R = rng(seed);
  for (let i = 1; i < 5; i++) {
    const px = cx - w / 2 + (w * i) / 5 + (R() - 0.5) * 3;
    ctx.beginPath();
    ctx.moveTo(px, top - 10);
    ctx.lineTo(px + (R() - 0.5) * 3, top + h);
    ctx.stroke();
  }
  ctx.strokeStyle = BRASS_D;
  ctx.lineWidth = 16;
  ctx.stroke(p);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 10;
  ctx.stroke(p);
  ctx.strokeStyle = 'rgba(255,240,190,0.5)';
  ctx.lineWidth = 2;
  ctx.save();
  ctx.translate(-1.5, -1.5);
  ctx.stroke(p);
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke(p);
  return p;
}

export { bolt, INK };
