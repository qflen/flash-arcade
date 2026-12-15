import type { GameTiles } from '../../portal/catalog';
import { A, C, D, H, I, J, K, L, M, O, Q, SNOW, SNOW_DEEP, SNOW_HI, SNOW_LIT, T, U, V, W,
  WOOD, WOOD_DEEP, Y, at, box, d, e, layer, line, p, r, ring } from './art/pen';
import { measure, text } from './art/letters';
import { drift } from './art/plot';
import { barrow, beanPoles, cloche, crab, grub, lamp, planter, shadow, walker } from './art/sprites';
import { pine, snow, sprout } from './art/garden';
import { mailbird } from './art/post';

// Twenty-four icons, each one idea on its own ground colour, filling its square edge to edge.
// They are judged at 72 px on the wall, not at source size; the last five only appear on wider
// layouts, so the scene crops sit early in the list where every layout shows them.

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
  // The four scene crops: a place on the allotment with something happening on it.
  'crab-burrow'() {
    ground('soil', false);
    r(0, 0, 64, 16, '#2c1b31');
    for (const [x, y] of [[8, 5], [45, 4], [57, 9], [26, 11]]) d(x, y, V);
    // A bed banked up under the cold sky, its crown off centre so it never reads as a target.
    e(30, 44, 33, 20, I);
    e(30, 43, 31, 19, D);
    e(28, 40, 25, 15, U);
    e(25, 35, 14, 9, O);
    for (const [x, y] of [[9, 50], [18, 57], [45, 56], [55, 50], [52, 61], [13, 62]]) r(x, y, 3, 1, D);
    for (const [x, y] of [[44, 40], [50, 44], [39, 46]]) r(x, y, 5, 1, D);
    // The hole: a hard dark cut with a lit lip in front, so it reads as dug.
    e(26, 38, 14, 8, I);
    e(26, 40, 12, 6, K);
    e(27, 47, 12, 3, U);
    e(26, 46, 9, 1, O);
    at(26, 32, () => {
      ring(0, 0, 9, 6, I); ring(0, 0, 8, 5, '#5c3f86'); e(0, -1, 7, 4, '#b04aa4');
      for (const j of [-1, 1]) {
        r(j * 5, -9, 1, 5, I); d(j * 5, -10, W); d(j * 5, -9, I);
        p('#a03a94', j * 8, 1, j * 14, -4, j * 13, 2);
        ring(j * 14, -4, 3, 3, I); e(j * 14, -4, 2, 2, V);
      }
      r(-4, 2, 9, 1, I); d(-2, 2, W); d(2, 2, W);
    }, false, 1.2);
    // Spoil thrown clear of the rim: specks arcing right, then a heap of it.
    for (const [x, y] of [[40, 24], [47, 19], [54, 22], [58, 30], [12, 26], [6, 32]]) d(x, y, O);
    for (const [x, y] of [[44, 15], [57, 25]]) r(x, y, 2, 2, U);
    e(48, 52, 12, 6, I); e(48, 51, 11, 5, U); e(46, 49, 7, 3, O);
    d(43, 55, D); d(53, 56, D);
  },
  'clearing-snow'() {
    ground('ice', false);
    r(0, 0, 64, 30, '#345189');
    r(0, 30, 64, 34, '#5c86bf');
    for (const [x, y] of [[9, 6], [46, 4], [57, 12], [22, 15], [35, 9]]) d(x, y, '#8aa2c6');
    // A long ridge of snow piled from the left, its near end shaved flat by the push.
    p(SNOW_DEEP, 0, 56, 0, 30, 6, 26, 16, 24, 26, 26, 34, 32, 40, 40, 44, 50, 44, 56);
    p(SNOW, 0, 50, 0, 32, 6, 28, 16, 26, 26, 28, 32, 34, 38, 42, 40, 50, 40, 50);
    p(SNOW_LIT, 0, 44, 1, 34, 7, 30, 16, 28, 25, 30, 31, 36, 36, 42, 36, 44);
    p(W, 2, 34, 6, 32, 14, 31, 24, 33, 30, 36, 30, 38);
    r(40, 30, 8, 26, SNOW_HI);
    for (const y of [34, 40, 46, 52]) r(41, y, 6, 1, SNOW_DEEP);
    r(40, 30, 1, 26, W);
    r(47, 30, 2, 26, SNOW);
    r(0, 56, 48, 3, SNOW_LIT);
    r(0, 59, 48, 2, SNOW_DEEP);
    // Powder thrown clear of the face, and the scuffed field it has been shoved along.
    for (const [x, y] of [[50, 26], [55, 20], [58, 34], [52, 40], [61, 46], [56, 48]]) d(x, y, W);
    for (const [x, y] of [[53, 30], [59, 40]]) r(x, y, 2, 1, SNOW_HI);
    line('#4b74ad', 1, 48, 54, 62, 52);
    line('#4b74ad', 1, 44, 60, 62, 58);
  },
  'bed-bulbs'() {
    ground('thistle', false);
    for (let i = 0; i < 12; i++) d((i * 17) % 62, (i * 29) % 30, L);
    r(0, 30, 64, 34, '#2d2750');
    r(0, 30, 64, 2, '#3a3460');
    // A raised bed seen end on: plank rim, soil to the brim, bulbs in it.
    box(4, 24, 56, 12, I, 2);
    r(5, 25, 54, 10, U);
    r(5, 25, 54, 2, '#a04a52');
    for (const [x, y] of [[12, 29], [26, 31], [41, 28], [52, 32]]) r(x, y, 4, 1, D);
    for (const [bx, by, s] of [[17, 30, 1.2], [32, 26, 1.5], [48, 31, 1.1]] as const) {
      at(bx, by, () => {
        e(0, 0, 6, 5, I); e(0, -1, 5, 4, O); e(-1, -2, 4, 3, H); e(-1, -3, 2, 2, Y); d(1, -2, C);
      }, false, s);
      r(bx - 6, by + 3, 12, 2, U);
    }
    // Soil in front of the finds, then the plank face and the snow on its rim.
    r(6, 33, 52, 4, U);
    r(6, 33, 52, 1, O);
    box(3, 36, 58, 22, I, 2);
    r(4, 37, 56, 6, WOOD); r(4, 37, 56, 2, '#9b6449'); r(4, 42, 56, 2, WOOD_DEEP);
    for (const x of [12, 26, 40, 52]) r(x, 38, 1, 5, WOOD_DEEP);
    r(3, 55, 58, 3, WOOD_DEEP);
    r(4, 24, 56, 2, SNOW_HI);
    line(M, 1, 32, 25, 31, 15); r(28, 12, 6, 3, J); d(35, 14, M); d(27, 16, M);
  },
  'gate-moles'() {
    ground('night', false);
    for (let i = 0; i < 10; i++) d((i * 23) % 60, (i * 31) % 34, L);
    r(0, 48, 64, 16, '#1b2a4a');
    r(0, 48, 64, 2, '#2b3d5c');
    // The gate: two snow-capped posts, three rails and one lamp.
    r(38, 10, 7, 40, WOOD_DEEP); r(39, 10, 5, 39, WOOD); r(37, 8, 9, 3, W);
    r(57, 16, 6, 34, WOOD_DEEP); r(58, 16, 4, 33, WOOD); r(56, 14, 8, 3, W);
    for (let i = 0; i < 3; i++) {
      const gy = 16 + i * 10;
      r(43, gy, 16, 5, WOOD); r(43, gy, 16, 2, '#9b6449'); r(43, gy + 4, 16, 1, WOOD_DEEP);
      r(43, gy - 1, 16, 1, SNOW_LIT);
    }
    at(41, 22, () => lamp(0, 0));
    // Both moles in front, heading for it.
    at(14, 50, () => walker(0, 0, false), false, 1.05);
    at(30, 54, () => walker(0, 0, true));
    snow(0, 62, 22); snow(30, 63, 26);
  },
};

