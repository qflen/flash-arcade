import { at, c, chrome, clip, cream, dot, G, ink, layer, line, oval, path, R, rect, resetSeed, rnd, shade, star, v, wear } from './pen';
import { rug } from './lid';
import type { Wall } from '../sim/maze';

const kraft = ['#ffe6ab', '#e6b072', '#cf8c4c', '#e3a75c', '#b5733d'];

function tape(x: number, y: number, s: number, a: number) {
  at(x, y, s, a, () => {
    path('M-11 -14 l4 2 3 -2 4 2 2 -2 4 2 4 -2 L11 13 l-5 -1 -2 2 -4 -2 -4 2 -2 -2 -4 2Z', v(-14, 28, '#fff0ab9e', '#fff5c2c9', '#fbdf90eb', '#bd844fa1', '#ffde9291'), '#88472177', 0.8);
    line('M-8 -9 L8 -9 M-7 -6 L4 -6 M6 -6 L6 5', '#fffcdfaa', 1.3);
  });
}

function wall(len: number) {
  const edges: [number, number][] = [];
  for (let x = -6; x <= len + 6; x += 4) edges.push([x, rnd(-0.68, 0.68)]);
  const d =
    'M' +
    edges.map(([x, y]) => `${x} ${y - 7}`).join(' L') +
    ' L' +
    edges
      .slice()
      .reverse()
      .map(([x, y]) => `${x} ${7 - y}`)
      .join(' L') +
    'Z';
  path(d, v(-7, 14, ...kraft), '#66381f', 1.6);
  clip(new Path2D(d), () => {
    line(`M-8 -5 H${len + 8}`, '#ffe0a0', 2);
    line(`M-8 -2 H${len + 8} M-8 3 H${len + 8}`, '#96512e', 1.2);
    for (let i = -6; i < len + 6; i += 6) line(`M${i} 2 q3 -8 6 0`, '#8b4b2b', 1.5);
    line(`M-6 4 H${len + 7}`, '#ffc777', 1.3);
    for (let x = 16; x < len - 34; x += rnd(75, 119)) {
      const w = rnd(17, 48);
      path(`M${x} -6 l${w} -.5 l-3 4 4 4 -3 5 -${w - 3} -1 l3 -4 -4 -4Z`, v(-6, 12, '#ffdf94', '#e9b26c', '#cd8c4f'), '#9b6027', 0.7);
    }
    wear(-5, -6, len, 13, len * 0.42);
  });
}

function crayon(x: number, y: number, a: number, col: [string, string, string]) {
  at(x, y, 1, a, () => {
    shade(5, 4, 4, '#19172c99', () => rect(-12, 0, 24, 157, v(0, 157, ...col), 6, ink, 1.5));
    path('M-11 2 L-5 -19 Q0 -23 5 -19 L11 2Z', v(-23, 25, ...col), ink, 1);
    rect(-13, 17, 26, 119, v(17, 136, ...col), 2, ink, 1);
    for (const y2 of [20, 27, 121, 128]) rect(-13, y2, 26, 4, ink, 0);
    at(0, 76, 1, -Math.PI / 2, () => oval(0, 0, 32, 9, ink));
    for (let i = 0; i < 5; i++) rect(-9 + i * 4, 62, 1.4, 26, '#00000022', 0);
  });
}

function marble(x: number, y: number, r: number, col: string) {
  shade(4, 3, 5, '#101227bb', () => dot(x, y, r, R(x - r * 0.27, y - r * 0.42, r * 1.4, '#f6f2b6', col, '#1b1a33', '#8fa9a2'), ink, 1.2));
  at(x, y, r / 16, 0.55, () => {
    path('M-14 3 Q-2 -9 14 -4 Q5 6 -14 3', '#fbf7dc');
    oval(-7, -7, 3, 4, '#ffffff');
  });
}

function scrawl(x: number, y: number, a: number, k: number, d: string) {
  at(x, y, k, a, () => {
    for (let i = 0; i < 4; i++)
      at(rnd(-1.6, 1.6), rnd(-1.6, 1.6), 1, rnd(-0.04, 0.04), () => line(d, '#f8ecc734', rnd(1, 2.6)));
  });
}

export function tracks(x: number, y: number, a: number, n: number) {
  at(x, y, 1, a, () => {
    for (let i = 0; i < n; i++)
      for (const k of [-15, 15]) rect(k - 5, i * 7, 10, 4, `rgba(28,32,30,${0.3 * (1 - i / n)})`, 1);
  });
}

export function ping(x: number, y: number, a: number, s: number) {
  at(x, y, s, a, () => {
    path('M-31 -7 L-9 -7 L-13 -25 L0 -10 L9 -22 L8 -7 L32 -18 L14 -1 L21 2 L-16 2 L-8 -1Z', '#ffc11a', '#ff6b13', 2);
    star(0, -4, 17, '#fffdec', null, 0, 0.1, 6, 0.37);
    for (let i = 0; i < 8; i++)
      at(0, 0, rnd(0.45, 0.88), rnd(-1.42, 1.42), () => path(`M-2 -35 L0 ${-rnd(42, 61)} L3 -31Z`, i % 2 ? cream : '#ffc225'));
  });
}

export function ball(x: number, y: number, a: number, blue: boolean, len = 30) {
  at(x, y, 1, a, () => {
    path(`M0 -4.4 L${-len} 0 L0 4.4Z`, G(0, -len, 0, len, blue ? '#34bdff00' : '#ffad1500', blue ? '#15c7ff' : '#ff8318', cream));
    path(`M0 -2.2 L${-len * 0.72} 0 L0 2.2Z`, '#ffffe4d0');
    dot(0, 1, 6.4, ink);
    dot(0, 0, 5.4, blue ? '#1b9bff' : '#fb6c16', cream, 1.2);
    dot(-1.4, -1.4, 2.4, '#ffffff');
  });
}

