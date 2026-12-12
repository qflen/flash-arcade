/**
 * flash-art.ts: Flash-era cartoon drawing kit for Canvas 2D.
 * Copy this file into games/<slug>/ and import from './flash-art'. It has no imports and no assets.
 * Spec: drive://captain-capyamb/specs/flash-era-art-guide.md
 */

type Ctx = CanvasRenderingContext2D;
export interface Box { x: number; y: number; w: number; h: number }

/* ------------------------------------------------------------------ colour */

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Linear RGB mix of two hex colours, t = 0..1. */
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return '#' + c(r1, r2) + c(g1, g2) + c(b1, b2);
}

/** Cel-shadow tone: darker and pushed toward a cool purple, never toward grey. */
export const shadowOf = (base: string, t = 0.32) => mix(base, '#2a1660', t);
/** Lit tone: lighter and pushed toward warm cream. */
export const lightOf = (base: string, t = 0.45) => mix(base, '#fffbe6', t);
/** Ink: the outline colour derived from a fill (very dark, same hue family). */
export const inkOf = (base: string) => mix(base, '#140a1e', 0.82);

/* ------------------------------------------------------------------ sizes */

/** Outline width for a sprite whose largest dimension is size px: about 6%, never under 2px. */
export const lineFor = (size: number) => Math.max(2, Math.round(size * 0.06));

/* ------------------------------------------------------------------ random */