export const tiles: GameTiles['tiles'] = [
  { id: 'purl', label: 'Purl', params: { level: '1' } },
  { id: 'rusk', label: 'Rusk', params: { level: '2' } },
  { id: 'crab-burrow', label: 'Crab burrow', params: { level: '6' } },
  { id: 'clearing-snow', label: 'Clearing snow', params: { level: '5' } },
  { id: 'bed-bulbs', label: 'Bulbs in a bed', params: { level: '9' } },
  { id: 'gate-moles', label: 'Moles at the gate', params: { level: '17' } },
  { id: 'roller', label: 'The roller', params: { level: '2' } },
  { id: 'digger', label: 'The digger', params: { level: '9' } },
  { id: 'bulb', label: 'Buried bulb', params: { level: '1' } },
  { id: 'cloche', label: 'Glass cloche', params: { level: '10' } },
  { id: 'bean-poles', label: 'Bean poles', params: { level: '20' } },
  { id: 'barrow', label: 'Wheelbarrow', params: { level: '8' } },
  { id: 'lamp', label: 'Fence lamp', params: { level: '21' } },
  { id: 'shed', label: 'The shed', params: { level: '1' } },
  { id: 'glasshouse', label: 'Glass alley house', params: { level: '9' } },
  { id: 'moon', label: 'Night pines', params: { level: '22' } },
  { id: 'thistle', label: 'Thistles', params: { level: '18' } },
  { id: 'night-post', label: 'The night post', params: { level: '1' } },
  { id: 'seed-packet', label: 'Seed packet', params: { level: '1' } },
  { id: 'crab', label: 'The crab', params: { level: '6' } },
  { id: 'both', label: 'Both moles', params: { level: '1' } },
  { id: 'planter', label: 'Raised bed', params: { level: '5' } },
  { id: 'snowbank', label: 'Raised bank', params: { level: '4' } },
  { id: 'gate', label: 'Thistle gate', params: { level: '17' } },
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
    if (id === 'main') poster();
    else (crops[id] ?? poster)();
  });
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cache[id], 0, 0, 64, 64, 0, 0, size, size);
  ctx.restore();
}
