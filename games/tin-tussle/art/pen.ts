export let c: CanvasRenderingContext2D;

/** 0 low, 1 medium, 2 high. Low drops every blurred filter to a plain offset. */
export const grade = { level: 2 as 0 | 1 | 2 };
export function setGrade(level: 0 | 1 | 2) {
  grade.level = level;
}
export type Color = string | CanvasGradient | CanvasPattern;
export type Stop = string | [number, string];
export type Paint = [fill?: Color | null, outline?: Color | null, width?: number];

/** The period stage. Everything is drawn at this size and the page upscales it. */
export const W = 640;
export const H = 480;

export const ink = '#23202b';
export const cream = '#fff2c8';
export const paper = '#f7e6b4';
export const red = '#d93b22';
export const deep = '#1d4a5c';
export const metal = '#ded6bc';

/** Flat litho inks. One value per surface, two more for a cel step. */
export const col = {
  ink,
  cream,
  paper,
  red,
  red2: '#a92414',
  deep,
  deep2: '#123643',
  sky: '#8fd6e8',
  sky2: '#5bb6d2',
  hill: '#8fc45a',
  hill2: '#639b3d',
  kraft: '#e3a866',
  kraft2: '#c07d42',
  kraft3: '#8d5a2c',
  floor: '#f0e0b0',
  floor2: '#dcc794',
  floor3: '#c2a97c',
  orange: '#ff9a25',
  blue: '#1a9bdf',
  blue2: '#116c9e',
  brass: '#f5c44e',
  brass2: '#c98a22',
  white: '#fffdf0',
  shadow: '#2b233a',
};

export function drawOn(ctx: CanvasRenderingContext2D, draw: () => void) {
  const last = c;
  c = ctx;
  try {
    c.lineJoin = 'miter';
    c.lineCap = 'butt';
    draw();
  } finally {
    c = last;
  }
}

let seed = 1;
export function resetSeed(value = 1) {
  seed = value >>> 0;
}
export function rnd(a = 1, b?: number) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return b === undefined ? (seed / 4294967296) * a : a + (seed / 4294967296) * (b - a);
}

export function at(x: number, y: number, s: number, a: number, f: () => void, sy = s) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, sy);
  f();
  c.restore();
}

/** A Flash glow / drop shadow, the period way: one blurred pass, never a painted gradient. */
export function shade(blur: number, x: number, y: number, colour: string, f: () => void) {
  c.save();
  c.shadowColor = colour;
  c.shadowBlur = grade.level ? blur : 0;
  c.shadowOffsetX = x;
  c.shadowOffsetY = y;
  f();
  c.restore();
}

function stops(g: CanvasGradient, cols: Stop[]) {
  cols.forEach((v, i) => (Array.isArray(v) ? g.addColorStop(...v) : g.addColorStop(i / (cols.length - 1), v)));
  return g;
}
export const G = (x1: number, y1: number, x2: number, y2: number, ...t: Stop[]) =>
  stops(c.createLinearGradient(x1, y1, x2, y2), t);
export const v = (top: number, bottom: number, ...t: Stop[]) => G(0, top, 0, bottom, ...t);
/** Barely-there two-stop metal: the one place a period vector artist used a gradient freely. */
export const steel = (x1: number, x2: number) => G(x1, 0, x2, 0, '#fffce8', '#c9cfc4', '#7e8b8a', '#e8e4cf');
export const chrome = ['#fffce8', '#c9cfc4', '#7e8b8a', '#464e55', '#c9cfc4', '#fffce8'];
export const R = (x: number, y: number, r: number, ...t: Stop[]) =>
  stops(c.createRadialGradient(x, y, 0, x, y, r), t);

