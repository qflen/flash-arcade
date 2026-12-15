export const W = 960,
  H = 540,
  ink = '#20182c',
  blue = '#11264a',
  white = '#fffef2',
  golden = '#ffce24';
export let c: CanvasRenderingContext2D;
type Color = string | CanvasGradient;
type Stop = string | [number, string];
type Paint = [fill?: Color | null, stroke?: Color | null, width?: number];
export function drawOn(ctx: CanvasRenderingContext2D, draw: () => void) {
  const previous = c;
  c = ctx;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  try {
    draw();
  } finally {
    c = previous;
  }
}
export function layer(width: number, height: number, draw: () => void, scale = 1) {
  const image = document.createElement('canvas');
  image.width = width * scale;
  image.height = height * scale;
  const ctx = image.getContext('2d')!;
  ctx.scale(scale, scale);
  drawOn(ctx, draw);
  return image;
}
export function resetSeed(value: number) {
  seed = value;
}
export const PI = Math.PI;
let seed = 7189;
export function rand(n = 1) {
  seed = (seed * 16807) % 2147483647;
  return (n * seed) / 2147483647;
}
export function at(x: number, y: number, s: number, f: () => void, angle = 0, sy = s) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(s, sy);
  f();
  c.restore();
}
function grad(g: CanvasGradient, colors: Stop[]) {
  colors.forEach((v, i) =>
    Array.isArray(v) ? g.addColorStop(...v) : g.addColorStop(i / (colors.length - 1), v),
  );
  return g;
}
export const G = (a: number, b: number, ...t: Stop[]) => grad(c.createLinearGradient(0, a, 0, b), t);
export const R = (x: number, y: number, r: number, ...t: Stop[]) =>
  grad(c.createRadialGradient(x, y, 0, x, y, r), t);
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
export function oval(x: number, y: number, r: number, h: number, ...args: Paint) {
  let p = new Path2D();
  p.ellipse(x, y, r, h, 0, 0, PI * 2);
  return paint(p, ...args);
}
export const dot = (x: number, y: number, r: number, ...a: Paint) => oval(x, y, r, r, ...a);
export function box(
  x: number,
  y: number,
  w: number,
  h: number,
  f?: Color | null,
  l?: Color | null,
  b?: number,
  r = 0,
) {
  let p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return paint(p, f, l, b);
}
export function clip(p: Path2D, f: () => void) {
  c.save();
  c.clip(p);
  f();
  c.restore();
}
export function poly(points: number[], ...args: Paint) {
  let p = new Path2D();
  for (let i = 0; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
  p.closePath();
  return paint(p, ...args);
}
export function star(x: number, y: number, r: number, n = 5, k = 0.48, ...args: Paint) {
  let q = [];
  for (let i = 0; i < n * 2; i++) {
    let a = (PI * i) / n,
      b = i % 2 ? r * k : r;
    q.push(x + Math.sin(a) * b, y - Math.cos(a) * b);
  }
  return poly(q, ...args);
}
export function text(
  t: string,
  x: number,
  y: number,
  h: number,
  col: Color,
  max = 999,
  stroke: string | null = null,
  b = 1,
  slant = 0,
  font = 'Arial, "Liberation Sans", sans-serif',
) {
  at(x, y, 1, () => {
    c.font = `bold ${h}px ${font}`;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.transform(1, 0, -slant, 1, 0, 0);
    if (stroke) {
      c.lineWidth = b;
      c.strokeStyle = stroke;
      c.strokeText(t, 0, h * 0.35, max);
    }
    c.fillStyle = col;
    c.fillText(t, 0, h * 0.35, max);
  });
}
export const mint = ['#91fff2', '#0ddbcc', '#00838e', '#034a68', '#1c3061'],
  red = ['#ffab68', '#ff5027', '#ca1433', '#8a133a', '#471841'];
