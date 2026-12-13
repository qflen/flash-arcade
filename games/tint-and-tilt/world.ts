/**
 * The art-school storeroom: wallpaper, window and moon, shelves of paint tins,
 * the radiator, the enamel tray and its tiles, wooden buttons, paper notes and
 * the big pixel logo. All pixel art on the 400x300 grid.
 */
import { BLUE, GREEN, MUD, ORANGE, PURPLE, RED, STONE, YELLOW } from './logic';
import { CREAM, ENAMEL, INK, NIGHT, RAMP, WALL, WOOD, bitmap, box, checker, dither, layer, px, rng, type Ctx } from './pal';
import { ptext, textW } from './font';
import { drawMarks } from './sprites';

export const CELL = 24;

// ---------- room ----------

/** Wallpaper: flat blue with a stamped paint-drop motif, dithered darker at the ceiling, a dado rail and panelling below. */
export function wallpaper(g: Ctx, w: number, h: number): void {
  px(g, 0, 0, WALL[1], w, h);
  dither(g, 0, 0, w, 28, WALL[0], WALL[1], (_i, j) => j / 28);
  for (let y = 6, row = 0; y < 196; y += 15, row++) {
    for (let x = row % 2 ? 10 : 1; x < w; x += 18) {
      px(g, x + 1, y, WALL[2]);
      px(g, x, y + 1, WALL[2], 3, 2);
      px(g, x + 1, y + 3, WALL[0]);
    }
  }
  px(g, 0, 200, INK, w, 4);
  px(g, 0, 201, WOOD[2], w, 1);
  px(g, 0, 202, WOOD[1], w, 1);
  px(g, 0, 204, WALL[0], w, h - 204);
  for (let x = 6; x < w; x += 22) {
    px(g, x, 206, INK, 1, h - 206);
    px(g, x + 1, 206, WALL[1], 1, h - 206);
  }
}

export function windowMoon(g: Ctx, x: number, y: number, w: number, h: number, moonX: number): void {
  px(g, x - 3, y - 3, INK, w + 6, h + 6);
  px(g, x - 2, y - 2, WOOD[1], w + 4, h + 4);
  px(g, x - 2, y - 2, WOOD[2], w + 4, 1);
  px(g, x - 2, y - 2, WOOD[2], 1, h + 4);
  px(g, x - 1, y - 1, INK, w + 2, h + 2);
  dither(g, x, y, w, h, NIGHT[0], NIGHT[1], (_i, j) => (j / h) * 0.9);
  const r = rng(41);
  for (let i = 0; i < 9; i++) px(g, x + 2 + Math.floor(r() * (w - 4)), y + 2 + Math.floor(r() * (h - 6)), i % 3 ? '#5fa0ff' : '#c0e0ff');
  // moon: hand-shaded disc with two craters
  const mx = x + Math.min(w - 10, Math.max(9, moonX));
  const my = y + 12;
  for (let j = -6; j <= 6; j++) {
    for (let i = -6; i <= 6; i++) {
      const d = i * i + j * j;
      if (d > 40) continue;
      if (mx + i < x || mx + i >= x + w) continue;
      px(g, mx + i, my + j, d > 30 ? '#8a8a96' : i + j < -3 ? '#fff4a0' : '#e8e0b0');
    }
  }
  if (mx + 2 < x + w) px(g, mx + 1, my + 1, '#c0b890', 2, 2);
  px(g, mx - 3, my - 1, '#c0b890');
  // mullions
  px(g, x + (w >> 1) - 1, y, WOOD[1], 2, h);
  px(g, x, y + (h >> 1) - 1, WOOD[1], w, 2);
  px(g, x + (w >> 1) - 1, y, WOOD[2], 1, h);
  // sill
  px(g, x - 6, y + h + 2, INK, w + 12, 5);
  px(g, x - 5, y + h + 3, WOOD[3], w + 10, 1);
  px(g, x - 5, y + h + 4, WOOD[2], w + 10, 2);
}

export function shelf(g: Ctx, x: number, y: number, w: number): void {
  px(g, x, y, INK, w, 6);
  px(g, x + 1, y + 1, WOOD[3], w - 2, 1);
  px(g, x + 1, y + 2, WOOD[2], w - 2, 3);
  px(g, x + 1, y + 4, WOOD[1], w - 2, 1);
  for (const bx of [x + 5, x + w - 9]) {
    px(g, bx, y + 6, INK, 4, 7);
    px(g, bx + 1, y + 6, WOOD[0], 2, 6);
    px(g, bx + 3, y + 12, INK, 1, 1);
  }
}

