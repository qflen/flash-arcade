import { INK, LAMP, type Pt, RUST, SEPIA, SHEET, ellipsePath, inkCircle, inkLine, inkPoly, pathOf, sprite, wash } from './ink';

export type ItemId =
  | 'spool' | 'magnet' | 'magnet-string' | 'iron-key'
  | 'matches' | 'candle' | 'lit-candle' | 'poker' | 'handle'
  | 'sooty-lens' | 'cloth' | 'clear-lens';

export interface ItemDef {
  name: string;
  desc: string;
  /** Draws the ink doodle centred on (0, 0), roughly 40 px across. */
  draw(g: CanvasRenderingContext2D, t: number): void;
}

const IRON = '#6f7a80';
const BRASS = '#c9a04a';
const BOX: [number, number, number, number] = [-30, -30, 60, 60];

function L(g: CanvasRenderingContext2D, pts: Pt[], w = 1.5, seed = 1, taper = 0.2): void {
  inkLine(g, pts, { w, seed, taper, wob: 0.3 });
}

function shape(g: CanvasRenderingContext2D, pts: Pt[], color: string, seed: number, alpha = 0.8, w = 1.4): void {
  wash(g, pathOf(pts), color, { alpha, seed, gran: 0.12, edge: 1.4 });
  inkPoly(g, pts, { w, seed: seed + 1, overshoot: 1.5 });
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number, n = 16): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

function spool(g: CanvasRenderingContext2D, x = 0, y = 0): void {
  shape(g, [[x - 9, y - 11], [x + 9, y - 11], [x + 9, y + 11], [x - 9, y + 11]], '#5f7fa8', 10, 0.8, 0.9);
  for (let k = -9; k < 11; k += 3) L(g, [[x - 9, y + k], [x + 9, y + k + 1]], 0.5, 11 + k);
  shape(g, [[x - 13, y - 15], [x + 13, y - 15], [x + 13, y - 11], [x - 13, y - 11]], SEPIA, 12, 0.85, 1.2);
  shape(g, [[x - 13, y + 11], [x + 13, y + 11], [x + 13, y + 15], [x - 13, y + 15]], SEPIA, 14, 0.85, 1.2);
}

function magnet(g: CanvasRenderingContext2D, x = 0, y = 0, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const outer = arc(0, 0, 14, Math.PI, 0);
  const p = new Path2D();
  p.moveTo(-14, 12);
  p.lineTo(-14, 0);
  p.arc(0, 0, 14, Math.PI, 0);
  p.lineTo(14, 12);
  p.lineTo(6, 12);
  p.lineTo(6, 0);
  p.arc(0, 0, 6, 0, Math.PI, true);
  p.lineTo(-6, 12);
  p.closePath();
  wash(g, p, RUST, { alpha: 0.85, seed: 20, gran: 0.1 });
  L(g, [[-14, 12], [-14, 0], ...outer.slice(1), [14, 12]], 1.6, 21, 0.05);
  L(g, [[-6, 12], [-6, 0], ...arc(0, 0, 6, Math.PI, 0).slice(1), [6, 12]], 1.2, 22, 0.05);
  g.fillStyle = '#ddd4c0';
  g.fillRect(-14, 7, 8, 5);
  g.fillRect(6, 7, 8, 5);
  L(g, [[-14, 7], [-6, 7]], 0.9, 23);
  L(g, [[6, 7], [14, 7]], 0.9, 24);
  L(g, [[-14, 12], [-6, 12]], 1.4, 25);
  L(g, [[6, 12], [14, 12]], 1.4, 26);
  g.restore();
}

