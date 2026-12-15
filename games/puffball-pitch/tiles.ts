import { at, box, c, dot, drawOn, G, ink, path, resetSeed, text, white } from './art/pen';
import { portrait } from './art/captains';
import { can, medal, boost } from './art/prizes';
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
  'potting-end': ['#2b93d8', '#8fd8f2'],
  'glasshouse-lane': ['#8fb9c9', '#cfe4e6'],
  'beanpole-common': ['#f2a24a', '#fbe6a8'],
};
const kits: Record<string, string[]> = {
  clod: ['#8c3a73', '#f0dcb4'],
  pip: ['#ff8a1f', '#ffd24d'],
  sprig: ['#5fae3e', '#d9f0a8'],
  morel: ['#c69a63', '#f6dfae'],
};

function groundscape(arena: string, size: number) {
  const [top, bottom] = skies[arena];
  box(0, 0, size, size, G(0, size * 0.6, top, bottom));
  if (arena === 'potting-end') {
    for (let x = 0; x < size; x += size * 0.17) dot(x + size * 0.08, size * 0.55, size * 0.07, '#5f9a5c');
    dot(size * 0.8, size * 0.16, size * 0.1, '#ffe045');
  } else if (arena === 'glasshouse-lane') {
    for (let x = -size; x < size * 2; x += size * 0.4)
      path(`M${x} ${size * 0.58} L${x + size * 0.16} 0 L${x + size * 0.38} 0 L${x + size * 0.22} ${size * 0.58}Z`, '#cfe6ea55');
    box(0, size * 0.54, size, size * 0.05, '#5f7383');
    for (let i = 0; i < 5; i++) path(`M${size * (0.1 + i * 0.18)} ${size * 0.12} l${-size * 0.02} ${size * 0.12}`, null, '#ffffff99', size * 0.013);
  } else {
    for (let x = size * 0.12; x < size * 0.95; x += size * 0.24)
      path(`M${x} ${size * 0.56} l0 ${-size * 0.4}`, null, '#8a6a44', size * 0.028);
    for (let i = 0; i < 5; i++) dot(size * (0.16 + i * 0.18), size * (0.38 + (i % 2) * 0.07), size * 0.04, '#6f9a3a');
  }
  box(0, size * 0.6, size, size * 0.4, '#7fb838');
  for (let i = 2; i < 6; i += 3) box(size * (i * 0.16), size * 0.6, size * 0.16, size * 0.4, '#5da832');
  path(`M${size * 0.08} ${size * 0.96} L${size * 0.08} ${size * 0.7} L${size * 0.3} ${size * 0.68}`, null, white, size * 0.022);
  path(`M${size * 0.92} ${size * 0.96} L${size * 0.92} ${size * 0.7} L${size * 0.7} ${size * 0.68}`, null, white, size * 0.022);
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
  head(id, size * 0.5, size * 0.56, size / 145);
  box(size * 0.06, size * 0.84, size * 0.88, size * 0.1, '#00000033');
}

function cupTile(size: number) {
  box(0, 0, size, size, G(0, size, '#1d4a86', '#0e2749'));
  for (let i = 0; i < 3; i++) {
    const y = size * (0.26 + i * 0.2);
    box(size * 0.1, y - size * 0.055, size * 0.6, size * 0.11, ['#3f86d8', '#2f6bb0', '#1f4d86'][i], ink, size * 0.008, size * 0.02);
    text(String(i + 1), size * 0.16, y - size * 0.045, size * 0.1, white, size * 0.2);
  }
  at(size * 0.68, size * 0.52, size / 130, () => can(0, 0, 1.7), 0, 1);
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
      box(0, 0, size, size, G(0, size * 0.62, '#2b93d8', '#a6e2f2'));
      for (let x = 0; x < size; x += size * 0.055) dot(x, size * 0.42 + ((x * 7) % 9), size * 0.022, ['#c4564a', '#4d7f8f', '#d9a03f', '#7c6a9a'][Math.floor((x / size) * 7) % 4]);
      box(0, size * 0.48, size, size * 0.05, '#3f4954');
      box(0, size * 0.53, size, size * 0.03, '#e8d6a8');
      box(0, size * 0.56, size, size * 0.44, '#7fb838');
      for (let i = 0; i < 3; i++) box(size * (0.08 + i * 0.34), size * 0.56, size * 0.16, size * 0.44, '#5da832');
      head('clod', size * 0.13, size * 0.9, size / 400);
      head('pip', size * 0.87, size * 0.88, size / 410);
      at(size * 0.5, size * 0.29, 1, () => {
        word('PUFFBALL', 0, -size * 0.055, size * 0.155, size * 0.86, 'gold', null, 0, 0.17, size * 0.028);
        word('PITCH', -size * 0.02, size * 0.07, size * 0.1, size * 0.42, 'ice', null, 0, 0.18, size * 0.035);
      });
      at(size * 0.5, size * 0.44, size / 190, () => puffball(0, 0, 38, 0.3), 0, 1);
      return;
    }
    if (id === 'garden-cup') return cupTile(size);
    if (id === 'trophy-cabinet') return cabinetTile(size);
    if (id === 'how-to-play') return coachTile(size);
    const [captainId, arena] = id.split('~');
    if (arena && skies[arena]) {
      groundscape(arena, size);
      box(size * 0.5, size * 0.9, size * 0.9, size * 0.14, '#3f7a36aa');
      head(captainId, size * 0.62, size * 0.74, size / 200);
      at(size * 0.24, size * 0.78, size / 150, () => boost(0, 0, 1 + (captainId.length % 3), 0.9), 0, 1);
      return;
    }
    if (kits[id]) return captainTile(id, size);
    if (!skies[id]) return captainTile('clod', size);
    groundscape(id, size);
    at(size * 0.5, size * 0.4, size / 320, () => puffball(0, 0, 40, 0.3), 0, 1);
  });
}