/** A paint tin. `open` shows the paint surface and a dribble down the side. */
export function tin(g: Ctx, x: number, y: number, w: number, h: number, color: number, o: { lid?: boolean; label?: boolean; dusty?: boolean } = {}): void {
  const R = o.dusty ? RAMP[STONE] : RAMP[color];
  const metal = o.dusty ? ['#5a5a66', '#8a8a96', '#aab8c6'] : [ENAMEL[0], ENAMEL[1], ENAMEL[2]];
  px(g, x - 1, y - 1, INK, w + 2, h + 2);
  px(g, x, y, metal[1], w, h);
  px(g, x, y, metal[2], 1, h);
  px(g, x + w - 2, y, metal[0], 2, h);
  px(g, x + 1, y + 3, R[1], w - 3, h - 6);
  px(g, x + 1, y + 3, R[2], w - 3, 1);
  px(g, x + 1, y + h - 4, R[0], w - 3, 1);
  px(g, x + 2, y + 4, R[3], 1, 2);
  if (o.lid !== false) {
    px(g, x - 2, y - 3, INK, w + 4, 3);
    px(g, x - 1, y - 2, metal[2], w + 2, 1);
  } else {
    px(g, x, y, R[1], w, 2);
    px(g, x, y, R[2], w - 2, 1);
    px(g, x + w - 3, y + 2, R[1], 1, 3);
    px(g, x + w - 3, y + 5, R[0], 1, 1);
  }
  if (o.label !== false && w >= 10) {
    px(g, x + 2, y + (h >> 1) - 2, CREAM, w - 5, 5);
    px(g, x + 3, y + (h >> 1), INK, w - 7, 1);
  }
}

export function brushJar(g: Ctx, x: number, y: number): void {
  for (const [bx, len, c] of [[3, 20, RED], [6, 25, BLUE], [9, 18, YELLOW]] as const) {
    px(g, x + bx, y - len + 6, INK, 2, len);
    px(g, x + bx - 1, y - len + 3, INK, 4, 5);
    px(g, x + bx, y - len + 4, RAMP[c][2], 2, 3);
    px(g, x + bx, y - len + 7, WOOD[2], 1, len - 8);
  }
  box(g, x, y, 14, 18, ENAMEL[1]);
  px(g, x + 1, y + 7, '#5a6a7a', 12, 10);
  px(g, x + 1, y + 7, '#6f8296', 12, 1);
  px(g, x + 2, y + 1, '#ffffff', 1, 14);
  // pebbles in the jar
  px(g, x + 3, y + 13, RAMP[STONE][2], 3, 2);
  px(g, x + 8, y + 14, RAMP[STONE][3], 3, 2);
}

/** Cast-iron radiator; `dial` turns a quarter each time you undo. */
export function radiator(g: Ctx, x: number, y: number, fins: number, dial: number): void {
  const h = 40;
  for (let i = 0; i < fins; i++) {
    const fx = x + i * 8;
    px(g, fx, y, INK, 7, h);
    px(g, fx + 1, y + 1, '#c0c0c8', 5, h - 2);
    px(g, fx + 1, y + 1, '#e8eef0', 1, h - 2);
    px(g, fx + 5, y + 1, '#8a8a96', 1, h - 2);
    px(g, fx + 2, y - 1, INK, 3, 1);
  }
  px(g, x - 2, y + 5, INK, fins * 8 + 3, 3);
  px(g, x - 2, y + h - 8, INK, fins * 8 + 3, 3);
  // valve and dial
  const dx = x + fins * 8;
  px(g, dx, y + h - 12, INK, 7, 7);
  px(g, dx + 1, y + h - 11, '#c8323d', 5, 5);
  px(g, dx + 1, y + h - 11, '#f2645a', 2, 1);
  const tick = [[2, 0], [4, 2], [2, 4], [0, 2]][dial & 3];
  px(g, dx + 1 + tick[0], y + h - 11 + tick[1], CREAM);
  px(g, x + 2, y + h, INK, 3, 2);
  px(g, x + fins * 8 - 5, y + h, INK, 3, 2);
}

