import { rr } from './art';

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

function spool(g: CanvasRenderingContext2D, s = 1): void {
  g.save();
  g.scale(s, s);
  g.fillStyle = '#e9dcc0';
  g.fillRect(-12, -14, 24, 28);
  g.strokeStyle = 'rgba(120,90,50,0.5)';
  g.lineWidth = 1;
  for (let y = -12; y < 14; y += 3) {
    g.beginPath();
    g.moveTo(-12, y);
    g.lineTo(12, y + 2);
    g.stroke();
  }
  g.fillStyle = '#8a5a2b';
  rr(g, -17, -20, 34, 7, 3);
  g.fill();
  rr(g, -17, 13, 34, 7, 3);
  g.fill();
  g.restore();
}

function magnet(g: CanvasRenderingContext2D, s = 1): void {
  g.save();
  g.scale(s, s);
  g.lineWidth = 11;
  g.strokeStyle = '#c63b32';
  g.beginPath();
  g.arc(0, -2, 13, Math.PI, 0, false);
  g.lineTo(13, 12);
  g.moveTo(-13, -2);
  g.lineTo(-13, 12);
  g.stroke();
  g.fillStyle = '#d5d9de';
  g.fillRect(-18.5, 10, 11, 8);
  g.fillRect(7.5, 10, 11, 8);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(-16, -6, 3, 14);
  g.restore();
}

function lens(g: CanvasRenderingContext2D, sooty: boolean): void {
  g.fillStyle = '#b8862f';
  g.beginPath();
  g.arc(0, 0, 21, 0, Math.PI * 2);
  g.fill();
  const grad = g.createRadialGradient(-6, -6, 2, 0, 0, 17);
  if (sooty) {
    grad.addColorStop(0, '#6a6660');
    grad.addColorStop(1, '#2c2a28');
  } else {
    grad.addColorStop(0, '#e9f7ff');
    grad.addColorStop(1, '#6fa6c9');
  }
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, 16, 0, Math.PI * 2);
  g.fill();
  if (sooty) {
    g.fillStyle = 'rgba(20,18,16,0.6)';
    for (const [x, y, r] of [[-5, 3, 6], [6, -4, 5], [2, 8, 4]]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 11, Math.PI * 1.1, Math.PI * 1.45);
    g.stroke();
  }
}

function candle(g: CanvasRenderingContext2D, lit: boolean, t: number): void {
  g.fillStyle = '#b8862f';
  rr(g, -16, 16, 32, 6, 3);
  g.fill();
  g.fillStyle = '#f3ead2';
  rr(g, -8, -8, 16, 26, 3);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.fillRect(3, -8, 5, 26);
  g.strokeStyle = '#222';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, -8);
  g.lineTo(0, -13);
  g.stroke();
  if (lit) {
    const f = Math.sin(t * 13) * 1.5;
    const grad = g.createRadialGradient(0, -20, 1, 0, -20, 22);
    grad.addColorStop(0, 'rgba(255,210,120,0.55)');
    grad.addColorStop(1, 'rgba(255,210,120,0)');
    g.fillStyle = grad;
    g.fillRect(-22, -42, 44, 44);
    g.fillStyle = '#ffb33b';
    g.beginPath();
    g.moveTo(0, -27 - f);
    g.quadraticCurveTo(6, -16, 0, -12);
    g.quadraticCurveTo(-6, -16, 0, -27 - f);
    g.fill();
    g.fillStyle = '#fff4c8';
    g.beginPath();
    g.ellipse(0, -16, 2, 4, 0, 0, Math.PI * 2);
    g.fill();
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
      g.save();
      g.translate(4, 9);
      magnet(g, 0.7);
      g.restore();
      g.strokeStyle = '#e9dcc0';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(4, 0);
      g.bezierCurveTo(4, -10, -12, -8, -12, -16);
      g.stroke();
      g.save();
      g.translate(-12, -16);
      spool(g, 0.45);
      g.restore();
    },
  },
  'iron-key': {
    name: 'Iron key',
    desc: 'A heavy, old-fashioned iron key. Still a little damp from the drain.',
    draw: (g) => {
      g.save();
      g.rotate(-0.6);
      g.strokeStyle = '#5b6066';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(-14, 0, 8, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#5b6066';
      g.fillRect(-6, -3, 30, 6);
      g.fillRect(14, 3, 4, 8);
      g.fillRect(20, 3, 4, 6);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(-4, -2, 26, 1.5);
      g.restore();
    },
  },
  matches: {
    name: 'Box of matches',
    desc: 'A little box of matches from the master\'s coat. Three left.',
    draw: (g) => {
      g.save();
      g.rotate(-0.15);
      g.fillStyle = '#2f5d8a';
      g.fillRect(-20, -11, 40, 24);
      g.fillStyle = '#f2c14e';
      g.fillRect(-14, -5, 28, 12);
      g.fillStyle = '#c63b32';
      g.beginPath();
      g.arc(0, 1, 4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e3c28e';
      g.fillRect(-12, -20, 3, 12);
      g.fillRect(-4, -22, 3, 14);
      g.fillStyle = '#a83a2a';
      g.fillRect(-12.5, -23, 4, 4);
      g.fillRect(-4.5, -25, 4, 4);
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
      g.fillStyle = '#3d3f44';
      g.fillRect(-2, -26, 4, 46);
      g.strokeStyle = '#3d3f44';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, 20);
      g.lineTo(0, 26);
      g.lineTo(6, 22);
      g.stroke();
      g.fillStyle = '#b8862f';
      rr(g, -5, -30, 10, 10, 4);
      g.fill();
      g.restore();
    },
  },
  handle: {
    name: 'Brass door handle',
    desc: 'A sooty brass lever handle with a square socket. Someone hid it on purpose.',
    draw: (g) => {
      g.fillStyle = '#c9a03f';
      rr(g, -8, -8, 16, 16, 3);
      g.fill();
      g.fillStyle = '#2a1d12';
      g.fillRect(-3, -3, 6, 6);
      g.fillStyle = '#d9b250';
      rr(g, 4, -4, 22, 8, 4);
      g.fill();
      g.fillStyle = 'rgba(40,30,20,0.45)';
      g.fillRect(10, -2, 10, 3);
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
      g.fillStyle = '#e7c66b';
      g.beginPath();
      g.moveTo(-20, -12);
      g.quadraticCurveTo(0, -20, 20, -10);
      g.lineTo(16, 14);
      g.quadraticCurveTo(0, 20, -18, 12);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(120,90,30,0.5)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-10, -12);
      g.quadraticCurveTo(-4, 0, -8, 14);
      g.moveTo(6, -13);
      g.quadraticCurveTo(10, 0, 6, 15);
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
