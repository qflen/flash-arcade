import { at, bevel, c, clip, cream, crimp, dot, drawOn, ink, layer, line, path, rect, resetSeed, rnd, screen, screw, shade, star, v, wear } from './art/pen';
import { badge, cloud, crown, dial, drum, logo } from './art/lid';
import { PAINTS, tankTop, tinToy, toyBounds, winder, type Paint } from './art/toy';
import { TOYS } from './store';
import { ball, ping, pickup } from './art/field';
import { letters, lettersWidth } from './art/letters';

/** The wall shows these at 45-96 px, so every tile is composed at 192 and read at 48. */
const N = 192;
const M = 9;

type Tile = { id: string; label: string; params: Record<string, string> };

export const tiles: readonly Tile[] = [
  { id: 'tig', label: 'Tig, sunset enamel', params: {} },
  { id: 'fin', label: 'Fin, harbour blue', params: {} },
  { id: 'brass', label: 'Brass paint', params: {} },
  { id: 'plum', label: 'Plum paint', params: {} },
  { id: 'pickle', label: 'Pickle paint', params: {} },
  { id: 'open-hall', label: 'Open hall arena', params: {} },
  { id: 'tight-weave', label: 'Tight weave arena', params: {} },
  { id: 'ricochet', label: 'Ricochet', params: {} },
  { id: 'party', label: 'Party room code', params: { mode: 'party' } },
  { id: 'quickplay', label: 'Quickplay search', params: { mode: 'quickplay' } },
  { id: 'two-keys', label: 'Two on one keyboard', params: {} },
  { id: 'rivals', label: 'Three rivals', params: { mode: 'solo' } },
  { id: 'shop', label: 'The toy shop', params: {} },
  { id: 'spring', label: 'Spring pickup', params: {} },
  { id: 'oil', label: 'Oil pickup', params: {} },
  { id: 'winder', label: 'The wind-up key', params: {} },
  { id: 'lid', label: 'The tin lid', params: {} },
  { id: 'tape', label: 'Taped corner', params: {} },
  { id: 'rug', label: 'The rug', params: {} },
  { id: 'round-three', label: 'Round three', params: {} },
  { id: 'tallies', label: 'Three wind-ups', params: {} },
  { id: 'crown', label: 'The tin crown', params: {} },
  { id: 'skip', label: 'Skip bounce', params: {} },
  { id: 'stamp', label: 'Pennycoil No.7 stamp', params: {} },
];

export const controls = { players: ['Tig', 'Fin'], up: 'Drive', down: 'Reverse', move: 'Steer' } as const;

/** A tin plaque in the tile's own colour, with the crimped rim and two screws. */
function plate(fill: string, accent = '#ffffff22') {
  rect(0, 0, N, N, fill);
  rect(-2, -2, N + 4, N + 4, null, 0, '#2a1622', 5);
  rect(M, M, N - M * 2, N - M * 2, accent, 4);
  clip(rect(M, M, N - M * 2, N - M * 2, null, 4), () => {
    draw();
  });
  rect(M, M, N - M * 2, N - M * 2, null, 4, '#20161d', 3);
  bevel(M, M, N - M * 2, N - M * 2, 4, '#ffffff66', '#00000055');
  crimp(M + 3, N - M - 5, N - M * 2 - 6, 6);
  for (const [x, y] of [
    [4.5, 4.5],
    [N - 4.5, 4.5],
    [4.5, N - 4.5],
    [N - 4.5, N - 4.5],
  ])
    screw(x, y, 3);
  void accent;
}

let draw: () => void = () => {};
const IN = N - M * 2;

function sprite(paint: Paint, rival: boolean, x: number, y: number, w: number, h: number, mirror = 1) {
  const box = toyBounds(paint, rival);
  const fit = Math.min(w / box.w, h / box.h);
  at(x, y, mirror * fit, 0, () => {
    c.translate(-(box.x + box.w / 2), -(box.y + box.h / 2));
    tinToy(paint, rival);
  }, fit);
}

