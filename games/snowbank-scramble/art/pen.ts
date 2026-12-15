// Snowbank Scramble drawing pen.
// 550x400 Flash-era stage, integer pixel rule: everything lands on whole pixels of a fixed
// back buffer that the page scales by whole steps. No antialiased paths, no live type, no
// smoothed resampling.

export const STAGE_W = 550, STAGE_H = 400;
// Playfield: 15 x 10 cells at a 32 px pitch, centred under the top bar.
export const COLS = 15, ROWS = 10, PITCH = 32;
export const FIELD_X = 35, FIELD_Y = 42;
export const FIELD_W = COLS * PITCH, FIELD_H = ROWS * PITCH;

// The palette. Six families, five steps each at most; every surface in the game is one of
// these. Add a step only when a shape genuinely needs it.
export const I = '#211937'; // plum ink
export const K = '#16172f'; // deep ink
export const V = '#453466'; // plum
export const B = '#345189'; // blue deep
export const F = '#5c86bf'; // blue
export const A = '#81c6ed'; // blue light
export const L = '#bcf4fc'; // ice
export const W = '#fafff8'; // fresh powder
export const T = '#145469'; // spruce
export const J = '#168186'; // spruce mid
export const M = '#23b8a2'; // spruce lit
export const Q = '#8df1c2'; // spruce pale
export const D = '#532742'; // soil deep
export const U = '#893c48'; // soil
export const O = '#c7633c'; // rust
export const H = '#fc9e39'; // amber
export const Y = '#ffdb55'; // lamplight
export const C = '#fff4b0'; // cream
export const R = '#9a2346'; // wine
export const P = '#e83649'; // rosehip
export const S = '#ff765b'; // rosehip lit
export const N = '#ffbb91'; // skin

// Packed snow ramp: the floor is three values, never fifteen.
export const SNOW_BED = '#7c95bd';
export const SNOW_DEEP = '#8aa2c6';
export const SNOW = '#bdd2ea';
export const SNOW_LIT = '#d9e8f8';
export const SNOW_HI = '#f5fbff';
// Plank and iron for the frame furniture.
export const WOOD = '#7a4b39';
export const WOOD_DEEP = '#5a3328';
export const IRON = '#4a4a66';

export type Quality = 'low' | 'medium' | 'high';
const levels: Quality[] = ['low', 'medium', 'high'];
let quality: Quality = 'high';

export function setQuality(q: Quality) { quality = q; }
export function getQuality() { return quality; }
/** Effects budget: 0 on low, 1 on medium, 2 on high. */
export const fx = () => levels.indexOf(quality);
/** LOW draws the frame with smoothing on, the way a player on a 2009 laptop saw a scaled stage. */
export const smoothed = () => quality === 'low';

let seed = 781;
export let g: CanvasRenderingContext2D;
export function paint(ctx: CanvasRenderingContext2D, fn: () => void) {
  const old = g, prev = seed;
  g = ctx;
  seed = 781;
  g.imageSmoothingEnabled = false;
  fn();
  g = old;
  seed = prev;
}
export function layer(w: number, h: number, fn: () => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!, fn);
  return canvas;
}
export function rng(n: number) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * n);
}
export function r(x: number, y: number, w: number, h: number, c: string) {
  g.fillStyle = c;
  g.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}
export function d(x: number, y: number, c: string) { r(x, y, 1, 1, c); }
export function at(x: number, y: number, fn: () => void, flip = false, s = 1) {
  g.save();
  g.translate(x, y);
  g.scale(flip ? -s : s, s);
  fn();
  g.restore();
}
export function e(x: number, y: number, a: number, b: number, c: string) {
  for (let j = -b; j <= b; j++) {
    const i = Math.floor((a + 0.4) * Math.sqrt(1 - (j / (b + 0.35)) ** 2));
    r(x - i, y + j, i * 2 + 1, 1, c);
  }
}
export function ring(x: number, y: number, a: number, b: number, c: string, k = I, n = 1) {
  e(x, y, a, b, k);
  e(x, y, a - n, b - n, c);
}
export function p(c: string, ...v: number[]) {
  let lo = 500, hi = -500;
  for (let i = 1; i < v.length; i += 2) {
    lo = Math.min(lo, v[i]);
    hi = Math.max(hi, v[i]);
  }
  for (let y = lo; y < hi; y++) {
    const cuts = [];
    for (let i = 0; i < v.length; i += 2) {
      const j = (i + 2) % v.length, x1 = v[i], y1 = v[i + 1], x2 = v[j], y2 = v[j + 1];
      if ((y1 <= y && y2 > y) || (y1 > y && y2 <= y)) cuts.push(Math.round(x1 + ((y + 0.5 - y1) * (x2 - x1)) / (y2 - y1)));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length; i += 2) r(cuts[i], y, cuts[i + 1] - cuts[i], 1, c);
  }
}
export function line(c: string, n: number, ...v: number[]) {
  for (let i = 2; i < v.length; i += 2) {
    const a = v[i - 2], b = v[i - 1], dx = v[i] - a, dy = v[i + 1] - b, m = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let j = 0; j <= m; j++) r(Math.round(a + (dx * j) / m), Math.round(b + (dy * j) / m), n, n, c);
  }
}
/** Bevelled block: a flat face, a 1-2 px light top edge and a dark foot. */
export function box(x: number, y: number, w: number, h: number, c: string, n = 2) {
  r(x + n, y, w - 2 * n, h, c);
  r(x, y + n, w, h - 2 * n, c);
  for (let i = 1; i < n; i++) {
    r(x + i, y + n - i, w - i * 2, 1, c);
    r(x + i, y + h - 1 - n + i, w - i * 2, 1, c);
  }
}
export function gleam(x: number, y: number, n: number, c = W) {
  if (!fx()) return;
  r(x, y - n, 1, 2 * n + 1, c);
  r(x - n, y, 2 * n + 1, 1, c);
  if (n >= 3) r(x - 1, y - 1, 3, 3, c);
}
export function mark(x: number, y: number, rows: string, pal: Record<string, string>) {
  rows.trim().split(/\s+/).forEach((s, j) => [...s].forEach((v, i) => { if (pal[v]) d(x + i, y + j, pal[v]); }));
}
