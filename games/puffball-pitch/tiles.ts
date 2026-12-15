import { at, box, c, dot, drawOn, G, ink, oval, path, resetSeed, star, text, white } from './art/pen';
import { portrait } from './art/captains';
import { boost, can, medal } from './art/prizes';
import { captains, grounds } from './content';
import { puffball } from './art/puffball';
import { word } from './art/lettering';

export const controls = {
  players: ['Player 1', 'Player 2'] as [string, string],
  up: 'Jump',
  down: 'Kick',
  move: 'Move',
};

// One captain on one ground for every pairing: each is an honest deep link into
// the team sheet with that pairing already picked.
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


// The nine pairing scenes, one per honest subject: a save on the line, the
// crowd and hoardings, the cup, rain on the glasshouse, dusk over the bean
// poles, the scoreboard, the mown corner, a power-up close-up, and the captain
// himself. Pairings take them in order, so no scene repeats more than twice.


function head(id: string, x: number, y: number, s: number) {
  at(x, y, s, () => portrait(captains.findIndex((p) => p.name.toLowerCase() === id)));
}
// The Garden Cup: navy board, gold can.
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

// The weather grounds, each as its own scene rather than a sky rectangle: a
// sunny end, rain running down the glasshouse, and dusk over the bean poles.
function sunnyTile(size: number) {
  box(0, 0, size, size, G(0, size, '#2f9be8', '#a8e0f4'));
  dot(size * 0.72, size * 0.2, size * 0.22, '#ffd93b44');
  dot(size * 0.72, size * 0.2, size * 0.16, '#ffd93b');
  box(0, size * 0.5, size, size * 0.16, '#4f8a55');
  for (let x = 0; x < size; x += size * 0.12) dot(x, size * 0.52, size * 0.055, '#3f7a45');
  box(0, size * 0.62, size, size * 0.38, '#93c94e');
  for (let i = 0; i < 3; i++) box(size * (0.04 + i * 0.34), size * 0.62, size * 0.16, size * 0.38, '#6fae36');
  at(size * 0.68, size * 0.62, size / 260, () => puffball(0, 0, 38, 0.3));
}

function rainTile(size: number) {
  box(0, 0, size, size, G(0, size, '#5e93ac', '#9fc9d6'));
  for (let x = -size; x < size * 2; x += size * 0.36)
    path(`M${x} ${size} L${x + size * 0.3} 0 L${x + size * 0.42} 0 L${x + size * 0.12} ${size}Z`, '#cfe6ea44');
  box(0, size * 0.32, size, size * 0.14, '#4f7383');
  box(0, size * 0.46, size, size * 0.54, '#7dbb4a');
  for (let i = 0; i < 3; i++) box(size * (0.05 + i * 0.34), size * 0.46, size * 0.16, size * 0.54, '#64a33c');
  for (let i = 0; i < 26; i++) {
    const x = ((i * 37) % 100) / 100,
      y = ((i * 61) % 100) / 100;
    path(`M${size * x} ${size * y} l${-size * 0.03} ${size * 0.09}`, null, '#eaf7fbcc', size * 0.016);
  }
}

function duskTile(size: number) {
  box(0, 0, size, size, G(0, size, '#8a4a86', '#f6a54c'));
  dot(size * 0.5, size * 0.42, size * 0.17, '#ffe08a');
  box(0, size * 0.44, size, size * 0.12, '#8a6440');
  for (let x = size * 0.06; x < size; x += size * 0.22) {
    path(`M${x} ${size * 0.46} l0 ${-size * 0.34}`, null, '#6b4a2c', size * 0.026);
    dot(x - size * 0.03, size * 0.16, size * 0.045, '#5f8f2f');
  }
  box(0, size * 0.56, size, size * 0.44, '#5f7f3a');
  for (let i = 0; i < 3; i++) box(size * (0.05 + i * 0.34), size * 0.56, size * 0.16, size * 0.44, '#4d6c30');
}