function playScale(paint: Paint, seat: number, x: number, y: number, s: number, a = 0) {
  at(x, y, s, a, () => tankTop(paint, seat));
}

/** Cardboard walls seen from above, cropped to fill the tile. */
function mazeCrop(seed: number, density: number, floor: string, board: string) {
  resetSeed(seed);
  rect(M, M, IN, IN, floor);
  for (let i = 0; i < 7; i++) rect(M, M + i * (IN / 7), IN, IN / 14, i % 2 ? '#ffffff18' : '#0000000c');
  const cols = 5.5;
  const pitch = IN / cols;
  const vertical = [0.6, 1.6, 2.6, 3.6, 4.6];
  for (const v of vertical) {
    for (let y = -0.4; y < cols; y += 1) {
      if (rnd() > density * 0.7) continue;
      const len = rnd(0.42, 1.1) * pitch;
      rect(M + v * pitch - 4, M + y * pitch, 8, len, board, 2, ink, 1.6);
      line(`M${M + v * pitch - 3} ${M + y * pitch + 1} v${len - 2}`, '#ffd9a2', 1.4);
    }
  }
  for (let x = -0.4; x < cols; x += 1) {
    if (rnd() > density) continue;
    const len = rnd(0.5, 1.6) * pitch;
    rect(M + x * pitch, M + rnd(0.4, 3.4) * pitch, len, 8, board, 2, ink, 1.6);
    line(`M${M + x * pitch + 1} ${M + rnd(0, 0)} v0`, '#ffd9a2', 0);
  }
}

function keyFace() {
  rect(M, M, IN, IN, '#f7e6b4');
  rect(M, M, IN, IN * 0.5, '#8fd0e4');
  rect(M, M + IN * 0.5, IN, IN * 0.14, '#8fc45a');
  rect(M, M + IN * 0.64, IN, IN * 0.36, '#e3a866');
  rect(M, M + IN * 0.82, IN, IN * 0.18, '#c07d42');
  cloud(154, 36, 0.3);
  cloud(52, 46, 0.22);
  rect(M, M + IN * 0.6, IN, IN * 0.4, '#4a2c1722');
  sprite(PAINTS[TOYS.tig.paint], TOYS.tig.rival, 74, 122, 104, 82, -1);
  sprite(PAINTS[TOYS.fin.paint], TOYS.fin.rival, 150, 112, 74, 60);
  path('M92 140 L112 118 L134 132', null, '#fffce8', 4);
  ping(112, 118, 0.4, 0.72);
  rect(M, M, IN, 44, '#f7e6b4');
  letters('TIN', 18, 14, 26, { col: '#e0442a', key: cream, track: 5, bevel: ['#ffb27a', '#8c1d10'], glow: ['#40192c', 3] });
  letters('TUSSLE', 18, 38, 16, { col: '#e0442a', key: cream, track: 5, bevel: ['#ffb27a', '#8c1d10'] });
  line(`M${M} 62 H${N - M}`, '#c9ab7a', 1.6);
}

function portrait(paint: Paint, rival: boolean, back: string, edge: string, mirror = 1, lift = 1) {
  resetSeed(2211);
  rect(M, M, IN, IN, back);
  screen(M, M, IN, IN * 0.4, edge, 3);
  rect(M, M + IN * 0.7, IN, IN * 0.3, edge);
  dot(96, 150, 54, `${edge}aa`, null, 0);
  sprite(paint, rival, 96, 108 * lift, 156, 120, mirror);
}