/** What the toy shelf leaves on the floor: a spare spring, or a drop of oil for the works. */
export function pickup(x: number, y: number, kind: 'spring' | 'oil', bob: number) {
  at(x, y + bob, 1, kind === 'oil' ? -0.17 : 0.18, () => {
    shade(4, 1, 4, '#19192c99', () => star(0, 0, 20, v(-20, 40, ...chrome), ink, 1.8, 0.1, 12, 0.91));
    dot(0, 0, 15.5, kind === 'oil' ? '#c9a24a' : '#3d9a61', ink, 1.6);
    if (kind === 'oil') {
      rect(-5.5, -6, 11, 11, v(-6, 5, '#f6efd0', '#cdbf94'), 1.4, ink, 1.4);
      at(8, -7, 1, -0.85, () => rect(-1.4, -5, 2.8, 10, ink, 0.6));
      dot(13.5, -12, 3.4, '#2e6f8f', ink, 1);
      line('M-5.5 -1.6 H5.5', '#8a7c56', 1);
    } else {
      line('M-6 10 L6 6 L-6 3 L6 0 L-6 -3 L6 -6 L-6 -10', ink, 5);
      line('M-6 10 L6 6 L-6 3 L6 0 L-6 -3 L6 -6 L-6 -10', cream, 2.4);
    }
    star(13, -13, 7, '#ffffff', null, 1, 0, 4, 0.25);
  });
}

let baked: { key: string; image: HTMLCanvasElement } | null = null;

/** The whole still arena for one maze, drawn once and reused every frame. */
export function arena(seed: number, walls: Wall[]) {
  const key = `${seed}`;
  if (baked?.key === key) return baked.image;
  const image = layer(960, 600, () => {
    resetSeed(seed ^ 0x51ed);
    rug();
    scrawl(79, 95, 0.26, 1, 'M0 30 L15 -5 L26 32 L-3 7 L34 9Z');
    scrawl(717, 460, -0.33, 0.85, 'M0 0 Q-2 -14 41 6 Q77 25 53 36 Q45 37 51 29 Q60 18 91 51 M86 30 L93 53 L72 49');
    scrawl(82, 402, -0.25, 1, 'M0 0 L4 19 M7 0 L9 20 M14 0 L17 20 M20 0 L23 20 M-3 16 L27 3');
    scrawl(811, 107, -0.12, 0.83, 'M0 22 L23 -6 L29 9 L53 -13 L68 -9 M47 -21 L71 -9 L57 5');
    scrawl(425, 529, -0.35, 1, 'M0 34 L21 0 L26 40 L-3 10 L40 13Z');
    scrawl(214, 248, -0.18, 0.88, 'M1 2 L6 33 L38 31 L43 0 L34 9 L24 -5 L16 9 Z M6 26 L39 24');
    scrawl(843, 531, 0.15, 1.1, 'M0 -8 L-3 27 M13 -6 L12 28 M-15 2 L25 6 M-14 15 L24 18 M-12 -9 L-6 -2 M-6 -9 L-13 -1 M2 9 L8 13 M8 8 L3 14 M17 23 q0 -6 4 -4 q5 4 0 7 q-4 1 -4 -3');
    tracks(241, 358, 0.09, 8);
    tracks(746, 243, -2.09, 8);
    crayon(20, 132, 0.18, ['#ffd9b0', '#f26a3d', '#c93a22']);
    crayon(940, 452, 3.36, ['#ffc8a6', '#ef5a32', '#c4321d']);
    marble(15, 554, 15, '#7fb2a4');
    marble(29, 524, 10, '#c8603f');
    marble(942, 104, 16, '#b0c345');

    const base = layer(960, 600, () => {
      for (const [x, y, u, z] of walls)
        at(48 + x * 72, 72 + y * 72, 1, x === u ? Math.PI / 2 : 0, () => rect(-8, -8, (u - x + z - y) * 72 + 16, 16, '#341c1d', 1));
    });
    shade(8, 4, 5, '#101323c9', () => c.drawImage(base, 1, 6));
    c.drawImage(base, 1, 4);
    at(0, 4, 1, 0, () => {
      for (const [x, y, u, z] of walls)
        at(48 + x * 72, 72 + y * 72, 1, x === u ? Math.PI / 2 : 0, () => rect(-7, -7, (u - x + z - y) * 72 + 14, 14, '#8d4d2f', 1));
    });
    resetSeed(seed ^ 0x2ba7);
    for (const [x, y, u, z] of walls) {
      const length = (u - x + z - y) * 72;
      at(48 + x * 72, 72 + y * 72, 1, x === u ? Math.PI / 2 : 0, () => {
        wall(length);
        for (let d = 36; d < length; d += 72) {
          const n = rnd();
          if (n < 0.29) tape(d + rnd(-18, 18), 1, rnd(0.85, 1.15), rnd(-0.32, 0.32));
          else if (n < 0.43)
            at(d, 0, 1, 0, () => {
              line('M-12 -4 l-6 5 7 3 M-19 1 L18 -1 M-4 -3 l-4 4 4 4', '#472540b8', 2);
              line('M-11 -3 l-5 4 5 4 M-16 0 L14 0', '#27244266', 1.4);
            });
        }
      });
    }
    rect(-20, -20, 1000, 640, R(446, 300, 620, '#6a5a3600', '#6a5a3600', '#2c24163d'));
  });
  baked = { key, image };
  return image;
}

