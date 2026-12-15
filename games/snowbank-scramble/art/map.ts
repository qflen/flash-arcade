import { A, C, H, I, J, L, STAGE_H, STAGE_W, T, W, WOOD, WOOD_DEEP, Y,
  box, d, e, line, p, r, rng } from './pen';
import { measure, text } from './letters';
import { plots, worlds } from '../sim/plots';
import { sprout } from './garden';

/** Eight numbered seed stakes per band, three bands, one per world. */
export const stake = (index: number) => ({
  x: 76 + (index % 8) * 57,
  y: 82 + (index >> 3) * 96 + ((index % 8) % 2 ? 5 : -3),
});

const tints = [
  ['#2f6b52', '#356f55', '#4f9a70'],
  ['#2f5d76', '#2f5d76', '#4d8fa6'],
  ['#3f3f70', '#3a3a68', '#5b5b96'],
];

function hedge(y: number, tint: string[]) {
  for (let x = -6; x < STAGE_W + 6; x += 7) {
    e(x, y + 4, 9, 7, tint[1]);
    e(x, y + 1, 7, 5, tint[0]);
    if ((x / 7) % 3 === 0) { e(x, y - 1, 4, 2, tint[2]); d(x, y - 3, W); }
  }
}

export function plotMap(focus: number, unlocked: boolean[], best: number[]) {
  r(0, 0, STAGE_W, STAGE_H, T);
  for (let i = 0; i < 90; i++) r(rng(STAGE_W), rng(STAGE_H), 2 + rng(3), 1, J);
  worlds.forEach((_, world) => {
    const base = 38 + world * 96;
    r(0, base, STAGE_W, 92, tints[world][1]);
    for (let y = 6; y < 92; y += 9) for (let x = 0; x < STAGE_W; x += 6) if ((x + y) % 9 < 3) r(x, base + y, 2, 1, tints[world][0]);
    hedge(base, tints[world]);
    hedge(base + 88, tints[world]);
    for (let n = world * 8; n < world * 8 + 8; n++) {
      const { x, y } = stake(n);
      const next = n + 1 < world * 8 + 8 ? stake(n + 1) : null;
      if (next) {
        line('#c2c07a', 1, x, y + 9, next.x, next.y + 9);
        for (let k = 8; k < 50; k += 10) d(x + ((next.x - x) * k) / 50, y + 9 + ((next.y - y) * k) / 50, '#e6e3a2');
      }
    }
  });
  for (let n = 0; n < plots.length; n++) {
    const { x, y } = stake(n);
    const world = plots[n].world;
    // A paper label nailed to a stake: the plank below it is the stake itself.
    r(x - 2, y + 10, 4, 8, WOOD_DEEP);
    r(x - 1, y + 10, 2, 7, WOOD);
    box(x - 12, y - 11, 25, 24, I, 2);
    r(x - 10, y - 9, 21, 19, ['#eef6fa', '#d8e8f2', '#ccd7ea'][world]);
    r(x - 10, y - 9, 21, 2, W);
    text(String(n + 1).padStart(2, '0'), x - 10, y - 7, 1, unlocked[n] ? I : '#8d9aab');
    if (unlocked[n]) for (let k = 0; k < 3; k++) tinyStar(x - 5 + k * 5, y + 6, best[n] > k);
    else {
      r(x - 10, y - 3, 21, 13, '#c2cedd');
      r(x - 10, y + 8, 21, 2, '#aab7c9');
      lockSmall(x, y + 3);
    }
    if (n === focus) { gleamC(x - 11, y - 9); gleamC(x + 10, y + 9); sprout(x, y - 22); }
  }
}
function gleamC(x: number, y: number) { r(x - 3, y, 7, 1, Y); r(x, y - 3, 1, 7, Y); d(x, y, C); }

function lockSmall(x: number, y: number) {
  for (let i = -2; i <= 2; i++) r(x + i, y - 4 - Math.round(Math.sqrt(Math.max(0, 4 - i * i))), 1, 2, I);
  r(x - 3, y - 3, 7, 5, I);
  r(x - 2, y - 2, 5, 3, A);
  r(x - 2, y - 2, 5, 1, L);
  d(x, y - 1, I);
}

function tinyStar(x: number, y: number, full: boolean) {
  p(I, x, y - 3, x + 1, y - 1, x + 3, y - 1, x + 2, y + 1, x + 3, y + 3, x, y + 2, x - 3, y + 3, x - 2, y + 1, x - 3, y - 1);
  p(full ? Y : '#8f9bb0', x, y - 2, x + 1, y - 1, x + 2, y - 1, x + 1, y + 1, x + 2, y + 2, x, y + 1, x - 2, y + 2, x - 1, y + 1, x - 2, y - 1);
}


export function lock(x: number, y: number) {
  for (let i = -3; i <= 3; i++) r(x + i, y - 9 - Math.round(Math.sqrt(Math.max(0, 10 - i * i))), 1, 4, I);
  r(x - 3, y - 7, 7, 5, A);
  for (let i = -3; i <= 3; i++) r(x + i, y - 9 - Math.round(Math.sqrt(Math.max(0, 10 - i * i))) + 1, 1, 1, L);
  box(x - 6, y - 5, 13, 11, I, 2);
  r(x - 5, y - 4, 11, 9, A);
  r(x - 5, y - 4, 11, 2, L);
  r(x - 1, y, 3, 4, I);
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
