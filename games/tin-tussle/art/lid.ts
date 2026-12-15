import { at, bevel, clip, col, cream, crimp, deep, dot, G, ink, line, oval, path, R, rect, red, resetSeed, rnd, say, screw, shade, star, v, wear } from './pen';
import { letters, lettersWidth } from './letters';

/**
 * The printed lid. Everything on a period stage sat on flat plates: a wrapper
 * printed in a handful of inks, a pressed rim, and lettering with a bevel and a
 * glow. No airbrush, no grain, no halftone where a flat ink would do.
 */

/** The table under the lid: a flat woven mat, four wide bands and a stitched edge. */
export function rug() {
  rect(-10, -10, 660, 500, '#cfa571');
  for (let i = 0; i < 9; i++) {
    rect(-10, -10 + i * 56, 660, 56, i % 2 ? '#c69c6b' : '#d3aa76');
  }
  rect(-10, -10, 660, 500, null, 0, '#8d6136', 3);
}

/** The whole stage as a tin lid: pressed rim, printed face, four screws. */
export function lidBox(draw: () => void) {
  rug();
  shade(9, 3, 6, '#241a2299', () => rect(11, 10, 618, 462, col.red2, 14));
  rect(10, 8, 620, 464, v(8, 472, '#e8573a', '#c62f1c', '#a92414'), 14, col.ink, 3);
  rect(16, 14, 608, 452, null, 10, '#ffb37e', 2);
  clip(rect(17, 15, 606, 450, null, 10), draw);
  rect(17, 15, 606, 450, null, 10, '#7d2415', 2);
  for (const [x, y] of [
    [16, 14],
    [624, 14],
    [16, 466],
    [624, 466],
  ])
    screw(x, y, 4);
  crimp(20, 11, 600, 7);
  crimp(20, 468, 600, 7);
  wear(12, 10, 616, 30, 90, '#ffe8c2', '#2a101410');
}

/** The woven mat under the toys: flat bands, a stitched edge, two marbles. */
export function rugBand(y: number, h = 130) {
  rect(10, y, 620, h, '#e7d5a6');
  for (let i = 0; i < 4; i++) rect(10, y + i * 26, 620, 13, i % 2 ? '#dcc894' : '#efdfb2');
  line(`M10 ${y} H630`, '#c9ab7a', 2);
  line(`M10 ${y + h} H630`, '#c9ab7a', 2);
  const rows = Math.floor(h / 26);
  for (let i = 0; i < rows; i++) line(`M10 ${y + i * 26} H630`, '#cfb887', 1);
  for (let x = 26; x < 620; x += 44) line(`M${x} ${y + 4} v${h - 8}`, '#d8c296', 1);
  dot(48, y + h - 18, 11, '#6fc0b0', ink, 1.4);
  dot(70, y + h - 30, 7, '#d2664a', ink, 1.4);
  dot(596, y + h - 34, 10, '#a8bf4c', ink, 1.4);
  at(84, y + 10, 0.52, 0.34, () => {
    rect(-7, 0, 14, 54, '#f2733c', 3, ink, 1.6);
    path('M-6 2 L-3 -11 Q0 -14 3 -11 L6 2Z', '#e8d9a8', ink, 1.4);
  });
}

/** Flat litho landscape: four printed inks, no sky gradient. */
export function backdrop(ground = 214) {
  rect(10, 8, 620, 464, col.sky);
  rect(10, 8, 620, 120, col.sky2);
  line(`M10 ${8 + 120} H630`, '#4aa5c2', 2);
  for (const [x, y, s] of [
    [54, 250, 1],
    [300, 268, 0.62],
    [520, 246, 0.82],
  ] as const)
    cloud(x, y, s);
  rect(10, ground, 620, 300, col.hill);
  rect(10, ground + 34, 620, 300, col.hill2);
  rect(10, ground + 60, 620, 300, col.kraft);
  rect(10, ground + 120, 620, 300, col.kraft2);
  for (let i = 0; i < 12; i++) {
    const x = rnd(20, 600);
    line(`M${x} ${ground + 76 + rnd(0, 40)} h${rnd(12, 40)}`, '#a8693a66', 2);
  }
  rect(10, 8, 620, 464, null, 0, col.ink, 3);
}