function lens(g: CanvasRenderingContext2D, sooty: boolean): void {
  wash(g, ellipsePath(0, 0, 15, 15), BRASS, { alpha: 0.75, seed: 30, gran: 0.1 });
  wash(g, ellipsePath(0, 0, 10.5, 10.5), sooty ? INK : '#c9dde0', { alpha: sooty ? 0.75 : 0.6, seed: 31, gran: sooty ? 0.4 : 0 });
  if (sooty) for (let i = 0; i < 5; i++) L(g, [[-8 + i * 3, -6 + i], [-2 + i * 3, 6 - i]], 1.4, 32 + i);
  else {
    L(g, [[-6, -3], [-2, -7]], 1.2, 38);
    L(g, [[-6, 2], [-5, 0]], 0.9, 39);
  }
  inkCircle(g, 0, 0, 15, { w: 1.5, seed: 40 });
  inkCircle(g, 0, 0, 10.5, { w: 1, seed: 41 });
}

function candleArt(g: CanvasRenderingContext2D): void {
  const dish: Pt[] = [[-16, 12], [16, 12], [12, 17], [-12, 17]];
  shape(g, dish, BRASS, 50, 0.8, 1.2);
  L(g, [[16, 13], [21, 10], [21, 15], [15, 15]], 1, 51);
  const c: Pt[] = [[-6, 12], [-6, -10], [-2, -12], [6, -10], [6, 12]];
  shape(g, c, SHEET, 52, 0.95, 1.3);
  L(g, [[-6, -6], [-8, -2], [-7, 4]], 0.8, 53);
  L(g, [[0, -12], [1, -17]], 1, 54);
}

function flame(g: CanvasRenderingContext2D, t: number): void {
  const f = Math.sin(t * 13) * 1.4;
  const fl: Pt[] = [[1 + f * 0.4, -30 - f], [6, -21], [1, -16], [-4, -21]];
  wash(g, pathOf(fl), LAMP, { alpha: 0.95, seed: 55, gran: 0, edge: 0 });
  inkLine(g, [...fl, fl[0]], { w: 0.9, taper: 0.05, wob: 0.2, seed: 56 });
}