function cupTile(size: number) {
  box(0, 0, size, size, G(0, size, '#1d4a86', '#0e2749'));
  for (let i = 0; i < 3; i++) {
    const y = size * (0.24 + i * 0.18);
    box(size * 0.08, y - size * 0.05, size * 0.56, size * 0.1, ['#3f86d8', '#2f6bb0', '#1f4d86'][i], ink, size * 0.008, size * 0.02);
    text(String(i + 1), size * 0.14, y - size * 0.04, size * 0.09, white, size * 0.18);
  }
  at(size * 0.7, size * 0.52, size / 120, () => can(0, 0, 1.6, false));
  box(size * 0.56, size * 0.4, size * 0.06, size * 0.26, '#fff3b0cc', null, 0, size * 0.01);
}

function cabinetTile(size: number) {
  box(0, 0, size, size, '#8a5a30');
  box(size * 0.08, size * 0.08, size * 0.84, size * 0.84, '#2a1a12', ink, size * 0.012);
  box(size * 0.08, size * 0.48, size * 0.84, size * 0.04, '#c98b4b');
  at(size * 0.33, size * 0.34, size / 110, () => medal(0, true, false), -0.08);
  at(size * 0.68, size * 0.32, size / 120, () => medal(3, true, false), 0.1);
  at(size * 0.5, size * 0.7, size / 130, () => medal(5, true, false), 0.04);
  box(size * 0.1, size * 0.1, size * 0.05, size * 0.8, '#ffffff22');
}

function coachTile(size: number) {
  box(0, 0, size, size, G(0, size, '#2c3d5e', '#141d31'));
  (['A', 'W', 'S'] as const).forEach((key, i) => {
    const x = size * (0.08 + i * 0.3),
      y = size * 0.3,
      w = size * 0.24,
      h = size * 0.26;
    box(x, y, w, h, '#0b1226', ink, size * 0.02, size * 0.04);
    box(x + size * 0.012, y + size * 0.012, w - size * 0.024, h - size * 0.05, white, ink, size * 0.012, size * 0.03);
    text(key, x + w / 2, y + h / 2 - size * 0.015, size * 0.18, '#11264a', w - size * 0.035);
  });
  box(size * 0.08, size * 0.7, size * 0.84, size * 0.08, '#ffce24');
  box(size * 0.08, size * 0.7, size * 0.84, size * 0.02, '#fff3b0');
}

