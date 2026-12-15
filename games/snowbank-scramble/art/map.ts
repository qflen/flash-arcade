import { A, C, D, H, I, L, M, O, Q, SNOW_LIT, STAGE_W, T, U, W, WOOD, WOOD_DEEP, Y,
  box, d, e, line, p, r, rng } from './pen';
import { measure, text } from './letters';
import { barrow, cloche, lamp, planter } from './sprites';
import { plots, worlds } from '../sim/plots';
import { sprout } from './garden';

// Three drawn allotment belts: hedge, worn path, planting rows, a landmark at the far end.
export const stake = (index: number) => ({
  x: 70 + (index % 8) * 56,
  y: 64 + (index >> 3) * 96 + ((index % 8) % 2 ? 5 : -4),
});

const ground = [
  ['#2f6b52', '#275c46', '#3f7f60'],
  ['#2f5d76', '#26506a', '#407f96'],
  ['#3f3f70', '#34355e', '#575789'],
];

/** A thick hedge across the belt's top edge, snow on its crown. */
function hedge(y: number, tint: string[]) {
  r(0, y + 10, STAGE_W, 3, tint[1]);
  for (let x = -8; x < STAGE_W + 8; x += 11) {
    e(x, y + 8, 13, 7, tint[0]);
    e(x, y + 5, 10, 5, tint[1]);
    e(x, y + 2, 7, 3, tint[2]);
    r(x - 4, y, 9, 1, W);
    if ((x / 11) % 2 < 1) { d(x - 2, y + 3, SNOW_LIT); d(x + 3, y + 2, SNOW_LIT); }
  }
}

/** A worn path: packed earth with a bright centre, so the route reads at a glance. */
function path(y: number, from: number, to: number) {
  for (let x = from; x <= to; x++) {
    const wobble = Math.round(Math.sin(x / 30) * 2);
    r(x, y + wobble, 1, 2, '#8a7350');
    r(x, y + wobble + 2, 1, 2, '#6f5c40');
    if (x % 9 < 5 && (Math.floor(x / 30) + x) % 3) r(x, y + wobble, 1, 1, '#c0a878');
  }
}

/** Raised beds and their seedlings under the path: worked ground, not a colour field. */
function rows(y: number, tint: string[]) {
  for (let k = 0; k < 3; k++) {
    const x = 96 + k * 148 + rng(10), w = 78;
    box(x, y, w, 18, I, 2);
    r(x + 2, y + 2, w - 4, 13, U);
    r(x + 2, y + 2, w - 4, 3, D);
    r(x + 2, y + 2, w - 4, 1, O);
    for (let i = 3; i < w - 7; i += 9) {
      r(x + i + 1, y + 6, 3, 5, tint[1]);
      r(x + i, y + 3, 5, 3, M);
      r(x + i + 1, y + 2, 3, 1, Q);
      d(x + i + 2, y + 1, C);
      if (i % 18 === 3) r(x + i, y + 13, 7, 1, tint[2]);
    }
  }
}

function shed(x: number, y: number) {
  box(x - 15, y - 14, 31, 24, I, 2);
  r(x - 13, y - 12, 27, 20, WOOD); r(x - 13, y - 12, 27, 2, '#9b6449');
  for (let i = -10; i < 12; i += 6) r(x + i, y - 10, 1, 18, WOOD_DEEP);
  p(I, x - 18, y - 13, x, y - 27, x + 17, y - 13);
  p(U, x - 12, y - 13, x, y - 23, x + 12, y - 13);
  r(x - 6, y - 17, 25, 2, W);
  r(x - 4, y - 6, 9, 14, I); r(x - 3, y - 5, 7, 12, D); d(x, y - 1, H);
  r(x + 8, y - 4, 5, 6, I); r(x + 9, y - 3, 3, 4, Y);
  lamp(x - 18, y + 2);
}

