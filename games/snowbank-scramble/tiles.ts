import type { GameTiles } from '../../portal/catalog';
import { A, C, D, H, I, J, L, M, O, P, Q, SNOW_DEEP, SNOW_HI, T, U, V, W, WOOD, WOOD_DEEP, Y,
  at, box, d, e, layer, line, p, r, ring } from './art/pen';
import { measure, text } from './art/letters';
import { drift } from './art/plot';
import { barrow, beanPoles, cloche, crab, grub, lamp, planter, shadow, walker } from './art/sprites';
import { pine, snow, sprout } from './art/garden';
import { mailbird } from './art/post';
import { plots } from './sim/plots';

// Twenty-six icons, each one idea on its own ground colour, filling its square edge to edge.
// They are judged at 58 px on the wall, not at source size.

/** Grounds: one per place in the game, so two tiles never share a wash. */
const grounds = {
  night: ['#211937', '#2b2b63'],
  ice: ['#81c6ed', '#bcf4fc'],
  glass: ['#168186', '#23b8a2'],
  thistle: ['#453466', '#5b4b7a'],
  soil: ['#532742', '#893c48'],
  dusk: ['#345189', '#5c86bf'],
} as const;

type Kind = keyof typeof grounds;

function ground(kind: Kind, bands = true) {
  const [top, low] = grounds[kind];
  r(0, 0, 64, 64, top);
  if (!bands) return;
  r(0, 26, 64, 38, low);
  r(0, 26, 64, 2, top);
  for (let x = 0; x < 64; x += 4) if ((x / 4) % 2) d(x, 26, top);
}

function floorTop(colour: string, lip: string) {
  r(0, 46, 64, 18, colour);
  r(0, 46, 64, 2, lip);
}

