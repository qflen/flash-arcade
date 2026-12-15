import { A, B, C, D, H, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, Y,
  SNOW_DEEP, SNOW_LIT, WOOD, WOOD_DEEP, fx, line, p, r, d, at, e, ring, box } from './pen';

// Contact shadows: one flat value plus one darker step, never a soft ellipse.
export function shadow(x: number, y: number, a = 10, b = 3) {
  e(x, y, a, b, SNOW_DEEP);
  e(x, y, a - 4, b - 1, '#8fa3c2');
}

/** Purl (b) and Rusk: one walker for both, flipped for Rusk. */
export function walker(x: number, y: number, b: boolean) {
  shadow(x, y + 8);
  at(x, y, () => {
    const f = b ? '#a8543f' : '#4b3f70', h = b ? O : '#6f6494', s = b ? R : H, t = b ? S : Y;
    p(I, -6, 0, -12, -1, -10, 2, -12, 5, -7, 5, -4, 3);
    r(-10, 1, 5, 3, s); r(-9, 1, 1, 3, t);
    ring(-4, 8, 4, 2, U); ring(5, 7, 3, 3, U); r(-5, 7, 4, 1, N);
    ring(-1, 3, 8, 5, f); e(2, 4, 4, 2, h);
    ring(-1, 1, 9, 3, s); e(-2, 0, 7, 2, t);
    ring(-1, -4, 9, 7, f); r(-9, -4, 3, 2, h);
    ring(4, -3, 5, 4, I);
    e(2, -3, 3, 3, W); r(3, -5, 2, 5, K); d(3, -5, W);
    e(7, -3, 1, 2, W);
    e(5, 0, 5, 2, N); r(2, 1, 3, 1, D); d(4, 1, W);
    ring(10, -2, 3, 2, P); r(9, -3, 2, 1, W);
    for (let j = 0; j < 2; j++) line(I, 1, 1, 0, -4, 2 * j - 1);
    ring(-6, 5, 4, 3, N); for (let i = -8; i <= -4; i += 2) r(i, 5, 1, 3, W);
    r(-10, 0, 7, 3, s); r(-11, 0, 8, 2, t); r(-10, 0, 2, 1, W); r(-3, 3, 8, 2, t);
    ring(8, 4, 3, 2, N); r(8, 4, 1, 2, W); r(10, 4, 1, 2, W);
    if (b) {
      // Brass goggles over a chestnut head: twin lenses, cream ear flaps.
      box(-10, -14, 18, 9, I, 4); box(-9, -13, 16, 7, M, 3); r(-8, -9, 15, 2, J);
      ring(-8, -5, 3, 5, C); r(-9, -6, 1, 4, H);
      for (const i of [-1, 6]) { ring(i, -11, 4, 4, Y); e(i, -11, 2, 2, B); line(L, 1, i - 2, -10, i, -13); }
    } else {
      // Purl's zigzag bobble hat, a full head taller than Rusk.
      box(-10, -15, 18, 10, I, 4); box(-9, -14, 16, 8, P, 3); r(-6, -13, 6, 2, S);
      box(-12, -9, 21, 5, I, 2); for (let i = -10; i < 6; i += 4) r(i, i < 0 ? -7 : -8, 1, 2, S);
      ring(-7, -16, 5, 5, L); e(-8, -17, 3, 3, W); r(-5, -15, 2, 2, A);
    }
  }, !!b);
}

export function crab(x: number, y: number) {
  shadow(x, y + 8);
  at(x, y, () => {
    for (const j of [-1, 1]) for (let i = 0; i < 2; i++)
      line(I, 2, j * 5, 3 + i * 2, j * (9 - i * 2), 3 + i * 2, j * (10 - i * 2), 6 + i * 2);
    ring(0, 1, 8, 6, V); e(0, -1, 7, 3, '#a03a94');
    for (let b = 0; b < 2; b++) at(0, 0, () => {
      ring(4, -2, 3, 4, W); r(2, -3, 2, 4, I);
      p(I, 1, -4, 8, -9, 7, -4, 2, -2);
      line(I, 3, 5, 1, 9, 1, 10, -3);
      ring(10, -4, 4, 5, '#a03a94'); e(11, -5, 3, 3, V);
      r(10, -9, 2, 4, I); r(9, -7, 1, 2, N);
    }, !!b);
    r(-3, 3, 7, 2, I); d(-2, 3, W); d(2, 3, W);
  });
}

export function grub(x: number, y: number, flip: boolean) {
  shadow(x, y + 7);
  at(x, y, () => {
    for (let i = -7; i < 7; i += 5) ring(i, 6, 2, 2, V);
    ring(-2, -1, 9, 7, D); e(-3, -2, 7, 6, O); e(-4, -4, 5, 4, H);
    for (const i of [-7, -2, 3]) line(U, 1, i, -7, i - 2, -3, i - 2, 2);
    r(-6, -7, 4, 2, Y);
    ring(5, 1, 6, 6, V); e(4, 0, 5, 4, I);
    r(3, 0, 2, 3, Y); r(8, 0, 2, 3, Y);
    line(I, 2, 6, -4, 8, -8, 12, -10, 11, -5, 9, -3); d(10, -7, H);
    r(5, 5, 2, 2, C); r(9, 4, 1, 2, C);
  }, flip);
}