/** The house spider; `drop` 0..1 how far down its thread it has come. */
export function spider(g: Ctx, x: number, top: number, drop: number, t: number): void {
  if (drop <= 0) return;
  const y = top + Math.round(drop * 46);
  px(g, x, top, '#8a9aaa', 1, y - top);
  const leg = Math.floor(t * 6) % 2;
  for (const s of [-1, 1]) {
    px(g, x + s * 3, y + 1 + leg, INK);
    px(g, x + s * 4, y + 2 + (1 - leg), INK, 1, 2);
    px(g, x + s * 3, y + 4, INK);
    px(g, x + s * 4, y + 5 + leg, INK);
  }
  px(g, x - 2, y + 1, INK, 5, 5);
  px(g, x - 1, y, INK, 3, 1);
  px(g, x - 1, y + 2, '#3a3046', 3, 3);
  px(g, x - 1, y + 2, '#ffffff');
  px(g, x + 1, y + 2, '#ffffff');
}

/** Bottom wooden plank (table top or HUD shelf). */
export function plank(g: Ctx, y: number, w: number, h: number): void {
  px(g, 0, y, INK, w, h);
  px(g, 0, y + 1, WOOD[3], w, 1);
  px(g, 0, y + 2, WOOD[2], w, h - 2);
  px(g, 0, y + 2, WOOD[3], w, 1);
  const r = rng(77);
  for (let x = 0; x < w; x += 3 + Math.floor(r() * 18)) {
    const yy = y + 4 + Math.floor(r() * (h - 6));
    px(g, x, yy, WOOD[1], 3 + Math.floor(r() * 10), 1);
  }
  for (let x = 97; x < w; x += 131) px(g, x, y + 2, WOOD[1], 1, h - 2);
}

// ---------- the tray ----------

/** Tray body around a board of `w` x `h` pixels at (x, y): wooden rim, rivets, drop shadow, paint stains. */
export function trayFrame(g: Ctx, x: number, y: number, w: number, h: number): void {
  checker(g, x - 3, y + h + 5, w + 10, 4, INK);
  checker(g, x + w + 5, y + 1, 4, h + 8, INK);
  px(g, x - 5, y - 5, INK, w + 10, h + 10);
  px(g, x - 4, y - 4, WOOD[2], w + 8, h + 8);
  px(g, x - 4, y - 4, WOOD[3], w + 8, 1);
  px(g, x - 4, y - 4, WOOD[3], 1, h + 8);
  px(g, x - 4, y + h + 3, WOOD[0], w + 8, 1);
  px(g, x + w + 3, y - 4, WOOD[0], 1, h + 8);
  px(g, x - 1, y - 1, INK, w + 2, h + 2);
  const rivets: Array<[number, number]> = [[x - 3, y - 3], [x + w + 1, y - 3], [x - 3, y + h + 1], [x + w + 1, y + h + 1], [x + (w >> 1), y - 3], [x + (w >> 1), y + h + 1]];
  for (const [rx, ry] of rivets) {
    px(g, rx, ry, '#e8eef0');
    px(g, rx + 1, ry + 1, WOOD[0]);
  }
  // dried drips down the front edge, each one its own length
  const drips: Array<[number, number, number]> = [[0.18, RED, 5], [0.31, YELLOW, 3], [0.74, BLUE, 6], [0.83, GREEN, 2]];
  for (const [f, c, len] of drips) {
    const dx = x + Math.round(w * f);
    px(g, dx, y + h + 2, RAMP[c][1], 2, 2);
    px(g, dx, y + h + 4, RAMP[c][1], 1, len);
    px(g, dx + 1, y + h + 4, RAMP[c][0], 1, len - 1);
    px(g, dx, y + h + 4 + len, RAMP[c][0], 2, 1);
  }
}

type Tiles = { w: number; h: number; tiles: number[]; gate: number[] };

const isWall = (b: Tiles, x: number, y: number) => x < 0 || y < 0 || x >= b.w || y >= b.h || b.tiles[y * b.w + x] === 2 || b.tiles[y * b.w + x] === 0;