const crops: Record<string, () => void> = {
  purl() {
    ground('night');
    floorTop(SNOW_DEEP, SNOW_HI);
    at(32, 54, () => walker(0, 0, false), false, 1.7);
  },
  rusk() {
    ground('ice');
    floorTop('#5c86bf', W);
    at(32, 54, () => walker(0, 0, true), false, 1.7);
  },
  both() {
    ground('dusk');
    floorTop(SNOW_DEEP, SNOW_HI);
    at(18, 52, () => walker(0, 0, false), false, 1.25);
    at(47, 54, () => walker(0, 0, true), false, 1.25);
  },
  crab() {
    ground('soil', false);
    for (let i = 0; i < 10; i++) r((i * 19) % 62, (i * 13) % 62, 3, 1, O);
    shadow(32, 56, 22, 5);
    at(32, 46, () => crab(0, 0), false, 1.55);
  },
  roller() {
    ground('thistle');
    shadow(32, 56, 20, 4);
    at(32, 46, () => grub(0, 0, false), false, 1.55);
  },
  digger() {
    ground('night', false);
    r(0, 38, 64, 26, '#3a3148');
    for (let y = 40; y < 64; y += 4) r(0, y, 64, 1, '#2c2537');
    for (const x of [8, 24, 48, 58]) e(x, 30 + (x % 14), 6, 3, SNOW_DEEP);
    at(30, 40, () => grub(0, 0, true), false, 1.4);
    for (const [x, y] of [[14, 54], [24, 58], [40, 60], [52, 55]]) r(x, y, 3, 2, U);
  },
  'night-post'() {
    ground('night', false);
    r(0, 44, 64, 20, V);
    line(J, 1, 0, 34, 64, 34);
    line(L, 1, 0, 35, 64, 35);
    mailbird(32, 52, 'party');
  },
  snowbank() {
    ground('night', false);
    pine(6, 64, 30, 2); pine(58, 64, 26, 2);
    for (let i = 0; i < 8; i++) d((i * 17) % 60, (i * 23) % 34, L);
    r(0, 42, 64, 22, '#2a3f5e');
    r(0, 42, 64, 2, SNOW_DEEP);
    at(32, 42, () => drift(1), false, 2);
    at(52, 40, () => sprout(0, 0), false, 1.5);
  },
  bulb() {
    ground('soil', false);
    for (let i = 0; i < 10; i++) r((i * 17) % 58, 8 + ((i * 23) % 48), 4, 1, D);
    r(0, 44, 64, 20, D);
    r(0, 44, 64, 2, U);
    // The find the whole game is about, at icon size: gold body, ochre shadow, one leaf.
    e(32, 40, 17, 15, I);
    e(32, 39, 15, 13, O);
    e(31, 37, 13, 11, H);
    e(29, 34, 8, 6, Y);
    ring(32, 47, 15, 6, D); e(32, 47, 13, 4, U);
    line(I, 3, 32, 24, 33, 14, 37, 12); d(33, 16, M); d(36, 13, Q);
    p(M, 34, 18, 44, 12, 46, 18, 36, 22);
    p(J, 36, 18, 42, 15, 44, 18, 37, 20);
    r(24, 33, 4, 3, C); r(22, 40, 3, 2, C);
  },
  cloche() {
    ground('glass');
    floorTop('#0f6b6b', Q);
    at(32, 44, () => cloche(0, 0), false, 1.6);
  },
  'bean-poles'() {
    ground('thistle');
    at(32, 44, () => beanPoles(0, 0), false, 1.6);
  },
  barrow() {
    ground('soil');
    floorTop('#6b3a3a', O);
    at(32, 44, () => barrow(0, 0), false, 1.6);
  },
  planter() {
    ground('soil', false);
    for (let i = 0; i < 8; i++) r((i * 23) % 60, (i * 17) % 60, 5, 1, D);
    at(32, 44, () => planter(0, 0), false, 1.7);
  },
  lamp() {
    ground('night', false);
    for (let i = 0; i < 6; i++) d((i * 13) % 62, (i * 29) % 60, L);
    r(0, 52, 64, 12, '#1b2a4a');
    r(0, 52, 64, 2, '#2b3d5c');
    r(26, 28, 10, 26, I);
    r(27, 28, 8, 25, WOOD);
    r(27, 28, 3, 25, '#9b6449');
    at(26, 22, () => lamp(0, 0), false, 1.6);
  },
  shed() {
    ground('night');
    floorTop(SNOW_DEEP, SNOW_HI);
    // A shed at the end of the belt, lit window and all.
    box(12, 24, 40, 26, I, 2);
    r(14, 26, 36, 22, WOOD); r(14, 26, 36, 3, '#9b6449');
    for (let i = 17; i < 48; i += 7) r(i, 30, 1, 16, WOOD_DEEP);
    p(I, 8, 25, 32, 6, 56, 25);
    p(U, 14, 25, 32, 10, 50, 25);
    r(18, 20, 28, 3, W);
    r(18, 34, 12, 10, I); r(19, 35, 10, 8, Y); r(19, 35, 10, 2, C);
    r(36, 34, 8, 10, D);
    snow(6, 58, 26); snow(40, 60, 26);
  },
  glasshouse() {
    ground('glass');
    p(I, 6, 46, 6, 20, 32, 6, 58, 20, 58, 46);
    p(L, 9, 44, 9, 21, 32, 9, 55, 21, 55, 44);
    for (let i = 16; i <= 48; i += 16) line(A, 1, i, 12, i, 44);
    line(A, 1, 9, 21, 55, 21);
    p(T, 14, 42, 17, 26, 22, 18, 20, 42);
    p(M, 26, 42, 30, 30, 34, 26, 32, 42);
    r(9, 16, 4, 14, W);
    box(2, 44, 60, 4, I, 1); r(3, 45, 58, 2, WOOD);
  },
  gate() {
    ground('thistle');
    r(0, 46, 64, 18, '#4a4266');
    r(0, 46, 64, 2, M);
    r(10, 12, 6, 38, WOOD_DEEP); r(11, 12, 4, 37, WOOD); r(9, 10, 8, 3, W);
    for (let i = 0; i < 3; i++) { const gy = 18 + i * 10; r(16, gy, 34, 5, WOOD); r(16, gy, 34, 2, '#9b6449'); r(16, gy + 4, 34, 1, WOOD_DEEP); }
    line(WOOD_DEEP, 3, 48, 12, 51, 50);
    for (const [tx, ty] of [[56, 60], [8, 62]]) {
      line(M, 1, tx, ty, tx - 1, ty - 9);
      p(T, tx - 1, ty - 14, tx + 3, ty - 10, tx - 1, ty - 6, tx - 5, ty - 10);
      d(tx - 1, ty - 14, Q);
    }
  },
  moon() {
    ground('night', false);
    e(40, 20, 13, 13, C);
    e(39, 19, 11, 11, '#fffce0');
    for (const [a, b, k] of [[7, 3, 3], [4, 8, 2], [9, -2, 2]]) e(40 + a, 20 + b, k, k - 1, C);
    for (let i = 0; i < 10; i++) d((i * 23) % 60, (i * 31) % 40, L);
    pine(14, 64, 40, 2); pine(50, 62, 34, 2); pine(32, 64, 46, 2);
    r(0, 56, 64, 8, SNOW_DEEP);
    r(0, 56, 64, 2, SNOW_HI);
  },
  thistle() {
    ground('thistle', false);
    for (let i = 0; i < 12; i++) d((i * 13) % 62, (i * 29) % 60, L);
    r(0, 50, 64, 14, '#2d2750');
    line(M, 4, 32, 52, 30, 22);
    p(J, 30, 50, 18, 40, 26, 42, 30, 46);
    p(J, 31, 46, 44, 36, 36, 40);
    // One head, big: a spiked globe over a green cup.
    e(32, 22, 13, 14, I); e(32, 21, 12, 13, V); e(31, 19, 10, 11, T);
    e(31, 19, 7, 8, J);
    for (let k = 0; k < 7; k++) { const a = -1.6 + k * 0.52; d(32 + Math.round(Math.cos(a) * 12), 21 + Math.round(Math.sin(a) * 13), Q); }
    p(C, 30, 16, 33, 12, 35, 16, 33, 20);
    e(32, 34, 9, 4, I); e(32, 33, 8, 3, M); e(32, 33, 6, 2, Q);
    for (let i = 0; i < 5; i++) r((i * 19) % 50, 58 + (i % 3), 6, 1, '#201b3c');
  },
  'seed-packet'() {
    ground('soil', false);
    for (let i = 0; i < 8; i++) r((i * 21) % 60, (i * 13) % 62, 6, 1, '#6b3040');
    box(14, 8, 36, 50, I, 2);
    r(16, 10, 32, 46, C);
    r(16, 10, 32, 3, W);
    for (let i = 0; i < 4; i++) r(18, 18 + i * 7, 28, 1, '#e8d79a');
    at(32, 44, () => sprout(0, 0), false, 2.1);
  },
};