// One pairing, one scene. Twelve pairings take twelve different subjects with
// their own dominant colour, so the strip never reads as one crop retinted.
function pairingTile(captainId: string, arena: string, size: number, seedId: string, crop: number) {
  void seedId;
  const [base, lit] = kits[captainId];
  const [skyTop, skyLit] = skies[arena];
  const net = () => {
    box(0, 0, size * 0.72, size, '#f6fbf8');
    for (let x = 0; x < size * 0.72; x += size * 0.18)
      path(`M${x} 0 L${x} ${size}`, null, '#c6dcd6', size * 0.016);
    for (let y = 0; y < size; y += size * 0.18) path(`M0 ${y} L${size * 0.72} ${y}`, null, '#c6dcd6', size * 0.016);
    box(size * 0.66, 0, size * 0.13, size, white, ink, size * 0.018);
    for (let y = 0; y < size; y += size * 0.18) box(size * 0.66, y, size * 0.13, size * 0.09, '#ff5027');
  };
  switch (crop) {
    case 0: // a save on the line
      box(0, 0, size, size, '#7fbc42');
      net();
      at(size * 0.86, size * 0.5, size / 130, () => puffball(0, 0, 34, 0.4));
      break;
    case 1: // the crowd and the boards
      box(0, 0, size, size * 0.72, '#6d3449');
      for (let y = 0; y < size * 0.7; y += size * 0.13)
        for (let x = (Math.round(y / size) % 2 ? size * 0.05 : 0); x < size; x += size * 0.12)
          dot(x, y + size * 0.06, size * 0.045, ['#d9a03f', '#8fb0bd', '#e8dfc0', '#c98aa8', '#9fd0b0'][Math.floor(x * 3 + y) % 5]);
      box(0, size * 0.72, size, size * 0.16, '#2f6473');
      for (let i = 0; i < 2; i++) box(size * (0.04 + i * 0.48), size * 0.745, size * 0.44, size * 0.11, ['#f0ce60', '#d8ecbd'][i]);
      box(0, size * 0.88, size, size * 0.12, '#93c94e');
      break;
    case 2: // the mown corner
      box(0, 0, size, size, '#93c94e');
      for (let i = 0; i < 5; i++) box(size * (i * 0.21 - 0.06), 0, size * 0.11, size, '#6fae36');
      path(`M${size * 0.1} ${size * 0.9} Q${size * 0.1} ${size * 0.3} ${size * 0.7} ${size * 0.2}`, null, '#fffef2ee', size * 0.028);
      head(captainId, size * 0.3, size * 0.98, size / 240);
      break;
    case 3: // rain on the glasshouse
      box(0, 0, size, size, G(0, size, skyTop, skyLit));
      for (let x = -size; x < size * 2; x += size * 0.4)
        path(`M${x} ${size} L${x + size * 0.26} 0 L${x + size * 0.36} 0 L${x + size * 0.1} ${size}Z`, '#cfe6ea44');
      for (let i = 0; i < 20; i++) {
        const x = ((i * 43) % 100) / 100,
          y = ((i * 67) % 100) / 100;
        path(`M${size * x} ${size * y} l${-size * 0.035} ${size * 0.1}`, null, '#f2fbffdd', size * 0.02);
      }
      head(captainId, size * 0.5, size * 1.02, size / 300);
      break;
    case 4: // dusk over the bean poles
      box(0, 0, size, size, G(0, size, '#8a4a86', skyLit));
      dot(size * 0.5, size * 0.46, size * 0.16, '#ffe08a');
      box(0, size * 0.74, size, size * 0.26, '#4d6c30');
      for (let x = size * 0.08; x < size; x += size * 0.26)
        path(`M${x} ${size * 0.78} l0 ${-size * 0.4}`, null, '#6b4a2c', size * 0.03);
      break;
    case 5: // the scoreboard
      box(0, 0, size, size, G(0, size, '#22344e', '#111d2e'));
      box(size * 0.08, size * 0.2, size * 0.36, size * 0.13, base, ink, size * 0.012, size * 0.03);
      box(size * 0.56, size * 0.2, size * 0.36, size * 0.13, '#ff5027', ink, size * 0.012, size * 0.03);
      text('1:00', size * 0.5, size * 0.46, size * 0.12, white, size * 0.6);
      text('2 - 1', size * 0.5, size * 0.8, size * 0.28, '#ffce24', size * 0.9, ink, size * 0.02);
      break;
    case 6: // the split-flap clock
      box(0, 0, size, size, '#2a2f38');
      ['1', '0', '0'].forEach((digit, i) => {
        const x = size * (0.08 + i * 0.3);
        box(x, size * 0.26, size * 0.22, size * 0.44, '#f4efe0', ink, size * 0.012, size * 0.02);
        box(x, size * 0.47, size * 0.22, size * 0.014, '#8f8a7c');
        text(digit, x + size * 0.11, size * 0.4, size * 0.3, '#2a2f38', size * 0.22);
      });
      dot(size * 0.355, size * 0.42, size * 0.022, '#8f8a7c');
      dot(size * 0.355, size * 0.55, size * 0.022, '#8f8a7c');
      box(size * 0.08, size * 0.78, size * 0.84, size * 0.07, '#ffce24');
      break;
    case 7: // a power-up close-up
      box(0, 0, size, size, G(0, size, '#0f7d86', '#083f4c'));
      for (let i = 0; i < 3; i++)
        at(size * 0.5, size * 0.48, 1, () => oval(0, 0, size * (0.22 + i * 0.11), size * (0.22 + i * 0.11), null, '#91fff244', size * 0.026));
      at(size * 0.5, size * 0.5, size / 90, () => boost(0, 0, 2, 1), 0.12);
      dot(size * 0.8, size * 0.18, size * 0.06, '#ffce24');
      break;
    case 8: // the corner flag and chalk
      box(0, 0, size, size, '#a8d55c');
      for (let i = 0; i < 4; i++) box(size * (i * 0.27 - 0.1), 0, size * 0.14, size, '#8cc447');
      path(`M${size * 0.16} ${size} L${size * 0.16} ${size * 0.42}`, null, '#fffef2', size * 0.04);
      path(`M${size * 0.16} ${size * 0.42} L${size * 0.42} ${size * 0.5} L${size * 0.16} ${size * 0.58}Z`, '#ffce24', ink, size * 0.014);
      break;
    case 9: // a boot and the ball
      box(0, 0, size, size, G(0, size, '#4f9b32', '#3f7a28'));
      for (let i = 0; i < 4; i++) box(size * (i * 0.26 - 0.06), 0, size * 0.13, size, '#3f7a28');
      path(
        `M${size * 0.12} ${size * 0.66} L${size * 0.12} ${size * 0.4} Q${size * 0.24} ${size * 0.34} ${size * 0.4} ${size * 0.42} L${size * 0.72} ${size * 0.58} Q${size * 0.86} ${size * 0.62} ${size * 0.84} ${size * 0.74} L${size * 0.1} ${size * 0.76}Z`,
        white,
        ink,
        size * 0.018,
      );
      path(`M${size * 0.12} ${size * 0.52} L${size * 0.38} ${size * 0.48} L${size * 0.38} ${size * 0.42}`, null, base, size * 0.03);
      at(size * 0.74, size * 0.28, size / 150, () => puffball(0, 0, 34, 0.3));
      break;
    case 10: // the kit on its hanger
      box(0, 0, size, size, '#24406b');
      path(
        `M${size * 0.5} ${size * 0.1} L${size * 0.5} ${size * 0.2} M${size * 0.5} ${size * 0.2} L${size * 0.3} ${size * 0.32} M${size * 0.5} ${size * 0.2} L${size * 0.7} ${size * 0.32}`,
        null,
        '#c9d3e0',
        size * 0.026,
      );
      path(
        `M${size * 0.24} ${size * 0.36} L${size * 0.4} ${size * 0.32} L${size * 0.6} ${size * 0.32} L${size * 0.76} ${size * 0.36} L${size * 0.82} ${size * 0.56} L${size * 0.68} ${size * 0.6} L${size * 0.68} ${size * 0.92} L${size * 0.32} ${size * 0.92} L${size * 0.32} ${size * 0.6} L${size * 0.18} ${size * 0.56}Z`,
        base,
        ink,
        size * 0.018,
      );
      box(size * 0.34, size * 0.34, size * 0.32, size * 0.07, lit);
      star(size * 0.5, size * 0.66, size * 0.11, 5, 0.5, lit, ink, size * 0.012);
      break;
    default: // the captain himself, on his kit colour
      box(0, 0, size, size, G(0, size, lit, base));
      head(captainId, size * 0.5, size * 0.84, size / 205);
      box(0, size * 0.9, size, size * 0.1, '#00000026');
  }
}

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  drawOn(ctx, () => {
    resetSeed(4177);
    if (id === 'main') {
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
      const pair = combos.findIndex(([c, a]) => c === captainId && a === arena);
      return pairingTile(captainId, arena, size, id, pair % 12);
    }
    if (kits[id]) return captainTile(id, size);
    if (!skies[id]) return captainTile('clod', size);
    if (id === 'potting-end') return sunnyTile(size);
    if (id === 'glasshouse-lane') return rainTile(size);
    return duskTile(size);
  });
}
