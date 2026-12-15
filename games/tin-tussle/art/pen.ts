export let c: CanvasRenderingContext2D;
export type Color = string | CanvasGradient | CanvasPattern;
export type Stop = string | [number, string];
export type Paint = [fill?: Color | null, outline?: Color | null, width?: number];

export const W = 960;
export const H = 600;
export const ink = '#231f28';
export const paper = '#e9d9b2';
export const cream = '#f8edcd';
export const red = '#bf3327';
export const deep = '#26413d';
export const metal = '#d6cdb4';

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

export function shade(blur: number, x: number, y: number, col: string, f: () => void) {
  c.save();
  c.shadowColor = col;
  c.shadowBlur = blur;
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
export const chrome = ['#fffde3', '#a7c3bd', '#f3faf0', '#74888d', '#394452', '#8eadae', '#f6edce'];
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
export function line(d: string, col: Color, w: number) {
  path(d, null, col, w);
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

/** Bare tin showing through worn paint, plus the odd darker dent. */
export function wear(x: number, y: number, w: number, h: number, n: number, bright = '#f2e8cdcc', dark = '#3b2a2a3d') {
  for (let i = 0; i < n; i++) {
    const u = rnd(x, x + w);
    const b = rnd(y, y + h);
    const l = rnd() ** 4 * 7 + 0.6;
    at(u, b, 1, rnd(-1, 1), () => {
      path(`M0 0 L${l} ${rnd(-1, 1)} L${l * 0.25} ${rnd(0.3, 2)} Z`, rnd() < 0.55 ? bright : dark);
    });
  }
}

const screens = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern>>();

/** One printed plate: a screen of dots in a single ink, the way halftone tints were printed. */
export function screen(x: number, y: number, w: number, h: number, col: string, step = 5) {
  let cache = screens.get(c);
  if (!cache) screens.set(c, (cache = new Map()));
  const key = `${col}|${step}`;
  let p = cache.get(key);
  if (!p) {
    p = pat(step * 2, step * 2, () => {
      dot(step / 2, step / 2, step * 0.27, col);
      dot(step * 1.5, step * 1.5, step * 0.27, col);
    });
    cache.set(key, p);
  }
  rect(x, y, w, h, p);
}

/** A second impression of the same shape, slipped a little, as a two-plate press does. */
export function slip(dx: number, dy: number, col: string, f: () => void) {
  c.save();
  c.translate(dx, dy);
  c.globalAlpha = 0.55;
  c.globalCompositeOperation = 'multiply';
  f();
  c.restore();
  void col;
}

export function crimp(x: number, y: number, w: number, step = 7) {
  for (let i = 0; i < w; i += step) {
    line(`M${x + i} ${y} l${step / 2} -2 l${step / 2} 2`, '#f0e6c9aa', 1.4);
    line(`M${x + i} ${y + 1.6} l${step / 2} -2 l${step / 2} 2`, '#4a2f2b55', 1);
  }
}

export function screw(x: number, y: number, r = 6) {
  dot(x, y + 1, r + 1, '#fff6c682');
  dot(x, y, r + 1, ink);
  dot(x, y, r, v(y - r, y + r, '#fdfbe8', '#b9b7a4', '#6d6f68'));
  at(x, y, 1, rnd(3), () => {
    rect(-r * 0.8, -1, r * 1.6, 2, ink, 1);
    rect(-r * 0.7, 1, r * 1.4, 0.8, cream);
  });
}

/** Small text in the one chosen system face. */
export function say(t: string, x: number, y: number, size: number, col: Color = ink, weight = 'bold', max = 999) {
  c.font = `${weight} ${size}px Verdana, Geneva, Tahoma, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = col;
  c.fillText(t, x, y, max);
}
export function measure(t: string, size: number, weight = 'bold') {
  c.font = `${weight} ${size}px Verdana, Geneva, Tahoma, sans-serif`;
  return c.measureText(t).width;
}