/** Plot tiles are full-bleed 3x3 crops of the cell map on that world's ground, at 21 px a cell. */
const bands = [['#2f6b52', '#275c46'], ['#2f5d76', '#26506a'], ['#3f3f70', '#34355e']];
const floors = ['#b3c9e2', '#a3c6da', '#b8b6cf'];

function plotTile(level: number) {
  const cells = plots[level].cells, band = bands[plots[level].world], floor = floors[plots[level].world];
  r(0, 0, 64, 64, band[0]);
  for (let y = 0; y < 64; y += 9) for (let x = 0; x < 64; x += 9) if ((x + y) % 27 < 9) r(x, y, 4, 1, band[1]);
  // The busiest 3 x 3 window: nine chunky cells the eye can read at 58 px.
  const weight = (c: string) => ('#tcwxg'.includes(c) ? 3 : c === 's' ? 1 : 0);
  let bestX = 0, bestY = 0, best = -1;
  for (let y = 0; y + 3 <= 10; y++) for (let x = 0; x + 3 <= 15; x++) {
    let n = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) n += weight(cells[(y + j) * 15 + x + i]);
    if (n > best) { best = n; bestX = x; bestY = y; }
  }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const c = cells[(bestY + j) * 15 + bestX + i];
    const x = i * 21 + 1, y = j * 21 + 1;
    r(x, y, 20, 20, floor);
    r(x, y, 20, 3, SNOW_HI);
    r(x, y, 2, 20, SNOW_HI);
    r(x + 18, y + 3, 2, 17, SNOW_DEEP);
    r(x, y + 17, 20, 3, SNOW_DEEP);
    if (c === '#') {
      r(x + 2, y + 4, 16, 12, U); r(x + 2, y + 4, 16, 4, O); r(x + 2, y + 14, 16, 2, D);
      r(x + 2, y + 8, 16, 1, D);
      for (let k = 0; k < 3; k++) { r(x + 4 + k * 5, y + 1, 3, 4, M); d(x + 5 + k * 5, y, Q); }
    } else if (c === 't') {
      r(x + 9, y + 4, 3, 16, WOOD); r(x + 10, y + 4, 1, 15, '#9b6449');
      for (const [lx, ly] of [[5, 6], [13, 4], [7, 12], [14, 13]]) { e(x + lx, y + ly, 3, 2, T); d(x + lx + 1, y + ly - 1, M); }
    } else if (c === 'c') {
      e(x + 10, y + 11, 8, 9, I); e(x + 10, y + 11, 7, 8, L); e(x + 8, y + 10, 6, 6, A);
      p(M, x + 8, y + 14, x + 10, y + 6, x + 13, y + 14);
      r(x + 3, y + 16, 15, 3, WOOD); r(x + 3, y + 16, 15, 1, '#9b6449');
    } else if (c === 'w') {
      r(x + 3, y + 5, 14, 7, WOOD); r(x + 3, y + 5, 14, 2, '#9b6449');
      ring(x + 9, y + 15, 4, 4, I); ring(x + 9, y + 15, 3, 3, U); d(x + 9, y + 15, H);
      line(I, 2, x + 16, y + 7, x + 20, y + 3);
    } else if (c === 's') {
      e(x + 10, y + 12, 9, 6, A); e(x + 10, y + 11, 8, 6, L); e(x + 10, y + 9, 6, 4, W);
      r(x + 4, y + 16, 4, 1, A); r(x + 14, y + 16, 4, 1, A);
    } else if ('<>'.includes(c)) {
      ring(x + 10, y + 11, 7, 7, D); e(x + 10, y + 11, 6, 6, O); e(x + 10, y + 10, 5, 4, H);
      r(x + 6, y + 9, 3, 3, I); r(x + 13, y + 10, 2, 3, W); d(x + 3, y + 15, U);
    } else if (c === 'x') {
      ring(x + 10, y + 11, 7, 6, V); e(x + 10, y + 11, 6, 5, P);
      r(x + 6, y + 9, 3, 3, W); r(x + 12, y + 9, 3, 3, W); d(x + 7, y + 10, I); d(x + 13, y + 10, I);
      ring(x + 3, y + 14, 3, 3, V); ring(x + 17, y + 14, 3, 3, V); d(x + 2, y + 13, P); d(x + 18, y + 13, P);
    } else if (c === 'g') {
      e(x + 10, y + 12, 7, 6, D); e(x + 10, y + 11, 6, 5, U); r(x + 7, y + 9, 4, 3, H); d(x + 6, y + 7, D);
    } else if ((i + j) % 2) r(x + 4, y + 9, 12, 1, SNOW_DEEP);
  }
  void best; void floors;
}

