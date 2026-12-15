import { at, c, clip, col, crimp, dot, G, ink, layer, line, oval, path, rect, red, resetSeed, rnd, star, wear } from './pen';
import type { Wall } from '../sim/maze';

/** Where the 12x7 board lands on the 640x480 stage: a 576x336 window at two thirds. */
export const VIEW = { x: 32, y: 50, w: 576, h: 336, s: 576 / 864 };
export const PAD = 8;

/** World units (the simulator's own space) to stage units. */
export const toStage = (wx: number, wy: number): [number, number] => [
  VIEW.x + (wx - 48) * VIEW.s,
  VIEW.y + (wy - 72) * VIEW.s,
];
export const toWorld = (sx: number, sy: number): [number, number] => [
  (sx - VIEW.x) / VIEW.s + 48,
  (sy - VIEW.y) / VIEW.s + 72,
];

/** A strip of sticky tape: two flat inks and a fold. */
function tape(x: number, y: number, s: number, a: number) {
  at(x, y, s, a, () => {
    path('M-9 -8 L9 -8 L9 8 L-9 8Z', '#ffe9a8', '#c49a52', 1);
    path('M9 -8 L9 8 L4 8 L4 -8Z', '#f0d489', null, 0);
    line('M-6 -5 L2 -5', '#fffbe0', 1.2);
  });
}

/** One wall: flat kraft board, a lit top edge, a shaded under edge, one ink line. */
function wall(len: number) {
  rect(-3, -8, len + 6, 16, '#96502a');
  rect(-3, -8, len + 6, 11, '#c07540');
  rect(-3, -8, len + 6, 7, '#dda070');
  line(`M-3 -7 H${len + 3}`, '#ffcf92', 2.4);
  line(`M-3 6 H${len + 3}`, '#6d3016', 2);
  for (let x = 8; x < len - 6; x += 9) line(`M${x} -3 v7`, '#a5501f', 1.2);
  rect(-3, -8, len + 6, 16, null, 0, ink, 1.6);
  rect(-3, -9, len + 6, 2, null, 0, ink, 1);
  for (const end of [-3, len + 1]) {
    rect(end, -8, 2.6, 16, '#8a4620', 0, ink, 1.2);
    line(`M${end + 1.2} -7 v14`, '#d79c6c', 1);
  }
}

function crayon(x: number, y: number, a: number, body: string, tip: string) {
  at(x, y, 1, a, () => {
    rect(-8, 0, 16, 96, body, 3, ink, 1.6);
    path('M-7 2 L-3 -14 Q0 -17 3 -14 L7 2Z', tip, ink, 1.4);
    rect(-8, 12, 16, 6, tip, 0, ink, 0.8);
    rect(-8, 78, 16, 6, tip, 0, ink, 0.8);
    line('M-8 0 v96', ink, 0);
  });
}

function marble(x: number, y: number, r: number, body: string) {
  dot(x, y, r, body, ink, 1.4);
  dot(x - r * 0.3, y - r * 0.3, r * 0.42, '#fffbe8');
}

function chalk(x: number, y: number, k: number, a: number, d: string, colour = '#fff8dc') {
  at(x, y, k, a, () => line(d, colour, 2.4));
}

export function tracks(x: number, y: number, a: number, n: number) {
  at(x, y, 1, a, () => {
    for (let i = 0; i < n; i++)
      for (const k of [-15, 15]) rect(k - 5, i * 7, 10, 4, `rgba(48,38,30,${0.26 * (1 - i / n)})`, 1);
  });
}

export function ping(x: number, y: number, a: number, s: number) {
  at(x, y, s, a, () => {
    path('M-22 -5 L-7 -5 L-10 -18 L0 -7 L7 -16 L6 -5 L23 -13 L10 -1 L15 1 L-12 1 L-6 -1Z', '#ffd21a', '#ff6b13', 1.6);
    star(0, -3, 12, col.white, null, 0, 0.1, 6, 0.4);
    for (let i = 0; i < 6; i++)
      at(0, 0, rnd(0.5, 0.86), rnd(-1.42, 1.42), () => path(`M-1.6 -25 L0 ${-rnd(30, 42)} L2.4 -22Z`, i % 2 ? col.white : '#ffc225'));
  });
}

export function ball(x: number, y: number, a: number, blue: boolean, len = 22) {
  at(x, y, 1, a, () => {
    path(`M0 -3.4 L${-len} 0 L0 3.4Z`, blue ? '#63c6ff' : '#ffc04a');
    path(`M0 -1.8 L${-len * 0.7} 0 L0 1.8Z`, '#ffffffd8');
    dot(0, 0, 5, ink);
    dot(0, 0, 3.8, blue ? col.blue : col.orange, col.white, 1);
  });
}