export const ITEMS: Record<ItemId, ItemDef> = {
  spool: {
    name: 'Spool of thread',
    desc: 'Strong waxed thread, the kind the master uses for clock weights.',
    draw: (g) => sprite(g, 'item:spool', 0, 0, BOX, (c) => {
      spool(c);
      L(c, [[9, 2], [18, 8], [14, 16], [19, 20]], 0.7, 15);
    }),
  },
  magnet: {
    name: 'Horseshoe magnet',
    desc: 'A stout little magnet. It snaps eagerly at anything iron.',
    draw: (g) => sprite(g, 'item:magnet', 0, 0, BOX, (c) => magnet(c, 0, 0)),
  },
  'magnet-string': {
    name: 'Magnet on a string',
    desc: 'A magnet tied to a long length of waxed thread. Perfect for fishing.',
    draw: (g) => sprite(g, 'item:magnet-string', 0, 0, BOX, (c) => {
      spool(c, -12, -10);
      L(c, [[-3, -6], [8, -8], [12, -2], [8, 4]], 0.8, 60);
      magnet(c, 10, 14, 0.62);
    }),
  },
  'iron-key': {
    name: 'Iron key',
    desc: 'A heavy, old-fashioned iron key. Still a little damp from the drain.',
    draw: (g) => sprite(g, 'item:iron-key', 0, 0, BOX, (c) => {
      c.save();
      c.rotate(-0.6);
      wash(c, ellipsePath(-12, 0, 8, 8), IRON, { alpha: 0.8, seed: 70, gran: 0.2 });
      inkCircle(c, -12, 0, 8, { w: 1.7, seed: 71 });
      inkCircle(c, -12, 0, 3.4, { w: 1, seed: 72 });
      const shaft: Pt[] = [[-4, -2.5], [18, -2.5], [18, 2.5], [-4, 2.5]];
      shape(c, shaft, IRON, 73, 0.8, 1.2);
      shape(c, [[10, 2.5], [10, 9], [14, 9], [14, 5], [18, 5], [18, 2.5]], IRON, 75, 0.8, 1.1);
      c.restore();
      L(c, [[8, 12], [8, 15]], 0.8, 77);
      L(c, [[12, 15], [12, 19]], 0.8, 78);
    }),
  },
  matches: {
    name: 'Box of matches',
    desc: 'A little box of matches from the master\'s coat. Three left.',
    draw: (g) => sprite(g, 'item:matches', 0, 0, BOX, (c) => {
      const box: Pt[] = [[-16, -4], [12, -8], [16, 8], [-12, 12]];
      shape(c, box, '#c9a46a', 80, 0.85);
      shape(c, [[-13, -1], [9, -4], [11, 2], [-11, 5]], RUST, 82, 0.7, 0.8);
      for (let i = 0; i < 3; i++) {
        L(c, [[-4 + i * 5, -6 - i], [2 + i * 5, -20 - i]], 1.2, 84 + i, 0.05);
        wash(c, ellipsePath(2 + i * 5, -21 - i, 2.2, 2.6), RUST, { alpha: 0.95, seed: 87 + i, gran: 0 });
      }
    }),
  },
  candle: {
    name: 'Candle stub',
    desc: 'A short candle in a brass dish. Unlit.',
    draw: (g) => sprite(g, 'item:candle', 0, 0, BOX, candleArt),
  },
  'lit-candle': {
    name: 'Lit candle',
    desc: 'A small, brave flame. It throws a warm circle of light.',
    draw: (g, t) => {
      sprite(g, 'item:candle', 0, 0, BOX, candleArt);
      flame(g, t);
    },
  },
  poker: {
    name: 'Fire poker',
    desc: 'A long iron poker with a hooked tip.',
    draw: (g) => sprite(g, 'item:poker', 0, 0, BOX, (c) => {
      L(c, [[-20, 20], [14, -14]], 3.2, 90, 0.05);
      L(c, [[14, -14], [19, -19], [22, -14], [18, -10]], 2.4, 91, 0.1);
      L(c, [[-24, 24], [-16, 16]], 5, 92, 0.1);
      L(c, [[-24, 24], [-16, 16]], 2.5, 92, 0.1);
    }),
  },
  handle: {
    name: 'Brass door handle',
    desc: 'A sooty brass lever handle with a square socket. Someone hid it on purpose.',
    draw: (g) => sprite(g, 'item:handle', 0, 0, BOX, (c) => {
      const rose: Pt[] = [[-18, -10], [-6, -10], [-6, 10], [-18, 10]];
      shape(c, rose, BRASS, 100, 0.85);
      c.fillStyle = INK;
      c.fillRect(-14, -3, 5, 5);
      const lever: Pt[] = [[-8, -5], [16, -3], [20, 2], [16, 5], [-8, 4]];
      shape(c, lever, BRASS, 102, 0.85);
      for (let i = 0; i < 4; i++) L(c, [[-4 + i * 5, -2], [-1 + i * 5, 3]], 1.1, 104 + i);
    }),
  },
  'sooty-lens': {
    name: 'Sooty lens',
    desc: 'A telescope lens in a brass ring, smeared black with lamp soot.',
    draw: (g) => sprite(g, 'item:sooty-lens', 0, 0, BOX, (c) => lens(c, true)),
  },
  cloth: {
    name: 'Polishing cloth',
    desc: 'A soft chamois cloth, the kind for polishing glass.',
    draw: (g) => sprite(g, 'item:cloth', 0, 0, BOX, (c) => {
      const cl: Pt[] = [[-16, -10], [4, -16], [16, -6], [12, 12], [-6, 16], [-16, 6]];
      shape(c, cl, '#d9b86a', 110, 0.75);
      L(c, [[-10, -4], [2, 2], [8, 10]], 0.8, 112);
      L(c, [[-4, -12], [0, -2]], 0.7, 113);
      L(c, [[4, -16], [7, -11], [16, -6]], 0.9, 114);
    }),
  },
  'clear-lens': {
    name: 'Polished lens',
    desc: 'Spotless now. You can see your own eye in it.',
    draw: (g) => sprite(g, 'item:clear-lens', 0, 0, BOX, (c) => lens(c, false)),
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