/** Enamel floor cell: clean, with corner pegs, rare chips and wall shadows falling down-right. */
export function floorCell(g: Ctx, b: Tiles, cx: number, cy: number, x: number, y: number): void {
  px(g, x, y, ENAMEL[2], CELL, CELL);
  if (isWall(b, cx, cy - 1)) {
    px(g, x, y, ENAMEL[1], CELL, 2);
    px(g, x, y + 2, ENAMEL[1], CELL, 1);
    checker(g, x, y + 3, CELL, 1, ENAMEL[1]);
  }
  if (isWall(b, cx - 1, cy)) {
    px(g, x, y, ENAMEL[1], 2, CELL);
    checker(g, x + 2, y, 1, CELL, ENAMEL[1]);
  }
  px(g, x + CELL - 1, y + CELL - 1, ENAMEL[1]);
  const r = rng(cx * 97 + cy * 31 + 5);
  if (r() < 0.22) {
    const ix = 5 + Math.floor(r() * 13);
    const iy = 5 + Math.floor(r() * 13);
    px(g, x + ix, y + iy, ENAMEL[0], 2, 1);
    px(g, x + ix + 1, y + iy + 1, ENAMEL[1]);
    px(g, x + ix - 1, y + iy, ENAMEL[1]);
  }
}

/** A stacked wooden block with grain and nail heads. Grain runs one way or the other per block. */
export function wallCell(g: Ctx, cx: number, cy: number, x: number, y: number): void {
  px(g, x, y, INK, CELL, CELL);
  px(g, x + 1, y + 1, WOOD[1], CELL - 2, CELL - 2);
  px(g, x + 1, y + 1, WOOD[2], CELL - 2, 2);
  px(g, x + 1, y + 1, WOOD[2], 2, CELL - 2);
  px(g, x + 1, y + 1, WOOD[3], CELL - 3, 1);
  px(g, x + 1, y + 1, WOOD[3], 1, CELL - 4);
  px(g, x + CELL - 3, y + 3, WOOD[0], 2, CELL - 4);
  px(g, x + 3, y + CELL - 3, WOOD[0], CELL - 4, 2);
  const r = rng(cx * 131 + cy * 17 + 3);
  const across = (cx + cy) % 2 === 0;
  for (let k = 0; k < 3; k++) {
    const a = 5 + k * 5 + Math.floor(r() * 2);
    const s = 4 + Math.floor(r() * 6);
    const l = 5 + Math.floor(r() * 9);
    if (across) px(g, x + s, y + a, WOOD[0], l, 1);
    else px(g, x + a, y + s, WOOD[0], 1, l);
  }
  if (r() < 0.35) {
    const kx = x + 7 + Math.floor(r() * 8);
    const ky = y + 7 + Math.floor(r() * 8);
    px(g, kx, ky, WOOD[0], 3, 2);
    px(g, kx + 1, ky, '#3a2418');
  }
  const nails: Array<[number, number]> = across ? [[4, 4], [CELL - 7, CELL - 7]] : [[CELL - 7, 4], [4, CELL - 7]];
  for (const [nx, ny] of nails) {
    px(g, x + nx, y + ny, INK, 2, 2);
    px(g, x + nx, y + ny, '#c0c0c8');
  }
}

export function pitCell(g: Ctx, x: number, y: number): void {
  const rows = [
    '....oooooooooooo....',
    '..ooaaaaaaaaaaaaoo..',
    '.oaabbbbbbbbbbbbaao.',
    '.oabbbbbbbbbbbbbbao.',
    'oabbccccccccccccbbao',
    'oabcccccccccccccccbo',
    'oaccddddddddddddccco',
    'oacdddddddddddddddco',
    'oadddkdkdkdkdkdkdddo',
    'oadddddddddddddddddo',
    'oaddkdkdkdkdkdkdkddo',
    'oadddddddddddddddddo',
    'oaddddddddddddddddd.',
    'oadddddddddddddddddw',
    'oaddddddddddddddddwo',
    '.oaddddddddddddddwo.',
    '.ooddddddddddddddoo.',
    '..ooddddddddddddoo..',
    '...wooooooooooooww..',
    '....wwwwwwwwwwwww...',
  ];
  bitmap(g, rows, x + 2, y + 2, { o: INK, a: ENAMEL[0], b: WALL[0], c: '#141c34', d: INK, k: '#141c34', w: '#ffffff' });
}

/** A pit that swallowed something: a pebble-grey plug set flush, with four rivets. */
export function pluggedCell(g: Ctx, x: number, y: number): void {
  const R = RAMP[STONE];
  px(g, x + 3, y + 3, INK, CELL - 6, CELL - 6);
  px(g, x + 4, y + 4, R[2], CELL - 8, CELL - 8);
  px(g, x + 4, y + 4, R[3], CELL - 8, 1);
  px(g, x + 4, y + 4, R[3], 1, CELL - 8);
  px(g, x + 5, y + CELL - 5, R[1], CELL - 9, 1);
  px(g, x + CELL - 5, y + 5, R[1], 1, CELL - 9);
  for (const [a, b] of [[6, 6], [CELL - 8, 6], [6, CELL - 8], [CELL - 8, CELL - 8]]) px(g, x + a, y + b, R[0]);
  px(g, x + 10, y + 11, R[1], 3, 1);
}