export function cloud(x: number, y: number, s: number, fill = col.white) {
  at(x, y, s, 0, () => {
    const body =
      'M-2 34 Q-4 16 14 18 Q8 0 34 4 C38 -14 74 -20 86 4 Q104 -6 110 14 Q132 8 136 30 Q152 32 150 42 L-2 44Z';
    path(body, '#c99a6a');
    at(0, -2, 1, 0, () => {
      path(body, fill);
      path('M16 40 Q30 26 52 32 Q70 16 92 30 Q112 22 128 36 L144 40Z', '#d9eef2');
    });
  });
}

/** TIN TUSSLE, pressed: navy impression, cream keyline, lit top edge, one glow. */
export function logo(x: number, y: number, h = 46, room = 560) {
  resetSeed(4417);
  const track = 12;
  const natural = lettersWidth('TIN TUSSLE', h, { track });
  if (natural > room) h *= room / natural;
  const width = lettersWidth('TIN TUSSLE', h, { track });
  at(x, y, 1, -0.022, () => {
    letters('TIN TUSSLE', 0, 0, h, {
      col: '#f04a2c',
      key: cream,
      weight: 700,
      track,
      arc: 4,
      bevel: ['#ffb27a', '#8c1d10'],
      glow: ['#40192c', 6],
      plate: [2.2, 3, '#1b3550'],
    });
  });
  return width;
}

/**
 * The title sign: a litho plate screwed to the wrapper, tilted a degree or two,
 * with the name set in two lines of bevelled letters.
 */
export function signPlate(x: number, y: number, w: number, h: number, a = -0.018) {
  at(x + w / 2, y + h / 2, 1, a, () => {
    const l = -w / 2;
    const t = -h / 2;
    shade(5, 2, 4, '#2a101a99', () => rect(l, t + 3, w, h, '#8c2416', 5));
    rect(l, t, w, h, v(t, h, '#e8573a', '#c62f1c', '#a92414'), 5, col.ink, 3);
    bevel(l, t, w, h, 5, '#ffc79c', '#5c140c');
    rect(l + 7, t + 7, w - 14, h - 14, '#f6e9c4', 3, '#7d2415', 1.6);
    crimp(l + 9, t + h - 12, w - 18, 7);
    for (const sx of [l + 6, w / 2 - 6]) screw(sx, t + 6, 3.4);
    const thin = lettersWidth('TIN', 22, { track: 18 });
    letters('TIN', -thin / 2, t + 10, 22, {
      col: '#e8871f',
      key: cream,
      track: 18,
      weight: 700,
      bevel: ['#ffd79a', '#8c4a10'],
    });
    const room = w - 30;
    let size = 42;
    const natural = lettersWidth('TUSSLE', size, { track: 6 });
    if (natural > room) size *= room / natural;
    const width = lettersWidth('TUSSLE', size, { track: 6 });
    letters('TUSSLE', -width / 2, t + h - size - 14, size, {
      col: '#e03a20',
      key: cream,
      track: 6,
      weight: 700,
      bevel: ['#ffb27a', '#8c1d10'],
      plate: [1.8, 2.4, '#20415c'],
    });
  });
}

/** The studio mark, stamped small on the wrapper: a plate, a number and a key. */
export function badge(x: number, y: number, s = 1) {
  at(x, y, s, -0.02, () => {
    path('M-46 -15 L46 -15 L52 0 L46 15 L-46 15 L-52 0Z', col.deep2, ink, 1.6);
    path('M-43 -12 L43 -12 L47 0 L43 12 L-43 12 L-47 0Z', '#f6e9c4', null, 0);
    clip(new Path2D('M-43 -12 L43 -12 L47 0 L43 12 L-43 12 L-47 0Z'), () => {
      dot(-28, 0, 9, red);
      letters('7', -32, -7, 14, { col: cream, key: null, weight: 22, track: 0 });
      letters('PENNYCOIL', -14, -10, 8, { col: col.deep2, track: 3, weight: 26 });
      letters('WORKS', -14, 1, 8, { col: col.deep2, track: 7, weight: 26 });
    });
    wear(-44, -12, 88, 24, 10, '#fff8dccc', '#2a101418');
  });
}

