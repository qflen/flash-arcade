import { A, C, D, I, J, L, M, O, Q, STAGE_H, STAGE_W, U, V, W, Y, at, d, e, line, p, r, ring, rng, fx } from './pen';

// Six bands, one pixel of dither at each join: a Flash linear gradient, not an airbrush.
const skyBands = ['#241d4a', '#2b2b63', '#343d7c', '#3a5793', '#4d86b2', '#7fbccd'];

export function sky(moon: boolean) {
  skyBands.forEach((c, i) => {
    const y = Math.round((i * 232) / skyBands.length), h = Math.round(((i + 1) * 232) / skyBands.length) - y;
    r(0, y, STAGE_W, h, c);
    if (i) for (let x = i % 2; x < STAGE_W; x += 2) d(x, y, skyBands[i - 1]);
  });
  const stars = fx() ? 46 : 26;
  for (let i = 0; i < stars; i++) {
    const x = rng(STAGE_W), y = 6 + rng(120);
    d(x, y, i % 5 ? L : W);
    if (i % 11 === 0) { d(x - 1, y, A); d(x + 1, y, A); d(x, y - 1, A); d(x, y + 1, A); }
  }
  const mx = 496, my = 172;
  if (moon) {
    e(mx, my, 26, 26, C);
    e(mx - 2, my - 2, 23, 23, '#fffce0');
    for (const [a, b, k] of [[15, 7, 5], [8, 16, 3], [18, -4, 3], [-6, -18, 4], [-11, -14, 2], [-12, 17, 4]]) e(mx + a, my + b, k, k - 1, C);
  }
  // Two ridges of pines, near-black against the glow, then the ground.
  for (let depth = 0; depth < 2; depth++) {
    const base = 214 + depth * 26;
    for (let x = -20; x < STAGE_W + 20; x += 26 + rng(20)) pine(x, base, 34 + rng(28), depth === 0 ? 1 : 2);
  }
  r(0, 240, STAGE_W, 26, depth(1));
}

const depth = (n: number) => (n === 1 ? '#123c52' : '#0d2a3a');

export function pine(x: number, y: number, h: number, depth = 1) {
  const [dark, lit, snow] = depth === 1
    ? ['#1c4360', '#27597a', '#4d7d9b']
    : ['#123c52', '#17495f', '#2f6a7c'];
  r(x - 2, y - h + 5, 4, h, dark);
  for (let j = 4; j >= 0; j--) {
    const a = Math.floor((h * (7 + j * 4)) / 100), b = y - h + Math.floor(h * j * 0.14), k = b + Math.floor(h * 0.34);
    p(dark, x, b, x - a, k - 3, x - a - 3, k + 1, x - a + 4, k, x - a + 3, k + 3, x, k, x + 5, k + 2, x + a - 3, k, x + a + 2, k + 1, x + a - 2, k - 4);
    p(lit, x, b, x - a, k, x - 3, k - 6, x - 2, k - 3, x + 2, k - 10, x + 3, k - 4, x + a - 1, k - 3);
    const z = Math.floor(a * 0.7), f = k - Math.floor(h * 0.08);
    p(snow, x, b, x - z, f, x - 2, f - 4, x + 1, f - 2, x + 2, f - 5, x + z - 1, f - 2);
  }
}

/** Cottages on the far bank: two values of brick, one lit window. */
export function house(x: number, y: number, lit = true) {
  at(x, y, () => {
    r(-18, -24, 37, 24, V); r(-16, -22, 30, 22, U);
    for (let i = -20; i < 0; i += 5) r(-16, i, 30, 1, '#6c3144');
    r(6, -44, 7, 18, I); r(7, -43, 4, 16, WOOD_CHIMNEY);
    for (let k = 0; k < 4; k++) e(10 + k * k, -50 - k * 5, 2 + k, 2, '#9fb6c8');
    p(I, -24, -19, 0, -43, 25, -19);
    p(U, -16, -19, 0, -36, 16, -19);
    line(L, 4, -24, -25, -1, -46, 21, -25); line(W, 2, -23, -27, -1, -47, 22, -27);
    r(-14, -17, 10, 12, I); r(-13, -16, 8, 10, lit ? Y : '#3d3c5c'); r(-13, -16, 8, 3, lit ? C : '#4c4a6c');
    r(5, -17, 9, 12, D);
    r(-5, -12, 8, 12, D); d(1, -6, Y);
  });
}
const WOOD_CHIMNEY = '#6b4a4a';

/** Ground: three values of snow and one line of rail. */
export function garden(moon = false, top = 266) {
  sky(moon);
  house(74, top - 6, true); house(430, top - 2, false);
  r(0, top, STAGE_W, STAGE_H - top, '#8fb6cf');
  r(0, top, STAGE_W, 6, W);
  r(0, top + 6, STAGE_W, 3, A);
  for (let x = 0; x < STAGE_W; x += 34) { e(x, top + 10 + rng(6), 26, 6, L); }
  // A split-rail fence along the far bank: two timbers, a post every 46 px, snow on top.
  for (let x = 0; x < STAGE_W + 46; x += 46) {
    for (const ry of [22, 34]) { r(x - 22, top + ry, 45, 3, WOOD_CHIMNEY); r(x - 22, top + ry, 45, 1, '#8a6060'); }
  }
  for (let x = 23; x < STAGE_W; x += 46) {
    r(x - 2, top + 16, 5, 26, '#4f3b46'); r(x - 1, top + 16, 2, 25, '#8a6060');
    r(x - 3, top + 15, 7, 2, W);
  }
  r(0, STAGE_H - 40, STAGE_W, 40, '#a8c8dd');
  r(0, STAGE_H - 40, STAGE_W, 3, L);
}

/** The cursor: a sprouting bulb, the same seedling as the buried finds. */
export function sprout(x: number, y: number, s = 1) {
  at(x, y, () => {
    line(I, 3, -1, -4, -1, 4);
    p(I, 1, 0, -6, -1, -8, -7, -3, -7, 1, -4, 4, -8, 9, -8, 7, -2);
    p(Q, 0, -2, -5, -2, -6, -6, -3, -6);
    p(M, 1, -1, 4, -6, 7, -7, 6, -3);
    r(0, -2, 1, 5, J);
    ring(0, 4, 5, 4, O); e(0, 3, 4, 2, Y); r(-3, 2, 2, 2, C);
  }, false, s);
}

export function snow(x: number, y: number, w: number) {
  const h = Math.floor(w * 0.24);
  for (const [dx, dy, k] of [[0, 0, 1], [-0.6, 0.1, 0.6], [0.65, 0.18, 0.47], [-0.25, -0.42, 0.49]]) {
    const a = x + Math.round(w * dx), b = y + Math.round(h * dy), f = Math.round(w * k), z = Math.round(h * k);
    e(a, b, f, z + 3, A); e(a, b - 1, f, z + 2, L); e(a, b - 2, f, z + 1, W);
  }
}
