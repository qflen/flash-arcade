import { A, B, C, D, F, H, I, L, O, SNOW, SNOW_BED, SNOW_DEEP, SNOW_HI, SNOW_LIT, U, W,
  FIELD_X, PITCH, at, d, e, line, r, ring, rng } from './pen';
import { cloche, planter, barrow, beanPoles } from './sprites';
import { cols, plots } from '../sim/plots';
import { sprout } from './garden';

/** Cell centre on the 550 x 400 stage. */
export const X = (i: number) => FIELD_X + 16 + (i % cols) * PITCH;
export const Ypos = (i: number) => 42 + 16 + Math.floor(i / cols) * PITCH;

/** Packed snow: three values, one trench and one broken soil furrow per cell. */
export function allotment(level: number) {
  r(FIELD_X, 42, cols * PITCH, 10 * PITCH, SNOW_BED);
  for (let row = 0; row < 10; row++) {
    const y = 42 + row * PITCH;
    r(FIELD_X, y, cols * PITCH, 1, SNOW_HI);
    for (let i = 0; i < cols; i++) {
      const cx = X(i + row * cols);
      // A packed slab per cell: one step below white, so finds, banks and powder carry the light.
      r(cx - 15, y + 1, 30, 30, SNOW);
      r(cx - 15, y + 1, 30, 2, SNOW_LIT);
      r(cx - 15, y + 1, 2, 30, SNOW_LIT);
      r(cx - 15, y + 28, 30, 3, SNOW_DEEP);
      r(cx + 13, y + 3, 2, 28, SNOW_DEEP);
      r(cx - 13, y + 5, 1, 23, SNOW_LIT);
      const w = 12 + rng(7);
      r(cx - w / 2, y + 11, w, 1, '#8d7b8a');
      r(cx - w / 2 + 1, y + 12, w - 2, 1, SNOW_HI);
      if ((i * 7 + row * 3) % 5 < 2) {
        const k = 5 + rng(6), off = rng(5) - 2;
        r(cx - k / 2 + off, y + 21, k, 1, '#8d7b8a');
        r(cx - k / 2 + 1 + off, y + 22, k - 3, 1, '#a3949c');
        r(cx - k / 2 + 2 + off, y + 23, 2, 1, D);
      } else if ((i + row) % 3 === 0) {
        r(cx - 6, y + 24, 5, 1, SNOW_HI);
        r(cx + 3, y + 17, 3, 1, SNOW_DEEP);
      }
    }
  }
  for (const [i, c] of [...plots[level].cells].entries()) {
    const x = X(i), y = Ypos(i);
    if (c === '#') planter(x, y, (i + level) % 2);
    else if (c === 't') beanPoles(x, y);
    else if (c === 'w') barrow(x, y);
    else if (c === 'c') cloche(x, y);
  }
  // The plot's edge: a shovelled lip so the field reads as enclosed ground.
  r(FIELD_X, 42, cols * PITCH, 2, SNOW_HI);
  r(FIELD_X, 42 + 10 * PITCH - 2, cols * PITCH, 2, SNOW_DEEP);
  r(FIELD_X, 42, 2, 10 * PITCH, SNOW_HI);
  r(FIELD_X + cols * PITCH - 2, 42, 2, 10 * PITCH, SNOW_DEEP);
}

/** A snowbank: 32 px across, four values, a scalloped foot. Grows from the ground up. */
export function drift(variant: number) {
  const lumps = [[-6, 2, 7], [-3, -2, 6], [3, -3 - variant, 7], [7, 1, 6], [1, 3, 8], [-1, -5, 5]];
  for (const [offset, c] of [[2, F], [0, A], [-3, L], [-5, W]] as const)
    for (const [x, y, k] of lumps) e(16 + x, 16 + y + offset, k, k - 3, c);
  // Foot scallops: three blue dents so the mound sits on the ground, not in it.
  for (const x of [4, 10, 17, 24]) { e(x, 28, 4, 2, F); e(x, 29, 3, 1, B); }
  r(6, 5, 4, 1, W);
  r(13, 2, 3, 1, W);
}

export function find(x: number, y: number, wave: number) {
  if (!wave) sprout(x, y);
  else at(x, y, () => {
    ring(0, 2, 5, 6, O);
    e(-1, 2, 3, 4, H); r(-3, 1, 2, 3, C);
    ring(0, -3, 7, 3, D); e(0, -4, 5, 2, U); r(-3, -5, 3, 1, C);
    line(I, 2, -1, -6, 1, -9, 3, -9); d(1, -8, H);
  });
}

/** The dark dibble hole a find sits in, so a tile reads as dug rather than dropped. */
export function dibble(x: number, y: number) {
  e(x, y + 7, 7, 3, SNOW_DEEP);
  e(x, y + 7, 5, 2, '#7f93b4');
  e(x, y + 6, 4, 1, B);
}