/** A printed sunburst sticker: the period's own way of shouting. */
export function sticker(x: number, y: number, s = 1, a = -0.1) {
  at(x, y, s, a, () => {
    star(0, 0, 34, '#ffe23c', '#c2741c', 2, 0.3, 14, 0.84);
    star(0, 0, 28, null, '#f39125', 1.2, 0.3, 14, 0.84);
    const one = lettersWidth('WIND-UP', 9, { track: 3 });
    letters('WIND-UP', -one / 2, -12, 9, { col: '#a12a12', track: 3, weight: 26 });
    const two = lettersWidth('ACTION!', 11, { track: 2 });
    letters('ACTION!', -two / 2, 0, 11, { col: '#a12a12', track: 2, weight: 26 });
  });
}

/** A pressed tin plate — the game's one red action, with a Flash drop shadow. */
export function pressed(x: number, y: number, w: number, h: number, label: string, size = 22, lit = true, hue = red) {
  const a = -w / 2;
  const b = -h / 2;
  at(x, y, 1, 0, () => {
    shade(4, 1, 3, '#2a101a99', () => rect(a, b + 2, w, h, '#7a1f12', 7, ink, 2));
    rect(a, b, w, h, v(b, h, lit ? '#f2603a' : '#9a9a8c', lit ? hue : '#6f7168', lit ? '#a92310' : '#53564c'), 7, ink, 2.4);
    bevel(a, b, w, h, 7, '#ffd2a6a8', '#5c140c88');
    let type = Math.min(h * 0.5, size);
    const track = Math.max(4, Math.round(type * 0.26));
    const room = w - 34;
    const wide = lettersWidth(label, type, { track });
    if (wide > room) type *= room / wide;
    const total = lettersWidth(label, type, { track });
    letters(label, -total / 2, b + (h - type) / 2 + type * 0.06, type, {
      col: lit ? '#fff6d8' : '#e8e6cc',
      key: null,
      track,
      weight: 700,
      bevel: lit ? ['#ffffff90', '#6a140a'] : undefined,
    });
    wear(a, b, w, h, 8);
  });
}

/** Square tin toggle with a printed legend. */
export function toggle(x: number, y: number, size: number, draw: () => void) {
  rect(x - size / 2, y - size / 2, size, size, v(y - size / 2, y + size / 2, '#e6dfc6', '#b9b39c'), 3, ink, 2);
  bevel(x - size / 2, y - size / 2, size, size, 3, '#ffffffb0', '#4a443c66');
  at(x, y, 1, 0, draw);
}

/** One flip drum, drawn about its own centre. */
export function drum(ch: string, x: number, y: number, w: number, h: number) {
  const cap = h * 0.62;
  const wide = lettersWidth(ch, cap, { track: 0 });
  at(x, y, 1, 0, () => {
    rect(-w / 2, -h / 2, w, h, v(-h / 2, h, '#f7eccb', '#e6d3a4', '#c9b183'), 3, ink, 1.8);
    letters(ch, -wide / 2, -cap / 2, cap, { col: col.deep2, key: null, track: 0, weight: 700 });
    rect(-w / 2 + 1, -1, w - 2, 2, '#8a744e');
    bevel(-w / 2, -h / 2, w, h, 3, '#ffffffcc', '#5c4a2a66');
  });
}

/** Flip drums in their brass frame: the party code, and the score. */
export function reels(code: string, y: number, size = 34) {
  const w = code.length * (size + 2);
  at(AXIS, y, 1, 0, () => {
    rect(-w / 2 - 8, -size * 0.8, w + 16, size * 1.6, '#d8c49a', 5, ink, 2.2);
    bevel(-w / 2 - 8, -size * 0.8, w + 16, size * 1.6, 5, '#fffae4', '#6b5330');
    Array.from(code).forEach((ch, i) => {
      drum(ch, -w / 2 + size / 2 + 1 + i * (size + 2), 0, size, size * 1.32);
    });
  });
}