const chosen = [1, 9, 14, 17];

export const tiles: GameTiles['tiles'] = [
  ...chosen.map(n => ({
    id: `plot-${n}`,
    label: `Plot ${n}: ${plots[n - 1].name}`,
    params: { level: String(n) },
  })),
  { id: 'purl', label: 'Purl', params: { level: '1' } },
  { id: 'rusk', label: 'Rusk', params: { level: '2' } },
  { id: 'both', label: 'Both moles', params: { level: '1' } },
  { id: 'crab', label: 'The crab', params: { level: '6' } },
  { id: 'roller', label: 'The roller', params: { level: '2' } },
  { id: 'digger', label: 'The digger', params: { level: '9' } },
  { id: 'snowbank', label: 'Raised bank', params: { level: '4' } },
  { id: 'bulb', label: 'Buried bulb', params: { level: '1' } },
  { id: 'cloche', label: 'Glass cloche', params: { level: '10' } },
  { id: 'bean-poles', label: 'Bean poles', params: { level: '20' } },
  { id: 'barrow', label: 'Wheelbarrow', params: { level: '8' } },
  { id: 'planter', label: 'Raised bed', params: { level: '5' } },
  { id: 'lamp', label: 'Fence lamp', params: { level: '21' } },
  { id: 'shed', label: 'The shed', params: { level: '1' } },
  { id: 'glasshouse', label: 'Glass alley house', params: { level: '9' } },
  { id: 'gate', label: 'Thistle gate', params: { level: '17' } },
  { id: 'moon', label: 'Night pines', params: { level: '22' } },
  { id: 'thistle', label: 'Thistles', params: { level: '18' } },
  { id: 'night-post', label: 'The night post', params: { level: '1' } },
  { id: 'seed-packet', label: 'Seed packet', params: { level: '1' } },
];

export const controls: GameTiles['controls'] = {
  players: ['Purl + Space', 'Rusk + Enter'],
  up: 'Up', move: 'Move', down: 'Down',
};

/** The anchor: a poster of the two moles under the wordmark, no button. */
function poster() {
  r(0, 0, 64, 64, '#241d4a');
  r(0, 22, 64, 22, '#343d7c');
  r(0, 40, 64, 24, '#4d86b2');
  for (let i = 0; i < 9; i++) d((i * 27) % 62, (i * 11) % 30, i % 3 ? L : W);
  e(50, 16, 8, 8, C);
  e(49, 15, 6, 6, '#fffce0');
  pine(8, 62, 26, 2);
  pine(56, 62, 22, 2);
  r(0, 48, 64, 16, SNOW_DEEP);
  r(0, 48, 64, 2, SNOW_HI);
  at(20, 50, () => walker(0, 0, false), false, 1.2);
  at(45, 52, () => walker(0, 0, true), false, 1.2);
  snow(0, 62, 24); snow(38, 62, 26);
  // The wordmark, flat and double-height, so it reads at anchor size and never clips.
  const len = measure('SNOWBANK', 1, 2);
  text('SNOWBANK', Math.round(32 - len / 2), 5, 1, [C, C, Y, Y, H, H, H], 1, 0, 2);
  r(Math.round(32 - len / 2), 14, len, 1, I);
}

const cache: Record<string, HTMLCanvasElement> = {};

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  cache[id] ??= layer(64, 64, () => {
    if (id.startsWith('plot-')) plotTile(Number(id.slice(5)) - 1);
    else if (id === 'main') poster();
    else (crops[id] ?? poster)();
  });
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cache[id], 0, 0, 64, 64, 0, 0, size, size);
  ctx.restore();
}