function corridor(narrow: boolean) {
  resetSeed(7741);
  rect(M, M, IN, IN, '#efe0ae');
  for (let i = 0; i < 7; i++) rect(M, M + i * (IN / 7), IN, IN / 14, i % 2 ? '#ffffff18' : '#0000000c');
  const p = IN / 5;
  const walls: [number, number, number, number][] = narrow
    ? [[0, 0, 4.4, 0], [1.4, 0, 1.4, 3], [3.4, 0.6, 3.4, 4.4], [1.4, 3.2, 4.4, 3.2], [0, 2.2, 1.6, 2.2], [2.6, 1.4, 1.4, 1.4]]
    : [[0, 0, 4.6, 0], [0, 1.6, 3.2, 1.6], [3.4, 1.6, 3.4, 4.6], [0, 3.4, 2.2, 3.4], [2.4, 3.4, 2.4, 1.6]];
  for (const [x, y, u, z] of walls) {
    const left = M + x * p;
    const top = M + y * p;
    rect(left - 4, top - 4, u === x ? 8 : (u - x) * p + 8, z === y ? 8 : (z - y) * p + 8, '#c07d42', 2, ink, 1.6);
    rect(left - 4, top - 4, u === x ? 8 : (u - x) * p + 8, z === y ? 8 : (z - y) * p + 8, '#e3a866', 2);
    line(`M${left - 4} ${top - 4} h${(u - x) * p + 8}`, '#ffd9a2', 1.6);
  }
  playScale(PAINTS.tiger, 0, M + p * 1.2, M + p * 1.3, 1.15, 0.6);
  playScale(PAINTS.shark, 1, M + p * 3.9, M + p * 3.6, 1.15, 3.4);
  ball(M + p * 2.5, M + p * 2.4, 0.5, false, 26);
}

function party() {
  rect(M, M, IN, IN, '#1d5a72');
  screen(M, M, IN, IN, '#ffffff12', 4);
  rect(M, M, IN, IN, null, 0, '#123a4c', 2);
  const label = 'ROOM';
  letters(label, N / 2 - lettersWidth(label, 9, { track: 10 }) / 2, 26, 9, { col: cream, key: null, track: 10, weight: 700 });
  at(N / 2, 88, 1, 0, () => {
    rect(-62, -22, 124, 44, '#d8c49a', 5, ink, 2.2);
    Array.from('K7P4').forEach((ch, i) => drum(ch, -46 + i * 31, 0, 28, 36));
  });
  const note = 'COPY LINK';
  letters(note, N / 2 - lettersWidth(note, 8, { track: 5 }) / 2, 130, 8, { col: '#f7e2ad', key: null, track: 5, weight: 700 });
  playScale(PAINTS.tiger, 0, 46, 158, 1.1, 0.1);
}

function search() {
  rect(M, M, IN, IN, '#8f4a22');
  screen(M, M, IN, IN, '#00000022', 4);
  at(N / 2, 78, 1, 0, () => {
    path('M-58 4 Q0 -40 58 4 L46 32 H-46Z', '#d9c8a2', ink, 2.2);
    for (let i = -5; i <= 5; i++)
      at(0, 84, 1, i * 0.07, () => rect(-0.8, -100, i % 2 ? 1.6 : 2.6, i % 2 ? 7 : 11, cream, 0));
    at(0, 26, 1, 1.05, () => path('M-2 4 L0 -42 L2 4Z', '#c2261c', '#6a161b', 1.2));
    letters('0:24', -lettersWidth('0:24', 18) / 2, 4, 18, { col: '#1d4a5c', key: '#fdf2cf', weight: 700, track: 3 });
  });
  playScale(PAINTS.shark, 1, 142, 152, 1.05, 3.6);
}

function twoKeys() {
  rect(M, M, IN, IN, '#f7e6b4');
  rect(M, M, IN, IN * 0.42, '#8fc45a');
  rect(M, M + IN * 0.42, IN, IN * 0.58, '#d9784a');
  playScale(PAINTS.tiger, 0, 74, 112, 1.6, 1.6);
  playScale(PAINTS.shark, 1, 120, 112, 1.6, 4.7);
  rect(M + 8, N - M - 26, IN - 16, 18, '#241d1c', 4, ink, 2);
  for (const [i] of ['W', 'A', 'S', 'D'].entries()) rect(M + 18 + i * 16, N - M - 22, 13, 10, '#5d5a52', 2, ink, 1.2);
  for (const [i, k] of ['<', '>'].entries()) {
    rect(N - M - 60 + i * 16, N - M - 22, 13, 10, '#5d5a52', 2, ink, 1.2);
    letters(k, N - M - 57 + i * 16, N - M - 20, 6, { col: cream, key: null, track: 0, weight: 700 });
  }
}