/** Deterministic PRNG so wobble and decoration never shimmer between frames. */
export function rng(seed: number): () => number {
  let a = seed | 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ easing */

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const easeOutBack = (t: number, s = 1.70158) => { t = clamp01(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export const easeOutElastic = (t: number) => {
  t = clamp01(t);
  return t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
};
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;

/** Critically-damped-ish spring for hover scales etc.: call every frame. */
export function spring(s: { v: number; x: number }, target: number, dt: number, k = 380, damp = 18): number {
  s.v += (target - s.x) * k * dt;
  s.v *= Math.exp(-damp * dt);
  s.x += s.v * dt;
  return s.x;
}

/** Squash and stretch that keeps area: amount > 0 stretches tall, < 0 squashes flat. Scale about the feet. */
export function squash(ctx: Ctx, footX: number, footY: number, amount: number): void {
  const sy = 1 + amount;
  const sx = 1 / sy;
  ctx.translate(footX, footY);
  ctx.scale(sx, sy);
  ctx.translate(-footX, -footY);
}

/* ------------------------------------------------------------------ inked shapes */

export interface InkOpts {
  ink?: string;
  /** Outline width in px. Default lineFor(max(b.w, b.h)). */
  line?: number;
  /** Bounding box of the shape: used to size the shadow offset and the gloss spot. */
  b: Box;
  /** Shadow crescent depth as a fraction of the box (0 = none). Default 0.14. */
  shade?: number;
  /** Glossy highlight spot (top-left). Default true. */
  gloss?: boolean;
  shadow?: string;
}

/**
 * The core Flash cel recipe: flat fill, one shadow crescent on the bottom-right,
 * a soft-edged-free gloss spot on the top-left, then an even dark outline.
 */
export function inked(ctx: Ctx, path: Path2D, fill: string, o: InkOpts): void {
  const { b } = o;
  const shade = o.shade ?? 0.14;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.clip(path);
  if (shade > 0) {
    ctx.fillStyle = o.shadow ?? shadowOf(fill);
    ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
    ctx.save();
    ctx.translate(-b.w * shade * 0.55, -b.h * shade);
    ctx.fillStyle = fill;
    ctx.fill(path);
    ctx.restore();
  }
  if (o.gloss !== false) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(b.x + b.w * 0.3, b.y + b.h * 0.24, b.w * 0.16, b.h * 0.09, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.16, Math.max(1.5, Math.min(b.w, b.h) * 0.035), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = o.line ?? lineFor(Math.max(b.w, b.h));
  ctx.strokeStyle = o.ink ?? inkOf(fill);
  ctx.stroke(path);
}

/** Thick outer contour behind a multi-part sprite: call first with every part path. */
export function silhouette(ctx: Ctx, parts: Path2D[], ink: string, line: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = line * 2.2;
  for (const p of parts) { ctx.stroke(p); ctx.fill(p); }
  ctx.restore();
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  return p;
}

/** A bean/blob body: a superellipse-ish rounded shape, wider at the bottom. */
export function blobPath(cx: number, cy: number, w: number, h: number, bottomBulge = 0.12): Path2D {
  const p = new Path2D();
  const l = cx - w / 2, r = cx + w / 2, t = cy - h / 2, btm = cy + h / 2;
  const bb = w * bottomBulge;
  p.moveTo(cx, t);
  p.bezierCurveTo(r - w * 0.05, t, r + bb * 0.3, cy - h * 0.1, r + bb * 0.2, cy + h * 0.2);
  p.bezierCurveTo(r + bb * 0.1, btm, cx + w * 0.3, btm, cx, btm);
  p.bezierCurveTo(cx - w * 0.3, btm, l - bb * 0.1, btm, l - bb * 0.2, cy + h * 0.2);
  p.bezierCurveTo(l - bb * 0.3, cy - h * 0.1, l + w * 0.05, t, cx, t);
  p.closePath();
  return p;
}

/** Rounded rect path with optional hand-drawn wobble on each corner (seeded). */
export function wobblyRect(x: number, y: number, w: number, h: number, r: number, wobble = 0, seed = 1): Path2D {
  const rnd = rng(seed);
  const j = () => (rnd() - 0.5) * 2 * wobble;
  const p = new Path2D();
  const pts = [
    [x + j(), y + j()], [x + w + j(), y + j()], [x + w + j(), y + h + j()], [x + j(), y + h + j()],
  ];
  p.moveTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
  for (let i = 1; i <= 4; i++) {
    const c = pts[i % 4], n = pts[(i + 1) % 4];
    p.arcTo(c[0], c[1], (c[0] + n[0]) / 2, (c[1] + n[1]) / 2, r);
  }
  p.closePath();
  return p;
}

/* ------------------------------------------------------------------ faces */

export interface EyeOpts {
  /** -1..1 gaze direction. */
  lookX?: number;
  lookY?: number;
  /** 0 = open, 1 = shut. */
  blink?: number;
  ink?: string;
  line?: number;
  /** Pupil size as a fraction of the eye width (0.5..0.75 reads as cute). */
  pupil?: number;
}

/**
 * Two big touching eye-whites (tall ovals), big pupils, two specular dots.
 * cx/cy is the midpoint between the eyes; r is one eye's half-width.
 */
export function eyes(ctx: Ctx, cx: number, cy: number, r: number, o: EyeOpts = {}): void {
  const ink = o.ink ?? '#1b0f24';
  const line = o.line ?? Math.max(1.5, r * 0.18);
  const lx = (o.lookX ?? 0) * r * 0.3;
  const ly = (o.lookY ?? 0) * r * 0.35;
  const blink = clamp01(o.blink ?? 0);
  for (const side of [-1, 1]) {
    const ex = cx + side * r * 0.92;
    const ry = r * 1.3 * (1 - blink * 0.92);
    ctx.save();
    const white = ellipsePath(ex, cy, r, ry);
    ctx.fillStyle = '#ffffff';
    ctx.fill(white);
    if (blink < 0.7) {
      ctx.clip(white);
      const pr = r * (o.pupil ?? 0.62);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(ex + lx, cy + ly + r * 0.12, pr, pr * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lx - pr * 0.35, cy + ly - pr * 0.3, pr * 0.34, 0, Math.PI * 2);
      ctx.arc(ex + lx + pr * 0.35, cy + ly + pr * 0.45, pr * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = line;
    ctx.strokeStyle = ink;
    ctx.stroke(white);
  }
}

/** A simple open mouth: dark D-shape with a pink tongue. open 0..1. */
export function mouth(ctx: Ctx, cx: number, cy: number, w: number, open: number, ink = '#1b0f24', line = 2): void {
  const h = Math.max(w * 0.12, w * 0.55 * open);
  const p = new Path2D();
  p.moveTo(cx - w / 2, cy);
  p.quadraticCurveTo(cx, cy + w * 0.12, cx + w / 2, cy);
  p.quadraticCurveTo(cx + w * 0.45, cy + h, cx, cy + h);
  p.quadraticCurveTo(cx - w * 0.45, cy + h, cx - w / 2, cy);
  p.closePath();
  ctx.save();
  ctx.fillStyle = '#5a1430';
  ctx.fill(p);
  ctx.clip(p);
  ctx.fillStyle = '#ff6f8e';
  ctx.beginPath();
  ctx.ellipse(cx, cy + h, w * 0.28, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = line;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.stroke(p);
}

/* ------------------------------------------------------------------ lettering */

/**
 * Hand-built bubble letterforms: centre-line strokes in a box 100 units tall (y down, baseline 100).
 * Stroked fat with round caps they read as chunky marker lettering on every OS, no font needed.
 * [advance width, SVG path]
 */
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
  J: [50, 'M42 0 L42 68 Q42 100 22 100 Q6 100 3 82'],
  K: [58, 'M8 0 L8 100 M52 0 L10 60 M26 42 L54 100'],
  L: [50, 'M8 0 L8 100 L48 100'],
  M: [70, 'M6 100 L10 0 L35 62 L60 0 L64 100'],
  N: [60, 'M8 100 L8 0 L52 100 L52 0'],
  O: [60, 'M30 0 Q4 0 4 50 Q4 100 30 100 Q56 100 56 50 Q56 0 30 0 Z'],
  P: [56, 'M8 100 L8 0 L28 0 Q54 0 54 27 Q54 54 28 54 L8 54'],
  Q: [62, 'M30 0 Q4 0 4 50 Q4 100 30 100 Q56 100 56 50 Q56 0 30 0 Z M36 72 L60 104'],
  R: [58, 'M8 100 L8 0 L28 0 Q54 0 54 27 Q54 54 28 54 L8 54 M28 54 L54 100'],
  S: [56, 'M50 14 Q42 0 28 0 Q6 0 6 24 Q6 44 28 50 Q52 56 52 76 Q52 100 28 100 Q10 100 3 84'],
  T: [58, 'M2 0 L56 0 M29 0 L29 100'],
  U: [60, 'M8 0 L8 66 Q8 100 30 100 Q52 100 52 66 L52 0'],
  V: [60, 'M4 0 L30 100 L56 0'],
  W: [72, 'M2 0 L17 100 L36 38 L55 100 L70 0'],
  X: [58, 'M6 0 L52 100 M52 0 L6 100'],
  Y: [58, 'M4 0 L29 48 L54 0 M29 48 L29 100'],
  Z: [56, 'M6 0 L50 0 L6 100 L50 100'],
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
  '&': [60, 'M56 100 L16 36 Q8 22 14 10 Q20 0 30 0 Q42 0 44 12 Q46 28 22 50 Q2 66 6 84 Q10 100 28 100 Q44 100 56 70'],
  "'": [16, 'M8 0 L6 24'],
  '!': [18, 'M9 0 L9 62 M9 99 L9 100'],
  '?': [52, 'M6 18 Q10 0 26 0 Q48 0 48 24 Q48 42 26 52 L26 66 M26 99 L26 100'],
  '-': [44, 'M6 54 L38 54'],
  '+': [52, 'M26 26 L26 78 M4 52 L48 52'],
  '.': [18, 'M9 99 L9 100'],
  ',': [18, 'M11 92 L5 112'],
  ':': [18, 'M9 40 L9 41 M9 99 L9 100'],
  '/': [44, 'M40 0 L4 100'],
  ' ': [26, ''],
};
const glyphCache = new Map<string, Path2D>();
function glyph(ch: string): [number, Path2D | null] {
  const g = GLYPHS[ch.toUpperCase()] ?? GLYPHS['?'];
  if (!g[1]) return [g[0], null];
  let p = glyphCache.get(ch.toUpperCase());
  if (!p) { p = new Path2D(g[1]); glyphCache.set(ch.toUpperCase(), p); }
  return [g[0], p];
}

export interface LetterOpts {
  /** Cap height in px. */
  size: number;
  /** One fill for all letters, or a list cycled per letter (multicolour logo). */
  fill: string | string[];
  ink?: string;
  /** Stroke weight of the letter body in glyph units (100 = cap height). 22..30 reads as bubble. */
  weight?: number;
  /** Outline thickness in glyph units on each side. */
  outline?: number;
  /** Solid extrusion depth in glyph units (the drop shadow under the letters). */
  depth?: number;
  /** Per-letter wobble: max rotation in radians. Default 0.09. */
  wobble?: number;
  /** Seed for the wobble: keep it fixed per title so letters never jitter. */
  seed?: number;
  /** Extra spacing in glyph units (negative = letters overlap and fuse, logo-style). */
  tracking?: number;
  align?: 'left' | 'center' | 'right';
  /** Animation: 0..1 per-letter bounce-in progress, or omit for static. */
  appear?: number;
  /** Time in seconds for an idle per-letter bob (0 = still). */
  time?: number;
}

interface Placed { p: Path2D | null; x: number; dy: number; rot: number; sc: number; fill: string; w: number }

function layoutLetters(text: string, o: LetterOpts): { placed: Placed[]; width: number } {
  const rnd = rng(o.seed ?? 7);
  const weight = o.weight ?? 26;
  const fills = Array.isArray(o.fill) ? o.fill : [o.fill];
  const placed: Placed[] = [];
  let x = 0;
  let k = 0;
  for (const ch of text) {
    const [w, p] = glyph(ch);
    const wob = o.wobble ?? 0.09;
    placed.push({ p, x: x + weight / 2, dy: (rnd() - 0.5) * 10, rot: (rnd() - 0.5) * 2 * wob, sc: 0.94 + rnd() * 0.12, fill: fills[k % fills.length], w });
    if (p) k++;
    x += w + weight + (o.tracking ?? 2);
  }
  return { placed, width: x - (o.tracking ?? 2) };
}

/** Width in px a title would take (for centring buttons under it, etc.). */
export function lettersWidth(text: string, o: LetterOpts): number {
  return (layoutLetters(text, o).width * o.size) / 100;
}

/**
 * Fat hand-lettered title: extrusion, thick ink outline, two-tone face, shine streak,
 * per-letter wobble. Every layer is drawn for all letters before the next, so neighbouring
 * letters fuse into one sticker-like silhouette.
 */
export function letters(ctx: Ctx, text: string, x: number, y: number, o: LetterOpts): void {
  const s = o.size / 100;
  const weight = o.weight ?? 26;
  const outline = o.outline ?? 9;
  const depth = o.depth ?? 12;
  const { placed, width } = layoutLetters(text, o);
  const align = o.align ?? 'center';
  const x0 = align === 'center' ? x - (width * s) / 2 : align === 'right' ? x - width * s : x;
  const ink = o.ink ?? '#1e1030';
  const each = (fn: (l: Placed, i: number) => void) => {
    placed.forEach((l, i) => {
      if (!l.p) return;
      let dy = l.dy;
      let sc = l.sc;
      let rot = l.rot;
      if (o.appear !== undefined) {
        const t = clamp01(o.appear * (placed.length + 4) / 5 - i * 0.2);
        sc *= easeOutBack(t, 2.6);
        dy -= (1 - easeOutBack(t)) * 60;
        if (t <= 0) return;
      }
      if (o.time) {
        dy += Math.sin(o.time * 3 + i * 0.7) * 3;
        rot += Math.sin(o.time * 2 + i) * 0.015;
      }
      ctx.save();
      ctx.translate(x0 + l.x * s + (l.w * s) / 2, y + dy * s);
      ctx.rotate(rot);
      ctx.scale(s * sc, s * sc);
      ctx.translate(-l.w / 2, -50);
      fn(l, i);
      ctx.restore();
    });
  };
  const stroke = (p: Path2D, w: number, c: string) => { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(p); };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let d = depth; d > 0; d -= 3) each((l) => { ctx.translate(d * 0.25, d); stroke(l.p!, weight + outline * 2, ink); });
  each((l) => stroke(l.p!, weight + outline * 2, ink));
  each((l) => stroke(l.p!, weight, shadowOf(l.fill, 0.38)));
  each((l) => { ctx.translate(-weight * 0.06, -weight * 0.12); stroke(l.p!, weight * 0.84, l.fill); });
  each((l) => { ctx.translate(-weight * 0.2, -weight * 0.3); stroke(l.p!, weight * 0.16, lightOf(l.fill, 0.55)); });
  ctx.restore();
}

/** Small outlined HUD text in a system font (scores, labels). Never thinner than this. */
export function hudText(ctx: Ctx, text: string, x: number, y: number, size: number, fill = '#ffffff', ink = '#1e1030', align: CanvasTextAlign = 'left'): void {
  ctx.save();
  ctx.font = '900 ' + size + 'px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.28);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.fillText(text, x + size * 0.06, y + size * 0.12);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/* ------------------------------------------------------------------ UI */

export interface ButtonOpts {
  color?: string;
  ink?: string;
  /** 0..1 hover amount (drive it with spring()). */
  hover?: number;
  pressed?: boolean;
  /** Seed for the hand-drawn corner wobble. */
  seed?: number;
  /** Label cap height in px; default 42% of button height. */
  labelSize?: number;
}

/** A chunky candy button: solid lip, bevel, gloss band, bubble-letter label. Looks like an object, not a web pill. */
export function button(ctx: Ctx, b: Box, label: string, o: ButtonOpts = {}): void {
  const color = o.color ?? '#7bd23a';
  const ink = o.ink ?? '#1e1030';
  const hover = o.hover ?? 0;
  const lip = Math.round(b.h * 0.14);
  const press = o.pressed ? lip * 0.7 : 0;
  const line = Math.max(3, Math.round(b.h * 0.07));
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  const sc = 1 + hover * 0.08;
  ctx.scale(sc, sc);
  ctx.rotate(hover * Math.sin((o.seed ?? 1) * 3.1) * 0.03);
  const w = b.w, h = b.h - lip;
  const body = wobblyRect(-w / 2, -h / 2 - lip / 2 + press, w, h, h * 0.32, h * 0.03, o.seed ?? 1);
  const base = wobblyRect(-w / 2, -h / 2 + lip / 2, w, h, h * 0.32, h * 0.03, o.seed ?? 1);
  ctx.fillStyle = 'rgba(30,16,48,0.25)';
  ctx.translate(0, lip * 0.6);
  ctx.fill(base);
  ctx.translate(0, -lip * 0.6);
  ctx.fillStyle = shadowOf(color, 0.45);
  ctx.fill(base);
  ctx.lineWidth = line;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.stroke(base);
  const face = hover > 0.5 ? lightOf(color, 0.18) : color;
  inked(ctx, body, face, { b: { x: -w / 2, y: -h / 2 - lip / 2 + press, w, h }, ink, line, shade: 0.1, gloss: false });
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, -h / 2 - lip / 2 + press + h * 0.18, w * 0.44, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  letters(ctx, label, 0, -lip / 2 + press + h * 0.02, {
    size: o.labelSize ?? h * 0.48, fill: '#ffffff', ink, weight: 24, outline: 8, depth: 6, wobble: 0.05, seed: (o.seed ?? 1) + 11,
  });
  ctx.restore();
}

/** The round PLAY button with a fat triangle, the most recognisable Flash-menu object. */
export function playButton(ctx: Ctx, cx: number, cy: number, r: number, color = '#7bd23a', hover = 0, ink = '#1e1030'): void {
  ctx.save();
  ctx.translate(cx, cy);
  const sc = 1 + hover * 0.1;
  ctx.scale(sc, sc);
  const lip = r * 0.14;
  ctx.fillStyle = shadowOf(color, 0.45);
  ctx.beginPath();
  ctx.arc(0, lip, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = lineFor(r * 2);
  ctx.strokeStyle = ink;
  ctx.stroke();
  inked(ctx, ellipsePath(0, 0, r, r), color, { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink, line: lineFor(r * 2), shade: 0.1 });
  const tri = new Path2D();
  tri.moveTo(-r * 0.3, -r * 0.42);
  tri.lineTo(r * 0.46, 0);
  tri.lineTo(-r * 0.3, r * 0.42);
  tri.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 0.22;
  ctx.strokeStyle = ink;
  ctx.stroke(tri);
  ctx.lineWidth = r * 0.1;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke(tri);
  ctx.fillStyle = '#ffffff';
  ctx.fill(tri);
  ctx.restore();
}

/** A paper/card panel: cream face, stitched inner line, solid offset shadow, slight tilt. */
export function panel(ctx: Ctx, b: Box, o: { color?: string; ink?: string; tilt?: number; seed?: number } = {}): void {
  const color = o.color ?? '#fff3cf';
  const ink = o.ink ?? '#1e1030';
  const line = Math.max(3, Math.round(Math.min(b.w, b.h) * 0.02));
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.rotate(o.tilt ?? 0);
  const p = wobblyRect(-b.w / 2, -b.h / 2, b.w, b.h, 18, 2.5, o.seed ?? 3);
  ctx.fillStyle = 'rgba(30,16,48,0.3)';
  ctx.translate(6, 8);
  ctx.fill(p);
  ctx.translate(-6, -8);
  ctx.fillStyle = color;
  ctx.fill(p);
  ctx.lineWidth = line;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.stroke(p);
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = shadowOf(color, 0.3);
  ctx.stroke(wobblyRect(-b.w / 2 + 12, -b.h / 2 + 12, b.w - 24, b.h - 24, 10, 1.5, (o.seed ?? 3) + 1));
  ctx.restore();
}

/* ------------------------------------------------------------------ backgrounds */

/** Daylight sky: a soft two-colour vertical blend (the one gradient allowed), light at the horizon. */
export function sky(ctx: Ctx, w: number, h: number, top = '#38b6ff', horizon = '#c9f1ff'): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Rotating sunburst rays behind a logo or hero. angle in radians (animate slowly, ~0.15 rad/s). */
export function sunburst(ctx: Ctx, cx: number, cy: number, r: number, rays: number, color: string, angle = 0, alpha = 0.35): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < rays; i++) {
    const a0 = angle + (i / rays) * Math.PI * 2;
    const a1 = a0 + Math.PI / rays;
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
    ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** Puffy cartoon cloud: union of circles with a flat bottom, cool underside, optional ink outline. */
export function cloud(ctx: Ctx, x: number, y: number, s: number, o: { ink?: string | null; fill?: string; seed?: number } = {}): void {
  const rnd = rng(o.seed ?? 5);
  const fill = o.fill ?? '#ffffff';
  const p = new Path2D();
  const puffs = [[-0.9, 0, 0.45], [-0.35, -0.3, 0.6], [0.3, -0.22, 0.55], [0.85, 0.02, 0.42]].map(([px, py, pr]) => [px * s + (rnd() - 0.5) * s * 0.1, py * s, pr * s] as const);
  for (const [px, py, pr] of puffs) { p.moveTo(x + px + pr, y + py); p.arc(x + px, y + py, pr, 0, Math.PI * 2); }
  p.rect(x - s * 0.9, y - s * 0.05, s * 1.75, s * 0.45);
  ctx.save();
  const clipBox = new Path2D();
  clipBox.rect(x - s * 2, y - s * 2, s * 4, s * 2 + s * 0.4);
  ctx.clip(clipBox);
  if (o.ink !== null) {
    ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.strokeStyle = o.ink ?? '#6aa6d8';
    ctx.lineJoin = 'round';
    ctx.stroke(p);
  }
  ctx.fillStyle = mix(fill, '#a9cdf2', 0.6);
  ctx.fill(p);
  ctx.clip(p);
  ctx.fillStyle = fill;
  ctx.translate(-s * 0.06, -s * 0.12);
  ctx.fill(p);
  ctx.restore();
}

/**
 * A layer of rolling hills across the screen: wavy ridge, lit rim stripe, ink outline,
 * optional dots/tufts. Draw 2-3 layers back to front, front ones more saturated and darker-outlined.
 */
export function hills(ctx: Ctx, w: number, h: number, baseY: number, amp: number, fill: string, o: { seed?: number; ink?: string | null; rim?: boolean; tufts?: boolean; scroll?: number } = {}): void {
  const rnd = rng(o.seed ?? 9);
  const f1 = 1 + rnd() * 1.5, f2 = 2.5 + rnd() * 2, ph1 = rnd() * 6, ph2 = rnd() * 6;
  const yAt = (x: number) => {
    const u = (x + (o.scroll ?? 0)) / w;
    return baseY - amp * (0.6 * Math.sin(u * Math.PI * 2 * f1 + ph1) + 0.4 * Math.sin(u * Math.PI * 2 * f2 + ph2));
  };
  const p = new Path2D();
  p.moveTo(-10, h + 10);
  for (let x = -10; x <= w + 10; x += 8) p.lineTo(x, yAt(x));
  p.lineTo(w + 10, h + 10);
  p.closePath();
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fill(p);
  if (o.rim !== false) {
    ctx.save();
    ctx.clip(p);
    ctx.translate(0, amp * 0.18 + 6);
    ctx.fillStyle = shadowOf(fill, 0.12);
    ctx.fill(p);
    ctx.restore();
  }
  if (o.tufts) {
    ctx.fillStyle = shadowOf(fill, 0.3);
    for (let i = 0; i < w / 60; i++) {
      const tx = rnd() * w;
      const ty = yAt(tx) + 20 + rnd() * (h - yAt(tx)) * 0.6;
      ctx.beginPath();
      ctx.ellipse(tx, ty, 6 + rnd() * 6, 3 + rnd() * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (o.ink !== null) {
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = o.ink ?? inkOf(fill);
    ctx.stroke(p);
  }
  ctx.restore();
}

/** Grass strip with a scalloped top edge, sitting on y. */
export function grass(ctx: Ctx, w: number, y: number, depth: number, fill = '#6fd13a', ink = '#1e3a10'): void {
  const p = new Path2D();
  p.moveTo(-10, y + depth);
  const step = 26;
  p.lineTo(-10, y);
  for (let x = -10; x < w + step; x += step) p.quadraticCurveTo(x + step / 2, y + 12, x + step, y);
  p.lineTo(w + 10, y + depth);
  p.closePath();
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fill(p);
  ctx.clip(p);
  ctx.fillStyle = shadowOf(fill, 0.3);
  ctx.fillRect(-10, y + Math.min(22, depth * 0.35), w + 20, depth);
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.stroke(p);
}

/* ------------------------------------------------------------------ Lantern Watch additions */

/** Fat 5-point star (inner radius 42% of outer), with cel shadow and ink outline. */
export function starShape(ctx: Ctx, cx: number, cy: number, r: number, fill = '#ffcf2e', o: { ink?: string; line?: number; rot?: number } = {}): void {
  const p = new Path2D();
  const rot = o.rot ?? 0;
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i) p.lineTo(x, y);
    else p.moveTo(x, y);
  }
  p.closePath();
  inked(ctx, p, fill, { b: { x: cx - r, y: cy - r, w: r * 2, h: r * 2 }, ink: o.ink ?? '#1e1030', line: o.line ?? Math.max(2, r * 0.16), shade: 0.12, gloss: fill !== '#d9cdb0' });
}

/** A drawn keyboard key cap: cream rounded square with a lip and a bold label. */
export function keycap(ctx: Ctx, x: number, y: number, w: number, h: number, label: string, o: { color?: string; ink?: string; size?: number } = {}): void {
  const ink = o.ink ?? '#1e1030';
  const color = o.color ?? '#fff3cf';
  const lip = Math.max(3, Math.round(h * 0.16));
  const base = wobblyRect(x, y + lip, w, h - lip, Math.min(8, h * 0.25), 0.6, label.length * 7 + 3);
  const face = wobblyRect(x, y, w, h - lip, Math.min(8, h * 0.25), 0.6, label.length * 7 + 3);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.fillStyle = shadowOf(color, 0.4);
  ctx.fill(base);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = ink;
  ctx.stroke(base);
  inked(ctx, face, color, { b: { x, y, w, h: h - lip }, ink, line: 2.5, shade: 0.12, gloss: false });
  ctx.restore();
  hudPlain(ctx, label, x + w / 2, y + (h - lip) / 2 + 1, o.size ?? Math.min(16, h * 0.5), ink, 'center');
}

/** Heavy system-font text with no outline, for dark-on-cream labels (never under 13 px). */
export function hudPlain(ctx: Ctx, text: string, x: number, y: number, size: number, fill = '#1e1030', align: CanvasTextAlign = 'left'): void {
  ctx.save();
  ctx.font = '900 ' + Math.max(13, size) + 'px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export type CoinGlyph = 'speaker' | 'muted' | 'pause' | 'back' | 'play' | 'speed1' | 'speed2' | 'speed3' | 'question';

/** Round coin button with an ink glyph: sound, pause, back, speed. */
export function coinButton(ctx: Ctx, cx: number, cy: number, r: number, glyph: CoinGlyph, o: { color?: string; hover?: number; pressed?: boolean; ink?: string } = {}): void {
  const ink = o.ink ?? '#1e1030';
  const color = o.color ?? '#ffcf2e';
  const lip = r * 0.16;
  const press = o.pressed ? lip * 0.7 : 0;
  ctx.save();
  ctx.translate(cx, cy);
  const sc = 1 + (o.hover ?? 0) * 0.1;
  ctx.scale(sc, sc);
  ctx.rotate((o.hover ?? 0) * 0.06);
  const line = Math.max(2.5, r * 0.12);
  ctx.fillStyle = shadowOf(color, 0.45);
  ctx.beginPath();
  ctx.arc(0, lip, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.translate(0, press);
  inked(ctx, ellipsePath(0, 0, r, r), color, { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink, line, shade: 0.1 });
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const u = r / 10;
  const tri = (x: number, y: number, s: number) => {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.5, y - s * 0.62);
    ctx.lineTo(x + s * 0.6, y);
    ctx.lineTo(x - s * 0.5, y + s * 0.62);
    ctx.closePath();
    ctx.lineWidth = u * 1.2;
    ctx.fill();
    ctx.stroke();
  };
  switch (glyph) {
    case 'speaker':
    case 'muted': {
      ctx.beginPath();
      ctx.moveTo(-5 * u, -2.5 * u);
      ctx.lineTo(-2 * u, -2.5 * u);
      ctx.lineTo(2 * u, -5.5 * u);
      ctx.lineTo(2 * u, 5.5 * u);
      ctx.lineTo(-2 * u, 2.5 * u);
      ctx.lineTo(-5 * u, 2.5 * u);
      ctx.closePath();
      ctx.lineWidth = u;
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = u * 1.5;
      if (glyph === 'speaker') {
        ctx.beginPath();
        ctx.arc(2.5 * u, 0, 3.4 * u, -0.9, 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(2.5 * u, 0, 6 * u, -0.8, 0.8);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(4.5 * u, -3 * u);
        ctx.lineTo(8 * u, 3 * u);
        ctx.moveTo(8 * u, -3 * u);
        ctx.lineTo(4.5 * u, 3 * u);
        ctx.stroke();
      }
      break;
    }
    case 'pause':
      ctx.lineWidth = u * 3;
      ctx.beginPath();
      ctx.moveTo(-2.8 * u, -4.5 * u);
      ctx.lineTo(-2.8 * u, 4.5 * u);
      ctx.moveTo(2.8 * u, -4.5 * u);
      ctx.lineTo(2.8 * u, 4.5 * u);
      ctx.stroke();
      break;
    case 'back':
      ctx.lineWidth = u * 3;
      ctx.beginPath();
      ctx.moveTo(5 * u, 0);
      ctx.lineTo(-4 * u, 0);
      ctx.moveTo(0, -4.5 * u);
      ctx.lineTo(-4.5 * u, 0);
      ctx.lineTo(0, 4.5 * u);
      ctx.stroke();
      break;
    case 'play':
      tri(u * 0.8, 0, u * 9);
      break;
    case 'speed1':
      tri(u * 0.5, 0, u * 8);
      break;
    case 'speed2':
      tri(-2.6 * u, 0, u * 7);
      tri(3.4 * u, 0, u * 7);
      break;
    case 'speed3':
      tri(-4.6 * u, 0, u * 5.4);
      tri(0.2 * u, 0, u * 5.4);
      tri(5 * u, 0, u * 5.4);
      break;
    case 'question':
      ctx.restore();
      letters(ctx, '?', cx, cy + press, { size: r * 1.1, fill: '#ffffff', ink, weight: 24, outline: 7, depth: 0, wobble: 0 });
      return;
  }
  ctx.restore();
}