function glasshouse(x: number, y: number) {
  p(I, x - 20, y + 8, x - 20, y - 12, x, y - 22, x + 20, y - 12, x + 20, y + 8);
  p(L, x - 18, y + 6, x - 18, y - 11, x, y - 20, x + 18, y - 11, x + 18, y + 6);
  for (let i = -12; i <= 12; i += 12) line(A, 1, x + i, y - 14, x + i, y + 6);
  line(A, 1, x - 18, y - 11, x + 18, y - 11);
  p(T, x - 16, y + 4, x - 14, y - 8, x - 10, y - 14, x - 8, y - 6, x - 9, y + 4);
  for (const i of [-4, 6]) { r(x + i, y - 2, 6, 4, U); r(x + i + 1, y - 4, 3, 2, M); }
  box(x - 21, y + 7, 43, 4, I, 1); r(x - 20, y + 8, 41, 2, WOOD);
  r(x - 18, y - 10, 3, 8, W);
}

/** Thistle run's landmark: a field gate leaning off its post, thistles in the lee. */
function gate(x: number, y: number) {
  r(x - 16, y - 20, 5, 30, WOOD_DEEP);
  r(x - 15, y - 20, 3, 29, WOOD);
  r(x - 17, y - 21, 7, 3, W);
  for (let i = 0; i < 3; i++) {
    const gy = y - 16 + i * 9;
    r(x - 12, gy, 26, 4, WOOD);
    r(x - 12, gy, 26, 1, '#9b6449');
    r(x - 12, gy + 3, 26, 1, WOOD_DEEP);
  }
  line(WOOD_DEEP, 3, x + 12, y - 20, x + 14, y + 8);
  r(x + 12, y - 20, 4, 2, W);
  for (const [tx, ty] of [[x + 22, y + 2], [x - 26, y + 4]]) {
    line(M, 1, tx, ty, tx - 1, ty - 8);
    p(T, tx - 1, ty - 12, tx + 2, ty - 9, tx - 1, ty - 6, tx - 4, ty - 9);
    d(tx - 1, ty - 12, Q);
  }
}

const landmarks = [shed, glasshouse, gate];

/** A paper label nailed to a seed stake: number, three stars, a padlock when it is shut. */
function node(n: number, world: number, open: boolean, best: number) {
  const { x, y } = stake(n);
  r(x - 3, y + 12, 6, 10, WOOD_DEEP);
  r(x - 2, y + 12, 3, 9, WOOD);
  box(x - 15, y - 13, 31, 27, I, 2);
  r(x - 13, y - 11, 27, 23, open ? ['#fff8e0', '#e8f2fa', '#dfe0ee'][world] : '#bfcbd9');
  r(x - 13, y - 11, 27, 2, open ? W : '#d6dee8');
  r(x - 13, y + 10, 27, 2, open ? '#d8c89a' : '#a9b6c6');
  text(String(n + 1).padStart(2, '0'), x - 12, y - 9, 1, open ? I : '#7d8a9b', 0, 1);
  if (open) {
    for (let k = 0; k < 3; k++) star5(x - 8 + k * 6, y + 4, best > k);
    r(x + 5, y - 9, 6, 1, '#c9b98b');
  } else {
    r(x - 10, y - 4, 21, 12, '#aebbcb');
    r(x - 10, y + 6, 21, 2, '#98a5b7');
    for (let i = 0; i < 10; i++) r(x - 9 + (i * 7) % 18, y - 3 + (i * 5) % 10, 2, 1, '#cbd5e2');
    lockSmall(x, y + 2);
  }
}

/** A five pixel star: flat gold or a dull slate. */
function star5(x: number, y: number, full: boolean) {
  const c = full ? Y : '#8d9aab', s = full ? H : '#7c889a';
  p(I, x, y - 2, x + 1, y - 1, x + 2, y - 1, x + 3, y, x + 4, y + 2, x + 2, y + 1, x, y + 2, x - 1, y + 1, x - 2, y + 2, x - 2, y, x - 1, y - 1);
  p(c, x, y - 1, x + 1, y - 1, x + 2, y, x + 3, y + 1, x + 1, y, x, y + 1, x - 1, y, x - 1, y - 1);
  d(x, y, s);
}

