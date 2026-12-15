import type { GameTiles } from '../../portal/catalog';
import { A, C, D, H, I, J, L, M, O, P, Q, S, SNOW, SNOW_DEEP, SNOW_HI, SNOW_LIT, T, U, V, W, WOOD, Y,
  at, box, d, e, layer, line, r, ring } from './art/pen';
import { text, word } from './art/letters';
import { mole } from './art/portraits';
import { drift } from './art/plot';
import { crab, grub, walker, shadow } from './art/sprites';
import { sprout } from './art/garden';
import { mailbird } from './art/post';
import { plots } from './sim/plots';

// Twenty-six honest destinations: eighteen plots drawn from their real cell maps, eight
// subjects from the game. Every tile fills its square and carries its own palette.
const chosen = [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21];

export const tiles: GameTiles['tiles'] = [
  ...chosen.map(n => ({
    id: `plot-${n + 1}`,
    label: `Plot ${n + 1}: ${plots[n].name}`,
    params: { level: String(n + 1) },
  })),
  { id: 'purl', label: 'Purl, first shovel', params: { level: '1' } },
  { id: 'rusk', label: 'Rusk, brass goggles', params: { level: '2' } },
  { id: 'crab', label: 'The crab', params: { level: '6' } },
  { id: 'roller', label: 'The roller', params: { level: '2' } },
  { id: 'digger', label: 'The digger', params: { level: '9' } },
  { id: 'snowbank', label: 'Raised bank', params: { level: '4' } },
  { id: 'night-post', label: 'The night post', params: { level: '1' } },
  { id: 'seed-packet', label: 'Seed packet', params: { level: '1' } },
];

export const controls: GameTiles['controls'] = {
  players: ['Purl + Space', 'Rusk + Enter'],
  up: 'Up', move: 'Move', down: 'Down',
};

// World bands, as on the allotment map: the frame of a plot crop carries its world.
const bands = [
  ['#2f6b52', '#4f9a70'],
  ['#2f5d76', '#4d8fa6'],
  ['#3f3f70', '#5b5b96'],
];

/** A 5 x 5 crop of the real cell map at 12 px a cell: the plot as it is played. */
const floors = [SNOW, '#bcd4e4', '#c4c2d6'];

function plotTile(level: number) {
  const cells = plots[level].cells, band = bands[plots[level].world], floor = floors[plots[level].world];
  r(0, 0, 64, 64, band[0]);
  for (let i = 0; i < 16; i++) r((i * 13) % 62, (i * 27) % 62, 2, 1, band[1]);
  // The busiest 5 x 4 window of the plot: beds and cloches count double, so the crop
  // lands on the plot's furniture rather than on a field of snow.
  const weight = (c: string) => ('#tcwxg'.includes(c) ? 3 : c === 's' ? 1 : 0);
  let bestX = 0, bestY = 0, best = -1;
  for (let y = 0; y + 4 <= 10; y++) for (let x = 0; x + 5 <= 15; x++) {
    let n = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) n += weight(cells[(y + j) * 15 + x + i]);
    if (n > best) { best = n; bestX = x; bestY = y; }
  }
  r(0, 0, 64, 64, I);
  r(2, 8, 60, 48, I);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
    const c = cells[(bestY + j) * 15 + bestX + i];
    const x = 2 + i * 12, y = 8 + j * 12;
    r(x, y, 12, 12, floor);
    r(x, y, 12, 2, SNOW_LIT);
    r(x, y + 10, 12, 2, SNOW_DEEP);
    if ((i + j) % 2) r(x + 2, y + 6, 7, 1, '#9aa8c4');
    if (c === '#') { r(x + 1, y + 2, 10, 8, U); r(x + 1, y + 2, 10, 2, O); r(x + 1, y + 8, 10, 2, D); r(x + 3, y + 4, 2, 2, M); r(x + 7, y + 3, 2, 2, J); }
    else if (c === 't') { r(x + 5, y + 2, 2, 9, WOOD); r(x + 2, y + 3, 8, 3, T); r(x + 3, y + 2, 6, 2, M); d(x + 4, y + 1, Q); }
    else if (c === 'c') { e(x + 6, y + 6, 5, 5, A); e(x + 6, y + 6, 4, 4, L); d(x + 4, y + 4, W); r(x + 2, y + 9, 9, 2, WOOD); }
    else if (c === 'w') { r(x + 2, y + 3, 8, 4, WOOD); r(x + 2, y + 3, 8, 1, O); ring(x + 4, y + 8, 2, 2, I); d(x + 4, y + 8, H); }
    else if (c === 's') { e(x + 6, y + 6, 5, 3, A); e(x + 6, y + 5, 4, 3, L); e(x + 6, y + 4, 3, 2, W); }
    else if ('<>'.includes(c)) { ring(x + 6, y + 6, 4, 4, D); e(x + 6, y + 6, 3, 3, O); r(x + 4, y + 4, 2, 2, I); r(x + 7, y + 5, 2, 2, W); d(x + 3, y + 8, V); }
    else if (c === 'x') { ring(x + 6, y + 6, 4, 3, V); e(x + 6, y + 6, 3, 2, P); r(x + 4, y + 5, 2, 2, W); r(x + 7, y + 5, 2, 2, W); d(x + 4, y + 5, I); d(x + 7, y + 5, I); }
    else if (c === 'g') { e(x + 6, y + 6, 4, 3, D); e(x + 6, y + 6, 3, 2, U); r(x + 4, y + 5, 2, 1, H); d(x + 3, y + 4, D); }
  }
  r(2, 1, 60, 6, band[0]);
  r(2, 1, 60, 2, band[1]);
  r(2, 57, 60, 6, band[0]);
  r(2, 61, 60, 2, band[1]);
  const first = plots[level].waves[0][0];
  const fx = 2 + ((first % 15) - bestX) * 12, fy = 8 + (Math.floor(first / 15) - bestY) * 12;
  if (fx >= 2 && fx < 50 && fy >= 8 && fy < 44) { e(fx + 6, fy + 7, 2, 2, O); e(fx + 6, fy + 6, 1, 1, Y); }
}