/** What the toy shelf leaves on the floor: a spare spring, or a drop of oil for the works. */
export function pickup(x: number, y: number, kind: 'spring' | 'oil', bob: number) {
  at(x, y + bob, 1, kind === 'oil' ? -0.17 : 0.18, () => {
    star(0, 0, 15, kind === 'oil' ? '#f0c14e' : '#4fbf74', ink, 1.6, 0.1, 12, 0.9);
    dot(0, 0, 12, kind === 'oil' ? '#e8ae35' : '#3aa35c', null, 0);
    if (kind === 'oil') {
      rect(-4, -5, 8, 9, '#f7efd0', 1, ink, 1.2);
      at(6, -6, 1, -0.85, () => rect(-1, -4, 2, 8, ink, 0.6));
      dot(10, -10, 2.6, '#2e6f8f', ink, 1);
    } else {
      line('M-4.5 8 L4.5 5 L-4.5 2 L4.5 -1 L-4.5 -4 L4.5 -8', ink, 4);
      line('M-4.5 8 L4.5 5 L-4.5 2 L4.5 -1 L-4.5 -4 L4.5 -8', col.white, 1.8);
    }
  });
}

let baked: { key: string; image: HTMLCanvasElement } | null = null;

/**
 * The still arena for one maze, baked at stage scale and reused every frame:
 * a flat woven mat, flat board walls, and a handful of props for scale.
 */
export function arena(seed: number, walls: Wall[]) {
  const key = `${seed}`;
  if (baked?.key === key) return baked.image;
  const image = layer(VIEW.w + PAD * 2, VIEW.h + PAD * 2, () => {
    c.save();
    c.translate(PAD, PAD);
    c.scale(VIEW.s, VIEW.s);
    // the image's top-left pixel is world (48 - PAD/s, 72 - PAD/s), which is where the renderer draws it
    c.translate(-48, -72);
    resetSeed(seed ^ 0x51ed);
    rect(30, 54, 900, 540, '#8fb3a8');
    for (let i = 0; i < 9; i++) rect(30, 54 + i * 60, 900, 30, i % 2 ? '#84a89d' : '#9cbfb2');
    for (let i = 0; i < 9; i++) line(`M30 ${54 + i * 60} H930`, '#6d8f86', 1.6);
    for (let x = 34; x < 930; x += 16) line(`M${x} 56 v536`, '#87a99f', 1);
    for (let y = 56; y < 594; y += 14) line(`M30 ${y} H930`, '#9dbfb2', 1);
    line('M30 54 H930 M30 594 H930 M30 54 V594 M930 54 V594', '#5f8078', 3);

    crayon(28, 120, 0.16, '#f2733c', '#e8d9a8');
    crayon(934, 430, 3.3, '#4f8fd0', '#e8d9a8');
    marble(22, 566, 12, '#6fc0b0');
    marble(40, 540, 8, '#d2664a');
    marble(938, 96, 13, '#a8bf4c');
    chalk(70, 100, 1, 0.22, 'M0 26 L14 -2 L24 28 L-2 6 L30 8Z', '#fff9e2');
    chalk(720, 470, 0.9, -0.3, 'M0 0 L3 18 M6 0 L8 19 M13 0 L15 19 M-3 14 L24 4', '#fff4d0');
    chalk(400, 520, 0.9, -0.2, 'M0 8 L40 -6 M-6 22 L48 6', '#fff4d0');
    tracks(250, 360, 0.09, 7);
    tracks(760, 250, -2.09, 7);

    for (const [x, y, u, z] of walls)
      at(48 + x * 72 + 5, 72 + y * 72 + 8, 1, x === u ? Math.PI / 2 : 0, () =>
        rect(-10, -10, (u - x + z - y) * 72 + 20, 20, '#4a2c1c66', 3),
      );
    for (const [x, y, u, z] of walls)
      at(48 + x * 72, 72 + y * 72, 1, x === u ? Math.PI / 2 : 0, () =>
        wall((u - x + z - y) * 72),
      );
    resetSeed(seed ^ 0x2ba7);
    for (const [x, y, u, z] of walls) {
      const length = (u - x + z - y) * 72;
      at(48 + x * 72, 72 + y * 72, 1, x === u ? Math.PI / 2 : 0, () => {
        for (let d = 30; d < length - 10; d += 62) {
          const n = rnd();
          if (n < 0.34) tape(d + rnd(-8, 8), 0, rnd(0.9, 1.15), rnd(-0.18, 0.18));
          else if (n < 0.46) chalk(d, 0, 0.9, 0, 'M-8 -3 l-4 4 5 4 M-12 1 L12 1', '#ffeecb');
        }
      });
    }
    c.restore();
  });
  baked = { key, image };
  return image;
}

/** The wooden edge of the field window, printed around the mat. */
export function fieldFrame() {
  const x = VIEW.x - PAD;
  const y = VIEW.y - PAD;
  const w = VIEW.w + PAD * 2;
  const h = VIEW.h + PAD * 2;
  rect(x - 3, y - 3, w + 6, h + 6, '#c07d42', 4, ink, 2.4);
  bevelPlate(x - 3, y - 3, w + 6, h + 6);
}

function bevelPlate(x: number, y: number, w: number, h: number) {
  line(`M${x + 2} ${y + 2} H${x + w - 2}`, '#ffd9a2', 2);
  line(`M${x + 2} ${y + 2} V${y + h - 2}`, '#ffd9a2', 2);
  line(`M${x + w - 2} ${y + h - 2} H${x + 2}`, '#7a4520', 2);
  line(`M${x + w - 2} ${y + h - 2} V${y + 2}`, '#7a4520', 2);
  crimp(x + 4, y + h - 5, w - 8, 8);
  void G;
  void oval;
  void red;
  void clip;
  void wear;
}
