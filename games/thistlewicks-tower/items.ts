import { BRASS, CREAM, INK, ball, ellipsePath, flat, inked, poly, rod, starPath, wobblyRect } from './flash-art';

export type ItemId =
  | 'spool' | 'magnet' | 'magnet-string' | 'iron-key'
  | 'matches' | 'candle' | 'lit-candle' | 'poker' | 'handle'
  | 'sooty-lens' | 'cloth' | 'clear-lens';

export interface ItemDef {
  name: string;
  desc: string;
  /** Draws the icon centred on (0, 0), roughly 52 px across. */
  draw(g: CanvasRenderingContext2D, t: number): void;
}

const L = 2.5;
const IRON = '#7d8aa3';

function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, r = 3, shade = 0.16): void {
  inked(g, wobblyRect(x, y, w, h, r), fill, { b: { x, y, w, h }, ink: INK, line: L, shade, gloss: false });
}

function spool(g: CanvasRenderingContext2D, s = 1): void {
  g.save();
  g.scale(s, s);
  box(g, -12, -14, 24, 28, '#ff5fa2', 2, 0.2);
  g.strokeStyle = '#c83f7f';
  g.lineWidth = 2;
  g.beginPath();
  for (let y = -9; y < 12; y += 5) {
    g.moveTo(-10, y);
    g.lineTo(10, y + 3);
  }
  g.stroke();
  box(g, -18, -21, 36, 9, '#c98a4b', 4);
  box(g, -18, 12, 36, 9, '#c98a4b', 4);
  g.restore();
}

function magnet(g: CanvasRenderingContext2D, s = 1): void {
  g.save();
  g.scale(s, s);
  const p = new Path2D();
  p.moveTo(-20, 12);
  p.lineTo(-20, -2);
  p.arc(0, -2, 20, Math.PI, 0);
  p.lineTo(20, 12);
  p.lineTo(7, 12);
  p.lineTo(7, -2);
  p.arc(0, -2, 7, 0, Math.PI, true);
  p.lineTo(-7, 12);
  p.closePath();
  inked(g, p, '#ff4d4d', { b: { x: -20, y: -22, w: 40, h: 34 }, ink: INK, line: L, shade: 0.12, gloss: true });
  box(g, -20, 10, 13, 9, '#e6eef8', 2, 0.2);
  box(g, 7, 10, 13, 9, '#e6eef8', 2, 0.2);
  g.restore();
}

function lens(g: CanvasRenderingContext2D, sooty: boolean): void {
  ball(g, 0, 0, 22, 22, BRASS, { line: L, shade: 0.14, gloss: false });
  ball(g, 0, 0, 15, 15, sooty ? '#8d8698' : '#8fe0ff', { line: L, shade: 0.2, gloss: !sooty });
  if (sooty) {
    for (const [x, y, r] of [[-5, 3, 6], [6, -4, 5], [3, 8, 4]]) flat(g, ellipsePath(x, y, r, r * 0.8), '#4a3f55', 0);
  } else {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(-5, -6, 5, 3, -0.6, 0, Math.PI * 2);
    g.fill();
  }
}

function candle(g: CanvasRenderingContext2D, lit: boolean, t: number): void {
  inked(g, ellipsePath(0, 18, 20, 6), BRASS, { b: { x: -20, y: 12, w: 40, h: 12 }, ink: INK, line: L, shade: 0.2, gloss: false });
  box(g, -9, -8, 18, 26, CREAM, 4, 0.2);
  rod(g, [0, -8, 0, -13], 2, INK, INK);
  if (lit) {
    const f = Math.sin(t * 13) * 1.5;
    g.save();
    g.globalAlpha = 0.35;
    g.fillStyle = '#ffe36b';
    g.beginPath();
    g.arc(0, -20, 15, 0, Math.PI * 2);
    g.fill();
    g.restore();
    const fl = new Path2D();
    fl.moveTo(0, -31 - f);
    fl.quadraticCurveTo(9, -17, 0, -12);
    fl.quadraticCurveTo(-9, -17, 0, -31 - f);
    flat(g, fl, '#ff9f1c', L);
    flat(g, ellipsePath(0, -17, 2.5, 4.5), '#fff3a0', 0);
  }
}

