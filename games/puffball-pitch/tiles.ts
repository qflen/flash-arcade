import { at, box, c, dot, drawOn, G, ink, path, resetSeed, text, white } from './art/pen';
import { portrait } from './art/captains';
import { can, medal } from './art/prizes';
import { captains, grounds } from './content';
import { puffball } from './art/puffball';
import { word } from './art/lettering';

export const controls = {
  players: ['Player 1', 'Player 2'] as [string, string],
  up: 'Jump',
  down: 'Kick',
  move: 'Move',
};

// Wall tiles, in reading order: the four captains, the three grounds, then one
// captain on one ground for every pairing. Each is an honest deep link and each
// gets its own crop and palette so the strip does not read as one repeated icon.
const combos = [
  ['clod', 'glasshouse-lane'],
  ['pip', 'potting-end'],
  ['sprig', 'beanpole-common'],
  ['morel', 'glasshouse-lane'],
  ['clod', 'beanpole-common'],
  ['pip', 'glasshouse-lane'],
  ['sprig', 'potting-end'],
  ['morel', 'potting-end'],
  ['clod', 'potting-end'],
  ['pip', 'beanpole-common'],
  ['sprig', 'glasshouse-lane'],
  ['morel', 'beanpole-common'],
] as const;

export const tiles = [
  ...captains.map(({ name }) => ({
    id: name.toLowerCase(),
    label: name,
    params: { captain: name.toLowerCase() },
  })),
  ...grounds.map(({ id, name }) => ({ id, label: name, params: { arena: id } })),
  ...combos.map(([captain, arena]) => ({
    id: `${captain}~${arena}`,
    label: `${captains[captains.findIndex((p) => p.name.toLowerCase() === captain)].name} on ${
      grounds[grounds.findIndex((g) => g.id === arena)].name
    }`,
    params: { captain, arena },
  })),
  { id: 'garden-cup', label: 'Garden Cup', params: { screen: 'cup' } },
  { id: 'trophy-cabinet', label: 'Trophy cabinet', params: { screen: 'trophies' } },
  { id: 'how-to-play', label: 'How to play', params: { screen: 'coach' } },
];

const skies: Record<string, [string, string]> = {
  'potting-end': ['#1f8ee0', '#74d0f5'],
  'glasshouse-lane': ['#6fb2cc', '#bfe3ec'],
  'beanpole-common': ['#ef8f2c', '#ffd06a'],
};
const kits: Record<string, string[]> = {
  clod: ['#8c3a73', '#f0dcb4'],
  pip: ['#ff8a1f', '#ffd24d'],
  sprig: ['#5fae3e', '#d9f0a8'],
  morel: ['#c69a63', '#f6dfae'],
};

// Zoom, crop side, and which prop lands in frame, all derived from the id, so
// twelve pairings do not read as one icon retinted twelve times.
function variant(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = (h ^ id.charCodeAt(i)) * 16777619;
  const n = Math.abs(h);
  return { zoom: [0.92, 1.06, 1.2, 1.34][n % 4], flip: (n >> 3) % 2 === 1, prop: (n >> 5) % 4 };
}

function head(id: string, x: number, y: number, s: number) {
  at(x, y, s, () => portrait(captains.findIndex((p) => p.name.toLowerCase() === id)));
}

function captainTile(id: string, size: number) {
  const [base, lit] = kits[id];
  box(0, 0, size, size, base);
  at(0, 0, 1, () => {
    c.rotate(-0.34);
    box(-size, -size * 0.1, size * 3, size * 0.22, lit);
  });
  head(id, size * 0.5, size * 0.62, size / 235);
  box(size * 0.06, size * 0.86, size * 0.88, size * 0.08, '#00000022');
}

function cupTile(size: number) {
  box(0, 0, size, size, G(0, size, '#1d4a86', '#0e2749'));
  for (let i = 0; i < 3; i++) {
    const y = size * (0.26 + i * 0.2);
    box(size * 0.1, y - size * 0.055, size * 0.6, size * 0.11, ['#3f86d8', '#2f6bb0', '#1f4d86'][i], ink, size * 0.008, size * 0.02);
    text(String(i + 1), size * 0.16, y - size * 0.045, size * 0.1, white, size * 0.2);
  }
  at(size * 0.68, size * 0.52, size / 130, () => can(0, 0, 1.7));
}

function cabinetTile(size: number) {
  box(0, 0, size, size, '#8a5a30');
  box(size * 0.08, size * 0.08, size * 0.84, size * 0.84, '#2a1a12', ink, size * 0.012);
  box(size * 0.08, size * 0.48, size * 0.84, size * 0.04, '#c98b4b');
  at(size * 0.33, size * 0.34, size / 110, () => medal(0, true), -0.08);
  at(size * 0.68, size * 0.32, size / 120, () => medal(3, true), 0.1);
  at(size * 0.5, size * 0.7, size / 130, () => medal(5, true), 0.04);
}