/** Raised planter: plank sides, soil, standing greens. Two variants so a bed row is not a wall. */
export function planter(x: number, y: number, variant = 0) {
  at(x, y, () => {
    shadow(0, 9, 15, 3);
    box(-14, -4, 29, 15, I, 2);
    r(-13, 3, 27, 8, WOOD); r(-13, 3, 27, 2, '#9b6449'); r(-13, 9, 27, 2, WOOD_DEEP);
    for (const i of [-9, 1]) { r(i, 5, 2, 5, WOOD_DEEP); r(i, 5, 1, 4, '#9b6449'); }
    box(-14, -12, 29, 10, I, 3);
    r(-12, -10, 25, 6, U); r(-12, -10, 25, 2, D);
    if (variant === 0) {
      for (let i = 0; i < 5; i++) {
        const gx = -10 + i * 5 + (i % 2);
        line(M, 1, gx, -10, gx + 1, -15); r(gx - 1, -16, 3, 2, J); d(gx + 2, -17, M);
      }
    } else {
      for (const gx of [-8, -1, 6]) {
        line(J, 1, gx, -10, gx - 1, -14);
        e(gx - 2, -15, 3, 2, M); d(gx + 1, -16, Q);
      }
      r(-12, -4, 25, 2, D);
    }
  });
}

/** Glass cloche on a plank base: two glass values, one reflection line. */
export function cloche(x: number, y: number) {
  at(x, y, () => {
    shadow(0, 9, 13, 3);
    box(-13, 6, 27, 6, I, 2); r(-12, 7, 25, 3, WOOD); r(-12, 7, 25, 1, '#9b6449');
    e(0, -2, 11, 12, I);
    e(0, -2, 10, 11, L); e(-2, -3, 9, 9, A);
    p(T, -4, 4, -6, -3, -4, -8, 0, -10, 3, -6, 4, 3);
    p(M, -1, -8, 1, -3, 2, -8, 3, -4, 2, 2);
    e(-1, -3, 3, 2, Q);
    line(W, 2, -6, -4, -4, -8, -1, -9);
    ring(0, -14, 2, 2, I); d(0, -14, A);
  }, false, 1);
}

export function barrow(x: number, y: number) {
  at(x, y, () => {
    shadow(0, 9, 16, 3);
    // Wheel to the left, tray tipped up to the right, two handles.
    ring(-10, 5, 5, 5, I); ring(-10, 5, 4, 4, WOOD); ring(-10, 5, 2, 2, O); d(-10, 5, H);
    line(I, 2, 3, 2, 13, -4); line(WOOD, 1, 4, 1, 12, -3);
    p(I, -6, -6, 12, -9, 12, -1, -6, 3);
    p(WOOD, -5, -5, 11, -8, 11, -2, -5, 2);
    p('#9b6449', -4, -4, 10, -7, 10, -6, -4, -5);
    p(SNOW_LIT, -4, -6, 10, -9, 9, -6, -4, -5);
    p(W, -2, -7, 7, -9, 6, -7, -2, -6);
    p(SNOW_DEEP, -6, 3, 12, -1, 12, 0, -6, 4);
  });
}

/** Bean poles: three sticks in a teepee, leaves cut flat. */
export function beanPoles(x: number, y: number) {
  at(x, y, () => {
    shadow(0, 9, 14, 3);
    for (const side of [-1, 1]) line(I, 3, side * 3, -16, side * 12, 8);
    for (const side of [-1, 1]) line(WOOD, 1, side * 3, -15, side * 11, 8);
    line(I, 3, 0, -19, 0, 8);
    line(WOOD, 1, 0, -18, 0, 8);
    for (const [lx, ly] of [[-7, -6], [4, -11], [-3, -13], [8, -3], [-9, 2], [2, 1]]) {
      e(lx, ly, 3, 2, T); e(lx, ly - 1, 2, 1, M); d(lx + 2, ly - 1, Q);
    }
    box(-10, 7, 21, 5, I, 1); r(-9, 7, 19, 3, U); r(-9, 7, 19, 1, O);
  });
}

/** Fence post: the unit of the frame rails. */
export function post(x: number, y: number) {
  at(x, y, () => {
    box(-6, -8, 13, 18, I, 2); r(-5, -6, 11, 15, WOOD); r(-5, -6, 2, 15, '#9b6449');
    box(-7, -13, 15, 8, I, 2); r(-6, -12, 13, 6, SNOW_LIT); r(-6, -12, 13, 2, W);
    r(-6, 6, 13, 2, WOOD_DEEP);
  });
}

/** Lamp on the fence: four values, one warm core. */
export function lamp(x: number, y: number) {
  at(x, y, () => {
    box(-7, -9, 15, 18, I, 2); r(-6, -6, 13, 12, U); r(-5, -5, 11, 11, H); r(-4, -4, 9, 9, Y); r(-2, -3, 5, 7, C);
    box(-8, -10, 17, 5, I, 2); r(-7, -11, 15, 4, SNOW_LIT); r(-7, -11, 15, 1, W);
    r(-5, 6, 11, 1, O);
    if (fx() > 1) gleamSmall(x, y);
  });
}
function gleamSmall(x: number, y: number) { r(x - 1, y - 12, 1, 2, C); }