function rivals() {
  rect(M, M, IN, IN, '#d9452c');
  screen(M, M, IN, IN * 0.4, '#00000018', 4);
  for (const [i, s] of [1.05, 0.9, 0.76].entries())
    playScale(PAINTS.tin, 1, 96, 62 + i * 40, s, 3.14);
  for (let i = 0; i < 3; i++) star(56 + i * 40, 168, 9, i < 2 ? '#ffe15a' : '#b5805e', ink, 1.6);
}

function shopShelf() {
  rect(M, M, IN, IN, '#f7e6b4');
  rect(M, M + 118, IN, 16, '#c08b4e', 2);
  rect(M, M + 134, IN, IN - 152, '#8f5a30');
  for (const [i, skin] of ['tiger', 'shark', 'brass'].entries()) {
    const paint = PAINTS[skin];
    rect(28 + i * 46, 44, 38, 74, '#fff2c8', 3, ink, 1.6);
    sprite(paint, skin === 'shark', 47 + i * 46, 82, 30, 26);
    rect(30 + i * 46, 106, 34, 8, paint.ink[2], 1, ink, 1);
  }
  const tag = 'TOY SHOP';
  letters(tag, N / 2 - lettersWidth(tag, 10, { track: 6 }) / 2, 18, 10, { col: '#c0331c', key: null, track: 6, weight: 700 });
}

function pickupTile(kind: 'spring' | 'oil', back: string) {
  rect(M, M, IN, IN, back);
  rect(M, M, IN, IN * 0.42, '#ffffff1a');
  dot(96, 96, 56, null, '#ffffff44', 2);
  at(96, 100, 4.2, kind === 'oil' ? -0.12 : 0.14, () => pickup(0, 0, kind, 0));
}

function winderTile() {
  rect(M, M, IN, IN, '#c0331c');
  screen(M, M, IN, IN, '#00000018', 4);
  at(96, 150, 2.6, 0.1, () => winder(0, 0, 1, 0));
  dot(96, 60, 30, '#c0331c', null, 0);
}

function lidTile() {
  rect(M, M, IN, IN, '#c0331c');
  rect(M + 10, M + 10, IN - 20, IN - 20, v(M + 10, N - M - 10, '#e8563a', '#a92414'), 4);
  rect(M + 18, M + 18, IN - 36, IN - 36, '#f4e6bb', 3, ink, 2);
  clip(rect(M + 18, M + 18, IN - 36, IN - 36, null, 3), () => {
    rect(M + 18, M + 18, IN - 36, IN * 0.3, '#8fd0e4');
    rect(M + 18, M + 18 + IN * 0.3, IN - 36, IN * 0.24, '#8fc45a');
    rect(M + 18, M + 18 + IN * 0.54, IN - 36, IN * 0.46, '#e3a866');
    cloud(66, 48, 0.24);
    sprite(PAINTS.tiger, false, 96, 122, 96, 62, 1);
    letters('TIN', 30, 30, 15, { col: '#e0442a', key: cream, track: 4, bevel: ['#ffb27a', '#8c1d10'] });
  });
  for (const [x, y] of [
    [M + 2, M + 2],
    [N - M - 2, M + 2],
    [M + 2, N - M - 2],
    [N - M - 2, N - M - 2],
  ])
    screw(x, y, 3.5);
}