/** The centre line of the stage, so every screen agrees on its axis. */
export const AXIS = 320;

/** The rewind dial of the quickplay search: a real instrument, and an honest clock. */
export function dial(time: string) {
  at(320, 246, 1, 0, () => {
    void 0;
    const d = 'M-96 4 Q0 -62 96 4 L74 52 H-74Z';
    path(d, '#d9c8a2', ink, 2.4);
    at(0, 2, 0.94, 0, () => path(d, v(-40, 64, '#b57d42', '#fdf2cf'), ink, 2.4), 0.9);
    for (let i = -6; i <= 6; i++)
      at(0, 132, 1, i * 0.06, () => rect(-0.8, -156, i % 3 ? 1.6 : 3, i % 3 ? 8 : 14, i === 6 ? red : col.deep2, 0));
    at(0, 42, 1, 1.02, () => {
      path('M-3 6 L0 -68 L3 6Z', '#c2261c', '#6a161b', 1.4);
      dot(0, 0, 4, '#8d6a3a', ink, 1.2);
    });
    rect(-36, 57, 72, 23, '#f6ecc8', 3, ink, 2);
    bevel(-36, 57, 72, 23, 3, '#ffffffcc', '#5c4a2a66');
    letters(time, -lettersWidth(time, 12) / 2, 63, 12, { col: col.deep2, key: null, weight: 700, track: 5 });
  });
}

export function crown(x: number, y: number, s = 1, a = 0.22) {
  at(x, y, s, a, () => {
    path('M-22 8 L-31 -19 L-12 -9 L-2 -27 L10 -8 L28 -21 L22 8Z', '#ffe27a', ink, 2.4);
    path('M-22 8 L-31 -19 L-12 -9 L-2 -27 L10 -8 L28 -21 L22 8Z', null, '#c98a22', 0);
    for (const [px, py] of [
      [-31, -19],
      [-2, -27],
      [28, -21],
    ])
      dot(px, py, 3.4, '#fff6b0', ink, 1.4);
    rect(-23, 3, 46, 7, '#f2c14e', 2, ink, 1.8);
    star(-2, -6, 6, red, ink, 1.2);
  });
}

/** A cream paper insert with a printed header rule, the base for every menu panel. */
export function insert(x: number, y: number, w: number, h: number, r = 6, a = 0) {
  at(x, y, 1, a, () => {
    shade(5, 2, 4, '#2d1c1080', () => rect(-w / 2, -h / 2, w, h, '#e7d3a4', r, ink, 2));
    rect(-w / 2, -h / 2, w, h, col.paper, r, ink, 2.4);
    bevel(-w / 2, -h / 2, w, h, r, '#ffffffb8', '#7a5c2e66');
    line(`M${-w / 2 + 6} ${-h / 2 + 6} H${w / 2 - 6}`, '#c9a870', 1.4);
    line(`M${-w / 2 + 6} ${h / 2 - 6} H${w / 2 - 6}`, '#c9a870', 1.4);
  });
}

/** A small caption in a period sans, letter-spaced. */
export function caption(text: string, x: number, y: number, size = 9, colour = '#7a6b4e') {
  const w = lettersWidth(text, size, { track: 10 });
  letters(text, x - w / 2, y, size, { col: colour, key: null, track: 10, weight: 700 });
}

export function gauge(x: number, y: number, w: number, h: number, amount: number) {
  rect(x, y, w, h, '#241d1c', 3, ink, 2);
  rect(x + 2, y + 2, (w - 4) * amount, h - 4, G(x, y, x + w, y, '#ffe15a', '#f2a021'), 2);
  bevel(x, y, w, h, 3, '#ffffff55', '#00000033');
}

export { cream, ink, red, deep, oval, rect, dot, say, R };