/** A picket gate painted in its colour, with a little plate carrying the colour's marks. */
export function gateCell(g: Ctx, x: number, y: number, color: number): void {
  const R = RAMP[color];
  for (const yy of [7, 15]) {
    px(g, x, y + yy, INK, CELL, 3);
    px(g, x, y + yy + 1, R[0], CELL, 1);
  }
  for (let i = 0; i < 4; i++) {
    const bx = x + 1 + i * 6;
    px(g, bx + 1, y + 1, INK, 2, 1);
    px(g, bx, y + 2, INK, 4, CELL - 3);
    px(g, bx + 1, y + 2, R[2], 2, CELL - 5);
    px(g, bx + 1, y + 2, R[3], 1, CELL - 6);
    px(g, bx + 2, y + CELL - 4, R[1], 1, 1);
  }
  box(g, x + 6, y + 9, 12, 8, CREAM);
  drawMarks(g, color, x + 12, y + 13, R[0]);
}

/** Dotted target ring. `bright` toggles every 30 frames. */
export function ringCell(g: Ctx, x: number, y: number, color: number, bright: boolean, filled: boolean): void {
  const R = RAMP[color];
  const cx = x + 12;
  const cy = y + 12;
  const dots: Array<[number, number]> = [[0, -10], [5, -9], [9, -5], [10, 0], [9, 5], [5, 9], [0, 10], [-5, 9], [-9, 5], [-10, 0], [-9, -5], [-5, -9]];
  for (const [dx, dy] of dots) px(g, cx + dx - 2, cy + dy - 2, INK, 4, 4);
  for (const [dx, dy] of dots) {
    px(g, cx + dx - 1, cy + dy - 1, bright || filled ? R[3] : R[2], 2, 2);
    px(g, cx + dx, cy + dy, bright || filled ? R[2] : R[1]);
  }
  if (!filled) drawMarks(g, color, cx, cy, R[1]);
}

// ---------- UI pieces ----------

/** Wooden HUD button with a tin icon and a keycap. */
export function woodButton(g: Ctx, x: number, y: number, w: number, label: string, key: string, color: number, pressed: boolean): void {
  const h = 17;
  const d = pressed ? 1 : 0;
  px(g, x, y + 2, INK, w, h);
  px(g, x, y + d, INK, w, h);
  px(g, x + 1, y + 1 + d, WOOD[2], w - 2, h - 2);
  px(g, x + 1, y + 1 + d, WOOD[3], w - 2, 1);
  px(g, x + 1, y + h - 2 + d, WOOD[1], w - 2, 1);
  for (let i = 18; i < w - 4; i += 11) px(g, x + i, y + 5 + d + (i % 3), WOOD[1], 4, 1);
  tin(g, x + 4, y + 5 + d, 7, 8, color, { label: false });
  ptext(g, label, x + 15, y + 5 + d, { color: CREAM, shadow: false });
  const kw = textW(key, { tiny: true }) + 4;
  px(g, x + w - kw + 1, y - 5, INK, kw + 1, 9);
  px(g, x + w - kw + 2, y - 4, '#d7dfe6', kw - 1, 6);
  px(g, x + w - kw + 2, y + 2, '#6f8296', kw - 1, 1);
  ptext(g, key, x + w - kw + 3, y - 4, { tiny: true, outline: false, color: INK });
}

/** Pinned paper note with a folded corner. */
export function note(g: Ctx, x: number, y: number, w: number, h: number, pin = RED): void {
  checker(g, x + 2, y + h, w, 2, INK);
  px(g, x - 1, y - 1, INK, w + 2, h + 2);
  px(g, x, y, CREAM, w, h);
  px(g, x, y, '#ffffff', w - 1, 1);
  px(g, x + w - 1, y + 1, '#e8dcc0', 1, h - 1);
  px(g, x + 1, y + h - 1, '#e8dcc0', w - 1, 1);
  // folded corner
  px(g, x + w - 5, y + h - 5, '#e8dcc0', 5, 5);
  for (let i = 0; i < 5; i++) px(g, x + w - 5 + i, y + h - 1 - i, INK, 1, 1 + i > 5 ? 5 : 1);
  px(g, x + w - 4, y + h - 1, WALL[1], 4, 1);
  px(g, x + w - 1, y + h - 4, WALL[1], 1, 3);
  const pr = RAMP[pin];
  const px0 = x + (w >> 1) - 2;
  px(g, px0, y - 3, INK, 5, 5);
  px(g, px0 + 1, y - 2, pr[1], 3, 3);
  px(g, px0 + 1, y - 2, pr[3]);
}