function tapeTile() {
  rect(M, M, IN, IN, '#d99a5c');
  resetSeed(551);
  for (let i = 0; i < 10; i++) line(`M${M} ${58 + i * 9} h${IN}`, i % 2 ? '#c07d42' : '#e8b278', 2);
  rect(M, 82, IN, 26, '#c07d42', 2, ink, 2);
  line(`M${M + 2} 88 H${N - M - 2}`, '#ffd9a2', 2.6);
  for (const [x, y] of [
    [78, 95],
    [116, 95],
  ])
    at(x, y, 2.2, -0.24, () => {
      rect(-13, -10, 26, 20, '#ffe9a8', 0, '#c49a52', 1.2);
      line('M-8 -5 L4 -5', '#fffbe0', 1.6);
      path('M9 -10 L9 10 L4 10 L4 -10Z', '#f0d489');
    });
  playScale(PAINTS.tiger, 0, 66, 152, 1.35, 1.6);
  playScale(PAINTS.shark, 1, 134, 152, 1.35, 4.6);
}

function rugTile() {
  rect(M, M, IN, IN, '#efe0ae');
  for (let i = 0; i < 8; i++) rect(M, M + i * (IN / 8), IN, IN / 16, i % 2 ? '#e6d4a0' : '#f4e6bb');
  rect(M, M, IN, IN, null, 0, '#cbb083', 3);
  dot(60, 128, 22, '#6fc0b0', ink, 1.6);
  dot(112, 108, 14, '#d2664a', ink, 1.6);
  at(140, 60, 0.66, 0.3, () => {
    rect(-7, 0, 14, 60, '#f2733c', 3, ink, 1.6);
    path('M-6 2 L-3 -12 Q0 -15 3 -12 L6 2Z', '#e8d9a8', ink, 1.4);
  });
  playScale(PAINTS.tiger, 0, 66, 62, 1.25, 4.4);
}

function roundTile() {
  rect(M, M, IN, IN, '#1d4a5c');
  screen(M, M, IN, IN, '#ffffff12', 4);
  rect(M + 10, 70, IN - 20, 46, '#f9ecc4', 4, ink, 2.4);
  const tag = 'ROUND 3';
  letters(tag, N / 2 - lettersWidth(tag, 15, { track: 5 }) / 2, 80, 15, { col: '#c0331c', key: null, track: 5, weight: 700 });
  letters('2  1', N / 2 - lettersWidth('2  1', 22, { track: 6 }) / 2, 132, 22, { col: cream, key: null, track: 6, weight: 700 });
  void tag;
}

function tallyTile() {
  rect(M, M, IN, IN, '#b8801f');
  for (let i = 0; i < 3; i++)
    at(56 + i * 40, 96, 2.6, 0.06, () => {
      dot(0, -3.6, 3, '#f7c85a', '#8a5214', 1.1);
      rect(-1, -1.4, 2, 6.4, '#f7c85a', 0, '#8a5214', 0.9);
      rect(-4.4, 4, 8.8, 1.8, '#f7c85a', 0, '#8a5214', 0.9);
    });
}

function crownTile() {
  rect(M, M, IN, IN, '#8fc45a');
  rect(M, M, IN, IN * 0.42, '#5bb6d2');
  cloud(64, 42, 0.3);
  crown(96, 104, 2.4, 0.2);
  playScale(PAINTS.tiger, 0, 96, 152, 1.1, 0);
}

function skipTile() {
  rect(M, M, IN, IN, '#f7e6b4');
  rect(M, M, IN, IN * 0.54, '#8fd0e4');
  resetSeed(91);
  path('M20 150 L76 108 L134 132 L172 96', null, '#fffce8', 5);
  for (let i = 0; i < 5; i++) dot(52 + i * 22, 132 - i * 6, 3.4, '#f04a2c');
  ping(134, 130, 0, 1.1);
  ball(168, 98, -0.5, false, 22);
  playScale(PAINTS.shark, 1, 44, 122, 1.2, 1.4);
}