function coachTile(size: number) {
  box(0, 0, size, size, G(0, size, '#2c3d5e', '#141d31'));
  (['A', 'W', 'S'] as const).forEach((key, i) => {
    box(size * (0.14 + i * 0.24), size * 0.42, size * 0.18, size * 0.18, white, ink, size * 0.014, size * 0.03);
    text(key, size * (0.23 + i * 0.24), size * 0.4, size * 0.12, '#11264a', size * 0.16);
  });
  box(size * 0.12, size * 0.74, size * 0.76, size * 0.06, '#ffce24');
}

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  drawOn(ctx, () => {
    resetSeed(4177);
    if (id === 'main') {
      // The title hero, composed to the square: stand band up top, mown pitch
      // under it, one head in each corner and the word across the middle.
      box(0, 0, size, size * 0.34, G(0, size * 0.34, '#1f8ee0', '#8fd8f2'));
      for (let x = 0; x < size; x += size * 0.05)
        dot(x, size * 0.29 + ((x * 7) % 5), size * 0.023, ['#c4564a', '#4d7f8f', '#d9a03f', '#7c6a9a', '#6d9a55'][Math.floor((x / size) * 9) % 5]);
      box(0, size * 0.3, size, size * 0.035, '#8f9aa4');
      for (let i = 0; i < 3; i++)
        box(size * (0.02 + i * 0.34), size * 0.335, size * 0.3, size * 0.075, ['#f0ce60', '#d8ecbd', '#cd6440'][i]);
      box(0, size * 0.41, size, size * 0.59, '#93c94e');
      for (let i = 0; i < 3; i++) box(size * (0.07 + i * 0.32), size * 0.41, size * 0.15, size * 0.59, '#7fbc42');
      path(`M${size * 0.5} ${size * 0.5} l0 ${size * 0.5}`, null, '#fffef2cc', size * 0.014);
      at(size * 0.5, size * 0.78, 1, () => {
        c.beginPath();
        c.ellipse(0, 0, size * 0.2, size * 0.07, 0, 0, Math.PI * 2);
        c.strokeStyle = '#fffef2cc';
        c.lineWidth = size * 0.014;
        c.stroke();
      });
      head('clod', size * 0.2, size * 1.04, size / 520);
      head('pip', size * 0.81, size * 1.02, size / 530);
      at(size * 0.5, size * 0.17, 1, () => {
        word('PUFFBALL', 0, -size * 0.03, size * 0.15, size * 0.86, 'gold', null, 0, 0.17, size * 0.03);
        word('PITCH', -size * 0.01, size * 0.075, size * 0.095, size * 0.4, 'ice', null, 0, 0.18, size * 0.032);
      });
      at(size * 0.5, size * 0.5, size / 340, () => puffball(0, 0, 38, 0.3));
      return;
    }
    if (id === 'garden-cup') return cupTile(size);
    if (id === 'trophy-cabinet') return cabinetTile(size);
    if (id === 'how-to-play') return coachTile(size);
    const [captainId, arena] = id.split('~');
    if (arena && skies[arena]) {
      const v = variant(id);
      const [top, bottom] = skies[arena];
      // Four shapes, square to square: sky, hoardings, mown pitch, head. Zoom,
      // crop side and the stripe offset all come from the id.
      box(0, 0, size, size * 0.5, G(0, size * 0.5, top, bottom));
      box(0, size * 0.34, size, size * 0.12, ['#6d3449', '#2f6473', '#2f6b3c'][v.prop % 3]);
      for (let i = 0; i < 3; i++)
        box(size * (0.04 + i * 0.34), size * 0.355, size * 0.26, size * 0.09, ['#f0ce60', '#d8ecbd', '#cd6440'][(i + v.prop) % 3]);
      box(0, size * 0.46, size, size * 0.54, '#93c94e');
      for (let i = 0; i < 3; i++)
        box(size * ((i * 0.3 + v.prop * 0.1) % 0.7), size * 0.46, size * 0.14, size * 0.54, '#7fbc42');
      path(`M${v.flip ? size * 0.86 : size * 0.14} ${size} L${v.flip ? size * 0.86 : size * 0.14} ${size * 0.66}`, null, '#fffef2bb', size * 0.022);
      head(captainId, size * (v.flip ? 0.64 : 0.36), size * 0.9, (size / 300) * v.zoom);
      at(size * (v.flip ? 0.26 : 0.74), size * 0.24, size / 300, () => puffball(0, 0, 40, 0.2));
      return;
    }
    if (kits[id]) return captainTile(id, size);
    if (!skies[id]) return captainTile('clod', size);
    const [top, bottom] = skies[id];
    box(0, 0, size, size * 0.5, G(0, size * 0.5, top, bottom));
    if (id === 'potting-end') dot(size * 0.76, size * 0.16, size * 0.1, '#ffe045');
    box(0, size * 0.5, size, size * 0.12, id === 'beanpole-common' ? '#b08a58' : id === 'glasshouse-lane' ? '#4f7383' : '#4f8a55');
    box(0, size * 0.62, size, size * 0.38, '#93c94e');
    for (let i = 0; i < 2; i++) box(size * (0.08 + i * 0.44), size * 0.62, size * 0.18, size * 0.38, '#6fae36');
    at(size * 0.5, size * 0.58, size / 260, () => puffball(0, 0, 38, 0.3));
  });
}