/** Hazard-striped banner strip. */
export function hazard(g: Ctx, x: number, y: number, w: number, h: number, phase: number): void {
  px(g, x, y, INK, w, h);
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const s = ((i + j + phase) >> 3) & 1;
      px(g, x + i, y + j, s ? '#ffd84a' : INK);
    }
  }
}

export function padlock(g: Ctx, x: number, y: number): void {
  bitmap(g, ['..ooo..', '.o...o.', '.o...o.', 'ooooooo', 'oyyyyyo', 'oyyoyyo', 'oyyoyyo', 'oyyyyyo', 'ooooooo'], x, y, { o: INK, y: '#e0a81e' });
  px(g, x + 1, y + 4, '#ffd84a', 2, 1);
  px(g, x + 2, y + 1, '#8a8a96', 3, 1);
}

// ---------- logo ----------

type Glyph = { w: number; rects: Array<[number, number, number, number]> };
const LG: Record<string, Glyph> = {
  T: { w: 19, rects: [[0, 0, 19, 6], [6, 6, 7, 20], [17, 6, 2, 1], [5, 25, 9, 1]] },
  I: { w: 10, rects: [[0, 0, 10, 5], [2, 5, 6, 16], [0, 21, 10, 5]] },
  N: { w: 19, rects: [[0, 0, 6, 26], [13, 0, 6, 26]] },
  L: { w: 16, rects: [[0, 0, 7, 20], [0, 20, 16, 6], [15, 17, 1, 3]] },
};

function glyphCells(ch: string): Set<string> {
  const gl = LG[ch];
  const s = new Set<string>();
  for (const [x, y, w, h] of gl.rects) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) s.add(x + i + ',' + (y + j));
  if (ch === 'N') for (let r = 0; r < 26; r++) for (let k = 0; k < 5; k++) s.add(4 + Math.floor((r * 7) / 25) + k + ',' + r);
  return s;
}

/**
 * The title logo: TINT in a red-to-yellow ramp, TILT in blue-to-purple on a
 * 1-in-8 slope, a 2 px ink outline and a 2 px hard shadow, paint dripping off two
 * letters, and an "&" that is a fresh brush stroke with the brush still in it.
 */
