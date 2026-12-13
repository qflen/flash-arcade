/**
 * Generates portal/logo.svg: the Flash Arcade sign, a lopsided hand-cut card with paper-cut letters.
 * Every letter is a centre-line path whose points are nudged by a seeded jitter, stroked with square
 * corners so it reads as cut with scissors, then backed by a white paper edge.
 *
 *   node portal/make-logo.mjs   # rewrites portal/logo.svg
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const GLYPHS = {
  F: [50, 'M48 0 L6 0 L6 100 M6 46 L38 46'],
  L: [46, 'M6 0 L6 100 L44 100'],
  A: [58, 'M4 100 L29 0 L54 100 M14 64 L44 64'],
  S: [52, 'M48 10 L36 0 L14 0 L4 12 L4 36 L14 46 L38 50 L48 60 L48 88 L36 100 L12 100 L2 88'],
  H: [56, 'M6 0 L6 100 M50 0 L50 100 M6 50 L50 50'],
  R: [54, 'M6 100 L6 0 L36 0 L50 12 L50 42 L36 54 L6 54 M30 54 L52 100'],
  C: [52, 'M50 10 L38 0 L14 0 L2 14 L2 86 L14 100 L38 100 L50 90'],
  D: [54, 'M6 0 L6 100 L34 100 L52 80 L52 20 L34 0 Z'],
  E: [50, 'M46 0 L6 0 L6 100 L46 100 M6 48 L36 48'],
};

let seed = 2010;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const jitterPath = (d, amt) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) =>
  (Number(x) + (rnd() - 0.5) * amt).toFixed(1) + ' ' + (Number(y) + (rnd() - 0.5) * amt).toFixed(1));

const WEIGHT = 21;
const lines = [['FLASH', 0.62], ['ARCADE', 0.5]];
const letters = [];
let maxW = 0;
const rows = [];
for (const [word, scale] of lines) {
  let x = 0;
  const row = [];
  for (const ch of word) {
    const [w, d] = GLYPHS[ch];
    row.push({ d: jitterPath(d, 9), w, x, rot: (rnd() - 0.5) * 12, dy: (rnd() - 0.5) * 10, s: scale * (0.94 + rnd() * 0.12) });
    x += (w + WEIGHT + 6) * scale;
  }
  rows.push({ row, width: x - 6 * scale, scale });
  maxW = Math.max(maxW, x);
}
const W = 380, H = 230;
let y = 64;
for (const { row, width, scale } of rows) {
  const x0 = (W - width) / 2 + 8;
  for (const l of row) letters.push({ ...l, tx: x0 + l.x + (l.w * scale) / 2, ty: y + l.dy * scale });
  y += 100 * scale + 34;
}
const tf = (l) => 'translate(' + l.tx.toFixed(1) + ' ' + l.ty.toFixed(1) + ') rotate(' + l.rot.toFixed(1) + ') scale(' + l.s.toFixed(3) + ') translate(' + (-l.w / 2) + ' -50)';

// lopsided hand-cut card
const card = [[22, 30], [120, 14], [262, 22], [356, 8], [370, 92], [362, 196], [250, 214], [118, 206], [16, 218], [8, 118]]
  .map(([x, yy]) => [x + (rnd() - 0.5) * 6, yy + (rnd() - 0.5) * 6]);
const poly = (pts, dx = 0, dy = 0) => 'M' + pts.map(([x, yy]) => (x + dx).toFixed(1) + ' ' + (yy + dy).toFixed(1)).join(' L') + ' Z';
const shine = [[34, 40], [140, 26], [300, 32], [292, 46], [140, 42], [44, 58]];

const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (W + 12) + ' ' + (H + 12) + '" width="' + (W + 12) + '" height="' + (H + 12) + '" role="img" aria-label="Flash Arcade">',
  '<path d="' + poly(card, 7, 9) + '" fill="#2a0045" fill-opacity=".55"/>',
  '<path d="' + poly(card) + '" fill="#9ccf1d" stroke="#3f6b00" stroke-width="3" stroke-linejoin="round"/>',
  '<path d="' + poly(shine) + '" fill="#c9ef5e"/>',
  '<g fill="none" stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="3">',
  '<g transform="translate(3 4)">' + letters.map((l) => '<path transform="' + tf(l) + '" d="' + l.d + '" stroke="#2f5200" stroke-opacity=".45" stroke-width="' + (WEIGHT + 10) + '"/>').join('') + '</g>',
  letters.map((l) => '<path transform="' + tf(l) + '" d="' + l.d + '" stroke="#fffdf0" stroke-width="' + (WEIGHT + 10) + '"/>').join(''),
  letters.map((l, i) => '<path transform="' + tf(l) + '" d="' + l.d + '" stroke="' + (i < 5 ? '#d4231c' : '#16306e') + '" stroke-width="' + WEIGHT + '"/>').join(''),
  '</g>',
  '</svg>',
].join('\n');
writeFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'logo.svg'), svg + '\n');
console.log('logo.svg', W + 12 + 'x' + (H + 12));