function stampTile() {
  rect(M, M, IN, IN, '#f2e3b8');
  screen(M, M, IN, IN, '#c0a87755', 3);
  at(96, 96, 1.9, -0.04, () => badge(0, 0, 1));
  const tag = 'TIN SMITHS · 1954';
  letters(tag, N / 2 - lettersWidth(tag, 7, { track: 5 }) / 2, 148, 7, { col: '#8a6b44', key: null, track: 5, weight: 700 });
}

function scene(id: string): () => void {
  switch (id) {
    case 'main': return keyFace;
    case 'tig': return () => portrait(PAINTS.tiger, false, '#e0442a', '#a92414', 1, 1.12);
    case 'fin': return () => {
      rect(M, M, IN, IN, '#1d6d86');
      rect(M, M + IN * 0.62, IN, IN * 0.38, '#123a4c');
      for (let i = 0; i < 4; i++) dot(M + 20 + i * 46, M + IN * 0.8, 3, '#ffffff33');
      sprite(PAINTS.shark, true, 96, 84, 148, 112, 1);
      ball(150, 46, -0.4, true, 28);
      path('M132 60 L166 52', null, '#fffce8', 3);
    };
    case 'brass': return () => {
      rect(M, M, IN, IN, '#b8801f');
      screen(M, M, IN, IN * 0.4, '#7a5210', 3);
      sprite(PAINTS.brass, true, 92, 104, 132, 104, -1);
      dot(48, 44, 24, null, '#ffe9a0', 2.4);
    };
    case 'plum': return () => {
      rect(M, M, IN, IN, '#a8387a');
      for (let i = 0; i < 6; i++) rect(M, M + i * 22, IN, 11, i % 2 ? '#932f6b' : '#b44285');
      playScale(PAINTS.plum, 0, 96, 96, 2.5, 2.4);
    };
    case 'pickle': return () => {
      rect(M, M, IN, IN, '#5b8a30');
      rect(M, M, IN, IN * 0.34, '#37501d');
      pickup(150, 56, 'spring', 0);
      sprite(PAINTS.moss, false, 86, 118, 124, 98, 1);
    };
    case 'open-hall': return () => {
      mazeCrop(31, 0.42, '#efe0ae', '#c07d42');
      playScale(PAINTS.tiger, 0, 60, 78, 1.2, 0.4);
      playScale(PAINTS.shark, 1, 138, 132, 1.2, 3.6);
      ball(104, 108, 0.9, false, 22);
    };
    case 'tight-weave': return () => corridor(true);
    case 'ricochet': return () => {
      corridor(false);
      ping(112, 96, 0.2, 1.5);
      ball(90, 128, 0.9, true, 26);
    };
    case 'party': return party;
    case 'quickplay': return search;
    case 'two-keys': return twoKeys;
    case 'rivals': return rivals;
    case 'shop': return shopShelf;
    case 'spring': return () => pickupTile('spring', '#2f7a4a');
    case 'oil': return () => pickupTile('oil', '#8a6a1f');
    case 'winder': return winderTile;
    case 'lid': return lidTile;
    case 'tape': return tapeTile;
    case 'rug': return rugTile;
    case 'round-three': return roundTile;
    case 'tallies': return tallyTile;
    case 'crown': return crownTile;
    case 'skip': return skipTile;
    case 'stamp': return stampTile;
    default: return keyFace;
  }
}

const cache = new Map<string, HTMLCanvasElement>();

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  let image = cache.get(id);
  if (!image) {
    const body = scene(id);
    image = layer(N, N, () =>
      drawOn(c, () => {
        resetSeed(id === 'main' ? 4471 : 7281);
        draw = body;
        plate(id === 'main' ? '#f4e6bb' : '#f4e6bb');
      }),
    );
    cache.set(id, image);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, size, size);
  ctx.restore();
  void logo;
  void dial;
  void star;
  void shade;
  void wear;
  void v;
}