/** A flat sky and a snow shelf: the stage every subject tile stands on. */
function ground(sky: string) {
  r(0, 0, 64, 64, sky);
  r(0, 44, 64, 20, SNOW);
  r(0, 44, 64, 2, SNOW_HI);
  for (let i = 0; i < 5; i++) r((i * 17) % 60, 8 + (i * 9) % 24, 1, 1, W);
}

const crops: Record<string, () => void> = {
  purl() {
    ground('#8fb6cf');
    at(30, 54, () => mole(0, 0, false), false, 0.52);
  },
  rusk() {
    ground('#7fa8c6');
    at(30, 54, () => mole(0, 0, true), false, 0.52);
  },
  crab() {
    r(0, 0, 64, 64, '#7d4a86');
    for (let i = 0; i < 20; i++) r((i * 17) % 60, (i * 29) % 60, 2, 1, '#8d5a96');
    shadow(32, 56, 20, 4);
    at(32, 46, () => crab(0, 0), false, 1.5);
  },
  roller() {
    ground('#6f6a92');
    shadow(32, 54, 18, 4);
    at(32, 44, () => grub(0, 0, false), false, 1.5);
  },
  digger() {
    ground('#2a3550');
    r(0, 44, 64, 20, '#3a3148');
    for (let y = 46; y < 64; y += 4) { r(0, y, 64, 1, '#2c2537'); }
    for (const x of [6, 20, 44, 58]) e(x, 30 + (x % 14), 6, 3, SNOW_DEEP);
    at(30, 36, () => grub(0, 0, true), false, 1.35);
    for (const [x, y] of [[16, 52], [24, 57], [34, 59], [46, 54], [52, 60]]) d(x, y, U);
    r(40, 46, 3, 2, D);
  },
  snowbank() {
    r(0, 0, 64, 64, T);
    for (let i = 0; i < 14; i++) r((i * 19) % 60, (i * 13) % 62, 2, 1, J);
    r(0, 44, 64, 20, SNOW);
    r(0, 44, 64, 2, SNOW_HI);
    at(32, 46, () => drift(1), false, 1.9);
    at(8, 40, () => sprout(0, 0), false, 1.6);
  },
  'night-post'() {
    r(0, 0, 64, 64, I);
    r(0, 46, 64, 18, V);
    line(J, 1, 0, 34, 64, 34);
    mailbird(32, 52, 'party');
  },
  'seed-packet'() {
    r(0, 0, 64, 64, T);
    box(12, 12, 40, 46, I, 2);
    r(14, 14, 36, 42, C);
    r(14, 14, 36, 3, W);
    for (let i = 0; i < 5; i++) r(16, 20 + i * 6, 32, 1, '#e8d79a');
    r(16, 44, 32, 1, D);
    at(32, 38, () => sprout(0, 0), false, 2.2);
    word('SEED', 32, 18, 1, D, 0, 1);
  },
};

const cache: Record<string, HTMLCanvasElement> = {};

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  cache[id] ??= layer(64, 64, () => {
    if (id.startsWith('plot-')) plotTile(Number(id.slice(5)) - 1);
    else if (crops[id]) crops[id]();
    else {
      // The anchor: the title composition, cut square.
      r(0, 0, 64, 64, '#2b2b63');
      r(0, 26, 64, 38, '#4d86b2');
      r(0, 44, 64, 20, '#a8c8dd');
      at(12, 56, () => walker(0, 0, false), false, 0.9);
      at(50, 58, () => walker(0, 0, true), false, 0.9);
      r(8, 34, 48, 2, W);
      text('SNOWBANK', 4, 8, 1, W, 1, 1);
      r(6, 19, 52, 12, P);
      r(6, 19, 52, 2, S);
      word('PLAY', 32, 21, 1, W, 1, 1);
    }
  });
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cache[id], 0, 0, 64, 64, 0, 0, size, size);
  ctx.restore();
}