export const ITEMS: Record<ItemId, ItemDef> = {
  spool: {
    name: 'Spool of thread',
    desc: 'Strong waxed thread, the kind the master uses for clock weights.',
    draw: (g) => spool(g),
  },
  magnet: {
    name: 'Horseshoe magnet',
    desc: 'A stout little magnet. It snaps eagerly at anything iron.',
    draw: (g) => magnet(g),
  },
  'magnet-string': {
    name: 'Magnet on a string',
    desc: 'A magnet tied to a long length of waxed thread. Perfect for fishing.',
    draw: (g) => {
      rod(g, [-12, -14, 10, -12, 6, 4], 2, '#ff5fa2', INK, true);
      g.save();
      g.translate(-12, -16);
      spool(g, 0.5);
      g.restore();
      g.save();
      g.translate(6, 12);
      magnet(g, 0.6);
      g.restore();
    },
  },
  'iron-key': {
    name: 'Iron key',
    desc: 'A heavy, old-fashioned iron key. Still a little damp from the drain.',
    draw: (g) => {
      g.save();
      g.rotate(-0.6);
      const bow = new Path2D();
      bow.arc(-14, 0, 10, 0, Math.PI * 2);
      bow.moveTo(-10, 0);
      bow.arc(-14, 0, 4, 0, Math.PI * 2, true);
      const shaft = poly([-5, -3.5, 24, -3.5, 24, 12, 19, 12, 19, 7, 15, 7, 15, 11, 11, 11, 11, 3.5, -5, 3.5]);
      inked(g, shaft, IRON, { b: { x: -5, y: -4, w: 29, h: 16 }, ink: INK, line: L, shade: 0.2, gloss: false });
      g.fillStyle = IRON;
      g.fill(bow, 'evenodd');
      g.lineWidth = L;
      g.strokeStyle = INK;
      g.stroke(bow);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(-18, -5, 3, 1.6, -0.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    },
  },
  matches: {
    name: 'Box of matches',
    desc: 'A little box of matches from the master\'s coat. Three left.',
    draw: (g) => {
      g.save();
      g.rotate(-0.15);
      for (const [x, h] of [[-12, 12], [-4, 15]]) {
        box(g, x, -8 - h, 4, h + 4, '#f4cf8a', 1, 0);
        ball(g, x + 2, -9 - h, 3.5, 3.5, '#ff4d4d', { line: 2, gloss: false, shade: 0 });
      }
      box(g, -21, -10, 42, 24, '#4fc3ff', 3, 0.16);
      box(g, -14, -5, 28, 13, BRASS, 2, 0);
      flat(g, starPath(0, 1.5, 6, 0.45), '#ff4d4d', 2);
      g.restore();
    },
  },
  candle: {
    name: 'Candle stub',
    desc: 'A short candle in a brass dish. Unlit.',
    draw: (g, t) => candle(g, false, t),
  },
  'lit-candle': {
    name: 'Lit candle',
    desc: 'A small, brave flame. It throws a warm circle of light.',
    draw: (g, t) => candle(g, true, t),
  },
  poker: {
    name: 'Fire poker',
    desc: 'A long iron poker with a hooked tip.',
    draw: (g) => {
      g.save();
      g.rotate(0.75);
      rod(g, [0, -22, 0, 22, 7, 17], 4, IRON);
      box(g, -6, -32, 12, 13, BRASS, 5, 0.2);
      g.restore();
    },
  },
  handle: {
    name: 'Brass door handle',
    desc: 'A sooty brass lever handle with a square socket. Someone hid it on purpose.',
    draw: (g) => {
      box(g, -16, -10, 20, 20, BRASS, 4, 0.18);
      flat(g, wobblyRect(-9, -3, 6, 6, 1), INK, 0);
      box(g, -2, -5, 26, 10, '#ffdd55', 5, 0.25);
      flat(g, ellipsePath(14, 2, 5, 2.5), '#5a4a5f', 0);
    },
  },
  'sooty-lens': {
    name: 'Sooty lens',
    desc: 'A telescope lens in a brass ring, smeared black with lamp soot.',
    draw: (g) => lens(g, true),
  },
  cloth: {
    name: 'Polishing cloth',
    desc: 'A soft chamois cloth, the kind for polishing glass.',
    draw: (g) => {
      const p = new Path2D();
      p.moveTo(-21, -12);
      p.quadraticCurveTo(0, -21, 21, -10);
      p.lineTo(17, 14);
      p.quadraticCurveTo(0, 21, -19, 12);
      p.closePath();
      inked(g, p, '#ffe36b', { b: { x: -21, y: -18, w: 42, h: 36 }, ink: INK, line: L, shade: 0.16, gloss: false });
      g.strokeStyle = '#d9a82a';
      g.lineWidth = 2.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-9, -11);
      g.quadraticCurveTo(-3, 0, -7, 13);
      g.moveTo(6, -12);
      g.quadraticCurveTo(10, 0, 6, 14);
      g.stroke();
    },
  },
  'clear-lens': {
    name: 'Polished lens',
    desc: 'Spotless now. You can see your own eye in it.',
    draw: (g) => lens(g, false),
  },
};

export interface Combo {
  a: ItemId;
  b: ItemId;
  out: ItemId;
  text: string;
}

export const COMBOS: Combo[] = [
  { a: 'magnet', b: 'spool', out: 'magnet-string', text: 'You tie the magnet to the end of the waxed thread. A fishing line for iron!' },
  { a: 'candle', b: 'matches', out: 'lit-candle', text: 'Scritch. The match flares and the candle takes the flame.' },
  { a: 'sooty-lens', b: 'cloth', out: 'clear-lens', text: 'A few careful circles with the chamois and the lens comes up crystal clear.' },
];

export function findCombo(x: ItemId, y: ItemId): Combo | undefined {
  return COMBOS.find((c) => (c.a === x && c.b === y) || (c.a === y && c.b === x));
}