/** The lock the map's info strip uses for a shut plot. */
export function lock(x: number, y: number) {
  for (let i = -4; i <= 4; i++) r(x + i, y - 10 - Math.round(Math.sqrt(Math.max(0, 16 - i * i))), 1, 5, I);
  box(x - 8, y - 6, 17, 12, I, 2);
  r(x - 7, y - 5, 15, 10, A);
  r(x - 7, y - 5, 15, 2, L);
  r(x - 2, y - 1, 5, 5, I);
  d(x, y, L);
}

function lockSmall(x: number, y: number) {
  for (let i = -3; i <= 3; i++) r(x + i, y - 6 - Math.round(Math.sqrt(Math.max(0, 9 - i * i))), 1, 3, I);
  box(x - 6, y - 4, 13, 9, I, 1);
  r(x - 5, y - 3, 11, 7, A);
  r(x - 5, y - 3, 11, 1, L);
  r(x - 1, y - 1, 3, 4, I);
  d(x, y, L);
}

export function plotMap(focus: number, unlocked: boolean[], best: number[]) {
  worlds.forEach((_, world) => {
    const y0 = 34 + world * 96, tint = ground[world];
    r(0, y0, STAGE_W, 96, tint[0]);
    for (let y = 10; y < 94; y += 7) for (let x = 0; x < STAGE_W; x += 5) if ((x + y) % 11 < 3) r(x, y0 + y, 2, 1, tint[1]);
    hedge(y0 + 24, tint);
    path(y0 + 66, 46, 496);
    rows(y0 + 76, tint);
    // Landmarks sit at the far end of the belt, clear of the last stake.
    landmarks[world](508, y0 + 58);
    // Small props at the near end keep the belt from being one repeating row.
    if (world === 0) planter(46, y0 + 84);
    if (world === 1) cloche(46, y0 + 82);
    if (world === 2) barrow(48, y0 + 84);
    // The belt's own edge, so the three worlds read as stacked fields and not stripes.
    r(0, y0 + 94, STAGE_W, 2, I);
    r(0, y0 + 94, STAGE_W, 1, tint[2]);
  });
  for (let n = 0; n < plots.length; n++) {
    node(n, plots[n].world, unlocked[n], best[n]);
    if (n === focus) {
      const { x, y } = stake(n);
      r(x - 16, y - 15, 33, 1, Y);
      r(x - 16, y - 15, 1, 29, Y);
      r(x + 16, y - 15, 1, 29, Y);
      r(x - 16, y + 13, 33, 1, Y);
      sprout(x, y - 22);
    }
  }
}

export function mapTitle(focus: number, best: number[], showWorld: number) {
  r(0, 0, STAGE_W, 34, I);
  r(0, 2, STAGE_W, 28, WOOD_DEEP);
  r(0, 2, STAGE_W, 3, WOOD);
  r(0, 28, STAGE_W, 2, I);
  for (let x = 12; x < STAGE_W; x += 22) r(x, 28, 2, 2, H);
  text('ALLOTMENT', 14, 8, 1, C, 1, 1);
  const label = worlds[showWorld].name.toUpperCase();
  const room = 14 + measure('ALLOTMENT') + 14;
  text(label, room, 8, 1, Y, 1, 1);
  if (showWorld > 0) p(Y, room - 10, 14, room - 6, 9, room - 10, 19);
  if (showWorld < worlds.length - 1) p(Y, room + measure(label) + 6, 9, room + measure(label) + 12, 14, room + measure(label) + 6, 19);
  const done = best.filter((v, i) => v > 0 && plots[i].world === showWorld).length;
  text(`${done}/8`, 404, 14, 1, C, 1, 1);
  text(String(focus + 1).padStart(2, '0'), 446, 14, 1, Y, 1, 1);
}