export function buildLogo(): HTMLCanvasElement {
  const W = 230;
  const H = 66;
  const face = new Map<string, string>();
  const warm = ['#fff4a0', '#ffd84a', '#ffd84a', '#f08a24', '#f2645a', '#c8323d', '#7a1f2b'];
  const cool = ['#c0e0ff', '#5fa0ff', '#5fa0ff', '#2f5fd0', '#8a4ad0', '#6a34b0', '#3a1a6a'];
  const put = (x: number, y: number, c: string) => face.set(x + ',' + y, c);
  const pos: number[] = [];
  const word = (s: string, x0: number, y0: number, ramp: string[], slope: boolean, hop: number[]) => {
    let x = x0;
    [...s].forEach((ch, li) => {
      pos.push(x);
      const cells = glyphCells(ch);
      for (const k of cells) {
        const [i, j] = k.split(',').map(Number);
        const gx = x + i;
        const gy = y0 + j + (slope ? Math.floor((gx - x0) / 8) : 0) + hop[li];
        const band = Math.min(6, Math.floor((j / 26) * 6.99));
        let c = ramp[band];
        const left = !cells.has(i - 1 + ',' + j);
        const top = !cells.has(i + ',' + (j - 1));
        if (top && j < 7) c = ramp[0];
        else if (left) c = ramp[Math.max(0, band - 1)];
        if (!cells.has(i + 1 + ',' + j) && band > 1) c = ramp[Math.min(6, band + 1)];
        put(gx, gy, c);
      }
      x += LG[ch].w + 3;
    });
    return x;
  };
  const endTint = word('TINT', 4, 6, warm, false, [0, -1, 0, 1]);
  const tiltX = endTint + 32;
  word('TILT', tiltX, 8, cool, true, [0, 0, -1, 0]);
  // drips: off the first T of TINT and the L of TILT
  const drip = (x: number, y: number, len: number, c: string, tip: string) => {
    for (let j = 0; j < len; j++) {
      put(x, y + j, c);
      if (j < len - 2) put(x + 1, y + j, c);
    }
    put(x - 1, y + len, tip);
    put(x, y + len, tip);
    put(x + 1, y + len, tip);
    put(x, y + len + 1, tip);
  };
  drip(pos[0] + 8, 32, 9, '#c8323d', '#7a1f2b');
  drip(pos[2] + 15, 32, 4, '#c8323d', '#7a1f2b');
  const lx = pos[6] + 10;
  drip(lx, 34 + Math.floor((lx - tiltX) / 8), 10, '#6a34b0', '#3a1a6a');

  const [c, g] = layer(W, H);
  const has = (x: number, y: number) => face.has(x + ',' + y);
  // hard shadow, then 2 px outline
  g.fillStyle = NIGHT[0];
  for (const k of face.keys()) {
    const [x, y] = k.split(',').map(Number);
    g.fillRect(x + 2, y + 2, 3, 3);
  }
  g.fillStyle = INK;
  for (const k of face.keys()) {
    const [x, y] = k.split(',').map(Number);
    g.fillRect(x - 2, y - 2, 5, 5);
  }
  for (const [k, col] of face) {
    const [x, y] = k.split(',').map(Number);
    g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  }
  // specular nicks on a few letters
  for (const [x, y] of [[pos[0] + 2, 7], [pos[1] + 2, 6], [pos[4] + 2, 9], [pos[6] + 2, 11]]) if (has(x, y)) px(g, x, y, '#ffffff', 2, 1);

  // the ampersand: a cream brush stroke, the brush lifting off its tail
  const ax = endTint + 6;
  const ay = 18;
  const amp = ['..oooo....', '.oCCCCo...', 'oCCooCCo..', 'oCCo.oCo..', '.oCCoCCo..', '..oCCCo.oo', '.oCCCCCoCo', 'oCCooCCCCo', 'oCCo.oCCo.', 'oCCooCCCCo', '.oCCCCooCo', '..oooo..o.'];
  bitmap(g, amp.map((r) => r.replace(/o/g, 'k')), ax + 1, ay + 1, { k: NIGHT[0], C: NIGHT[0] });
  bitmap(g, amp, ax, ay, { o: INK, C: CREAM });
  px(g, ax + 1, ay + 2, '#ffffff', 2, 1);
  // brush: bristles at the stroke's tail, ferrule, then a handle rising to the right
  const bx = ax + 9;
  const by = ay + 5;
  px(g, bx - 1, by - 1, INK, 5, 5);
  px(g, bx, by, CREAM, 3, 3);
  px(g, bx + 2, by - 3, INK, 5, 4);
  px(g, bx + 3, by - 2, '#c0c0c8', 3, 2);
  px(g, bx + 3, by - 2, '#ffffff', 1, 1);
  for (let i = 0; i < 18; i++) {
    const hx = bx + 6 + i;
    const hy = by - 4 - Math.floor(i / 2);
    px(g, hx, hy - 1, INK, 1, 4);
    px(g, hx, hy, i > 14 ? '#c8323d' : WOOD[2], 1, 2);
    if (i < 15) px(g, hx, hy, WOOD[3], 1, 1);
  }
  return c;
}

/** Big chunky banner text: the 5x7 font at 3x with a ramp. */
export const WARM = ['#fff4a0', '#ffd84a', '#ffd84a', '#f08a24', '#f2645a', '#c8323d', '#c8323d'];
export const COOL = ['#c0e0ff', '#c0e0ff', '#5fa0ff', '#5fa0ff', '#2f5fd0', '#8a4ad0', '#8a4ad0'];
export const GOLD = ['#fff4a0', '#fff4a0', '#ffd84a', '#ffd84a', '#e0a81e', '#e0a81e', '#8a5a10'];

export const CHAPTER_COLOR = (i: number) => (i < 4 ? RED : i < 9 ? PURPLE : i < 14 ? ORANGE : i < 19 ? BLUE : i < 24 ? GREEN : YELLOW);
export { MUD };
