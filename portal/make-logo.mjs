/**
 * Generates portal/logo.svg: the hand-lettered multicolour "Flash Arcade" wordmark.
 * Same centre-line bubble letterforms as the games' art kit (specs/flash-art-kit.ts), stroked fat,
 * with a solid extrusion, an ink outline, a two-tone face and a shine streak, each letter wobbled.
 *
 *   node portal/make-logo.mjs   # rewrites portal/logo.svg
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const GLYPHS = {
  F: [52, 'M50 0 L8 0 L8 100 M8 48 L40 48'],
  L: [50, 'M8 0 L8 100 L48 100'],
  A: [60, 'M5 100 L30 0 L55 100 M16 62 L44 62'],
  S: [56, 'M50 14 Q42 0 28 0 Q6 0 6 24 Q6 44 28 50 Q52 56 52 76 Q52 100 28 100 Q10 100 3 84'],
  H: [60, 'M8 0 L8 100 M52 0 L52 100 M8 50 L52 50'],
  R: [58, 'M8 100 L8 0 L28 0 Q54 0 54 27 Q54 54 28 54 L8 54 M28 54 L54 100'],
  C: [58, 'M54 16 Q46 0 30 0 Q4 0 4 50 Q4 100 30 100 Q46 100 54 84'],
  D: [60, 'M8 0 L8 100 L24 100 Q56 100 56 50 Q56 0 24 0 Z'],
  E: [54, 'M50 0 L8 0 L8 100 L50 100 M8 48 L40 48'],
};
const INK = '#1e1030';
const COLORS = ['#ffcf2e', '#ff6b3d', '#ff5fa2', '#4fc3ff', '#7bd23a', '#a774ff'];
const mix = (a, b, t) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const WEIGHT = 27, OUTLINE = 9, TRACK = -5;
const words = ['FLASH', 'ARCADE'];
const letters = [];
let x = 34, k = 0;
for (const [wi, word] of words.entries()) {
  if (wi) x += 34;
  for (const ch of word) {
    const [w, d] = GLYPHS[ch];
    const big = wi === 0 ? 1.08 : 1;
    letters.push({ d, w, x: x + WEIGHT / 2, rot: (rnd() - 0.5) * 14, dy: (rnd() - 0.5) * 14, sc: (0.94 + rnd() * 0.12) * big, fill: COLORS[k++ % COLORS.length] });
    x += w * big + WEIGHT + TRACK;
  }
}
const width = Math.ceil(x + 30);
const height = 184;
const tf = (l, dx = 0, dy = 0) => 'translate(' + (l.x + l.w / 2 + dx).toFixed(1) + ' ' + (92 + l.dy + dy).toFixed(1) + ') rotate(' + l.rot.toFixed(2) + ') scale(' + l.sc.toFixed(3) + ') translate(' + (-l.w / 2) + ' -50)';
const layer = (fn) => letters.map(fn).join('');
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" role="img" aria-label="Flash Arcade">',
  '<g fill="none" stroke-linecap="round" stroke-linejoin="round">',
  '<g stroke="' + INK + '" stroke-width="' + (WEIGHT + OUTLINE * 2) + '">',
  ...[12, 9, 6, 3].map((d) => layer((l) => '<path transform="' + tf(l, d * 0.3, d) + '" d="' + l.d + '"/>')),
  layer((l) => '<path transform="' + tf(l) + '" d="' + l.d + '"/>'),
  '</g>',
  layer((l) => '<path transform="' + tf(l) + '" d="' + l.d + '" stroke="' + mix(l.fill, '#2a1660', 0.38) + '" stroke-width="' + WEIGHT + '"/>'),
  layer((l) => '<path transform="' + tf(l, -WEIGHT * 0.06, -WEIGHT * 0.12) + '" d="' + l.d + '" stroke="' + l.fill + '" stroke-width="' + (WEIGHT * 0.84).toFixed(1) + '"/>'),
  layer((l) => '<path transform="' + tf(l, -WEIGHT * 0.2, -WEIGHT * 0.3) + '" d="' + l.d + '" stroke="' + mix(l.fill, '#fffbe6', 0.6) + '" stroke-width="' + (WEIGHT * 0.16).toFixed(1) + '"/>'),
  '</g>',
  '</svg>',
].join('\n');
writeFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'logo.svg'), svg + '\n');
console.log('logo.svg', width + 'x' + height);