export function paint(p: Path2D, f?: Color | null, l?: Color | null, w = 1) {
  if (f) {
    c.fillStyle = f;
    c.fill(p, 'evenodd');
  }
  if (l) {
    c.strokeStyle = l;
    c.lineWidth = w;
    c.stroke(p);
  }
  return p;
}
export function path(d: string, ...args: Paint) {
  return paint(new Path2D(d), ...args);
}
export function rect(x: number, y: number, w: number, h: number, f?: Color | null, r = 0, l?: Color | null, b = 1) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return paint(p, f, l, b);
}
export function oval(x: number, y: number, rx: number, ry: number, ...args: Paint) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  return paint(p, ...args);
}
export const dot = (x: number, y: number, r: number, ...a: Paint) => oval(x, y, r, r, ...a);
export function line(d: string, colour: Color, w: number) {
  path(d, null, colour, w);
}
export function clip(p: Path2D, f: () => void) {
  c.save();
  c.clip(p);
  f();
  c.restore();
}
export function star(x: number, y: number, r: number, f: Color | null, s?: Color | null, l = 1, a = 0, n = 5, k = 0.45) {
  const p = new Path2D();
  for (let i = 0; i < n * 2; i++) {
    const b = a + (i * Math.PI) / n;
    const d = i % 2 ? r * k : r;
    p.lineTo(x + Math.sin(b) * d, y - Math.cos(b) * d);
  }
  p.closePath();
  return paint(p, f, s, l);
}

export function layer(w: number, h: number, f: () => void) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  drawOn(cv.getContext('2d')!, f);
  return cv;
}
export function pat(w: number, h: number, f: () => void) {
  return c.createPattern(layer(w, h, f), 'repeat')!;
}

/** The lit top edge and shaded under edge of a pressed plate, 1-2 units wide. */
export function bevel(x: number, y: number, w: number, h: number, r = 4, light = '#ffffff8c', dark = '#3a223070') {
  const p = new Path2D();
  p.roundRect(x + 1, y + 1, w - 2, h - 2, Math.max(1, r - 1));
  c.save();
  c.beginPath();
  c.rect(x, y, w, h / 2);
  c.clip();
  c.strokeStyle = light;
  c.lineWidth = 2;
  c.stroke(p);
  c.restore();
  c.save();
  c.beginPath();
  c.rect(x, y + h / 2, w, h / 2);
  c.clip();
  c.strokeStyle = dark;
  c.lineWidth = 2;
  c.stroke(p);
  c.restore();
}

/** Bare tin showing through worn paint: a few pale flecks on a corner or a seam, nothing more. */
export function wear(x: number, y: number, w: number, h: number, n: number, bright = '#fff8dc', dark = '#3b2a2a2e') {
  for (let i = 0; i < n; i++) {
    const u = rnd(x, x + w);
    const b = rnd(y, y + h);
    const l = rnd() ** 3 * 5 + 0.7;
    at(u, b, 1, rnd(-1, 1), () => {
      path(`M0 0 L${l} ${rnd(-1, 1)} L${l * 0.25} ${rnd(0.3, 2)} Z`, rnd() < 0.6 ? bright : dark);
    });
  }
}

const screens = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern>>();

/** One printed plate: a screen of dots in a single ink, the way halftone tints were printed. */
export function screen(x: number, y: number, w: number, h: number, colour: string, step = 4) {
  let cache = screens.get(c);
  if (!cache) screens.set(c, (cache = new Map()));
  const key = `${colour}|${step}`;
  let p = cache.get(key);
  if (!p) {
    p = pat(step * 2, step * 2, () => {
      dot(step / 2, step / 2, step * 0.3, colour);
      dot(step * 1.5, step * 1.5, step * 0.3, colour);
    });
    cache.set(key, p);
  }
  rect(x, y, w, h, p);
}

/** A second impression of the same shape, slipped a little, as a two-plate press does. */
export function slip(dx: number, dy: number, colour: string, f: () => void) {
  c.save();
  c.translate(dx, dy);
  c.globalAlpha = 0.5;
  c.globalCompositeOperation = 'multiply';
  f();
  c.restore();
  void colour;
}

export function crimp(x: number, y: number, w: number, step = 6) {
  for (let i = 0; i < w; i += step) line(`M${x + i} ${y} l${step / 2} -1.6 l${step / 2} 1.6`, '#fff3cbcc', 1.4);
}

export function screw(x: number, y: number, r = 4) {
  dot(x, y, r, col.ink);
  dot(x, y, r - 1.1, v(y - r, y + r, '#fffce8', '#b9b7a4', '#6d6f68'));
  at(x, y, 1, rnd(3), () => rect(-r * 0.8, -0.8, r * 1.6, 1.6, col.ink, 0.8));
}

/** Small text in one chosen system face — Arial first, as every 2010 browser had it. */
export function say(t: string, x: number, y: number, size: number, colour: Color = ink, weight = 'bold', max = 999) {
  c.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = colour;
  c.fillText(t, x, y, max);
}
export function measure(t: string, size: number, weight = 'bold') {
  c.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  return c.measureText(t).width;
}
