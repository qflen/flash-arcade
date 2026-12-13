import type { RoomDef, RoomState } from './types';
import { INK, LAMP, NIGHT, type Pt, RUST, SEPIA, SHEET, VERD, coffeeRing, ellipsePath, hatch, inkCircle, inkLine, inkPoly, pathOf, rectPts, rgba, rng, sprite, wash } from './ink';
import { nibText, nibWidth, pencil, typeText } from './letters';
import { Persp, clockFace, clockHands, drawShell, inked, lampPool, roomCanvas, shade } from './room-kit';
import { odoSketch } from './wren';

/** Dial symbols, in the order a dial cycles through them. */
export const SYMBOLS = ['sun', 'moon', 'star'] as const;
const TARGET = [1, 2, 0]; // moon, star, sun
const P = new Persp(236, 104, 724, 370, 480, 240, 1.95);
const IRON = '#5a5f62';
const BRASS = '#c9a04a';

const DOOR = { d0: 0.08, d1: 0.5, v0: 0.1 };
const doorAt = (u: number, v: number): Pt => P.right(DOOR.d0 + (DOOR.d1 - DOOR.d0) * u, DOOR.v0 + (1 - DOOR.v0) * v);
const doorPts = (): Pt[] => [doorAt(0, 0), doorAt(1, 0), doorAt(1, 1), doorAt(0, 1)];
const LOCK = [doorAt(0.18, 0.4), doorAt(0.86, 0.4), doorAt(0.86, 0.56), doorAt(0.18, 0.56)];
const dialPos = (i: number): Pt => doorAt(0.3 + i * 0.22, 0.48);
const ALC = { x0: 598, x1: 702, top: 138, base: 370 };
const alcovePts = (): Pt[] => {
  const pts: Pt[] = [[ALC.x0, ALC.base], [ALC.x0, ALC.top + 52]];
  const cx = (ALC.x0 + ALC.x1) / 2, r = (ALC.x1 - ALC.x0) / 2;
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI + (i / 16) * Math.PI;
    pts.push([cx + Math.cos(a) * r, ALC.top + 52 + Math.sin(a) * 52]);
  }
  pts.push([ALC.x1, ALC.base]);
  return pts;
};
const FIRE = { x0: 250, x1: 392, mantel: 262, base: 370 };
const DESK = { x0: 420, x1: 612, top: 322 };

function bbox(pts: Pt[], pad = 0): { x: number; y: number; w: number; h: number } {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(...xs) + pad - x), h: Math.round(Math.max(...ys) + pad - y) };
}

const L = (g: CanvasRenderingContext2D, pts: Pt[], w = 1.6, seed = 1, color?: string) => inkLine(g, pts, { w, seed, taper: 0.15, color });

/** Sun (rayed disc, lamp wash), moon (paper crescent) or star (five points): never confused at a glance. */
export function drawSymbol(g: CanvasRenderingContext2D, kind: (typeof SYMBOLS)[number], x: number, y: number, r: number, seed = 1): void {
  const w = Math.max(0.7, r * 0.06);
  if (kind === 'sun') {
    wash(g, ellipsePath(x, y, r * 0.55, r * 0.55), LAMP, { alpha: 0.95, seed, gran: 0.1, edge: 1 });
    inkCircle(g, x, y, r * 0.55, { w: w * 1.2, seed });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      inkLine(g, [[x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68], [x + Math.cos(a) * r * (i % 2 ? 0.88 : 1), y + Math.sin(a) * r * (i % 2 ? 0.88 : 1)]], { w: w * 1.3, taper: 0.4, wob: 0, seed: seed + i });
    }
  } else if (kind === 'moon') {
    const p = new Path2D();
    p.arc(x, y, r * 0.8, Math.PI * 0.35, Math.PI * 1.65, false);
    p.arc(x + r * 0.36, y - r * 0.05, r * 0.6, Math.PI * 1.45, Math.PI * 0.55, true);
    p.closePath();
    g.save();
    g.fillStyle = SHEET;
    g.fill(p);
    g.restore();
    wash(g, p, '#d8c48a', { alpha: 0.6, seed, gran: 0.1, edge: 1 });
    g.save();
    g.strokeStyle = INK;
    g.lineWidth = w * 1.4;
    g.lineJoin = 'round';
    g.stroke(p);
    g.restore();
  } else {
    const pts: Pt[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rr = i % 2 ? r * 0.42 : r * 0.95;
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    wash(g, pathOf(pts), '#e8d9a0', { alpha: 0.9, seed, gran: 0, edge: 1 });
    inkPoly(g, pts, { w: w * 1.1, seed, overshoot: 0.5 });
  }
}

let bg: HTMLCanvasElement | null = null;

function background(): HTMLCanvasElement {
  bg ??= roomCanvas(21, (g) => {
    drawShell(g, P, { back: '#b5776a', side: '#a06a5c', floor: SEPIA, ceil: '#8a6a58', walls: 'paper', seed: 22, wainscot: 0.24 });
    lampPool(g, 650, 150, 260, 0.3);
    lampPool(g, 480, 300, 240, 0.25);

    // rug on the floor, worn through in one place
    {
      const rug: Pt[] = [P.floor(0.18, 0.18), P.floor(0.82, 0.18), P.floor(0.86, 0.72), P.floor(0.14, 0.72)];
      inked(g, rug, RUST, { alpha: 0.45, seed: 30, w: 1.2 });
      const in2: Pt[] = [P.floor(0.24, 0.24), P.floor(0.76, 0.24), P.floor(0.79, 0.64), P.floor(0.21, 0.64)];
      inkPoly(g, in2, { w: 0.8, seed: 31, color: rgba(INK, 0.6) });
      for (let i = 0; i < 9; i++) {
        const a = P.floor(0.14 + i * 0.09, 0.72);
        L(g, [a, [a[0] - 2, a[1] + 8]], 0.7, 32 + i);
      }
      const hole = P.floor(0.62, 0.5);
      wash(g, ellipsePath(hole[0], hole[1], 16, 6), SEPIA, { alpha: 0.7, seed: 41 });
    }

    // portrait of Odo in an ornate frame
    {
      const x0 = 258, y0 = 122, x1 = 352, y1 = 236;
      const frame: Pt[] = rectPts(x0 - 12, y0 - 12, x1 - x0 + 24, y1 - y0 + 24);
      inked(g, frame, BRASS, { alpha: 0.75, seed: 50, w: 2.2 });
      for (let i = 0; i < 22; i++) {
        const t = i / 22;
        for (const [a, b] of [[[x0 - 12 + (x1 - x0 + 24) * t, y0 - 6], [x0 - 12 + (x1 - x0 + 24) * t + 3, y0 - 9]], [[x0 - 12 + (x1 - x0 + 24) * t, y1 + 6], [x0 - 12 + (x1 - x0 + 24) * t + 3, y1 + 9]]] as Array<[Pt, Pt]>) L(g, [a, b], 0.8, 51 + i);
      }
      for (const [cx, cy] of [[x0 - 6, y0 - 6], [x1 + 6, y0 - 6], [x0 - 6, y1 + 6], [x1 + 6, y1 + 6]] as Pt[]) inkCircle(g, cx, cy, 6, { w: 1.2, seed: 60 + cx });
      wash(g, pathOf(rectPts(x0, y0, x1 - x0, y1 - y0)), '#5a6a5a', { alpha: 0.6, seed: 61 });
      g.save();
      g.beginPath();
      g.rect(x0, y0, x1 - x0, y1 - y0);
      g.clip();
      odoSketch(g, 280, y1 + 150, 1.6, 62);
      g.restore();
      inkPoly(g, rectPts(x0, y0, x1 - x0, y1 - y0), { w: 1.6, seed: 63 });
      inked(g, rectPts(284, y1 + 16, 42, 10), BRASS, { alpha: 0.8, seed: 64, w: 0.9 });
      L(g, [[x0 + 10, y0 - 12], [305, y0 - 40], [x1 - 10, y0 - 12]], 0.9, 65);
      // pencil graffiti by Wren on the wallpaper
      typeText(g, 'wind me gently', x1 + 20, y0 + 40, { size: 8, seed: 66, color: '#5a5048' });
      pencil(g, [[x1 + 18, y0 + 44], [x1 + 92, y0 + 43]], 67, 0.6);
    }

    // fireplace: stone surround, mantel with a stopped clock, firebox with ashes
    {
      const { x0, x1, mantel, base } = FIRE;
      const sur: Pt[] = [[x0, mantel], [x1, mantel], [x1, base], [x0, base]];
      inked(g, sur, '#a89880', { alpha: 0.6, seed: 70, w: 2 });
      const r = rng(71);
      for (let row = 0; row < 7; row++) {
        const y = mantel + 6 + row * 15;
        L(g, [[x0, y], [x1, y]], 0.6, 72 + row, rgba(INK, 0.5));
        for (let x = x0 + (row % 2) * 12 + 8; x < x1; x += 22 + r() * 6) L(g, [[x, y], [x, y + 15]], 0.6, 80 + row * 9 + x, rgba(INK, 0.5));
      }
      const box: Pt[] = [[x0 + 30, base], [x0 + 30, mantel + 46], [x0 + 46, mantel + 32], [x1 - 46, mantel + 32], [x1 - 30, mantel + 46], [x1 - 30, base]];
      wash(g, pathOf(box), INK, { alpha: 0.86, seed: 90, gran: 0.3 });
      shade(g, box, { angle: 0.7, spacing: 4, w: 0.5, alpha: 0.6, seed: 91, cross: true });
      inkPoly(g, box, { w: 2, seed: 92, open: true });
      // ashes heap and fire dogs
      const ash: Pt[] = [[x0 + 34, base], [x0 + 48, base - 18], [x0 + 70, base - 24], [x1 - 60, base - 20], [x1 - 36, base]];
      wash(g, pathOf(ash), '#a8a096', { alpha: 0.85, seed: 93, gran: 0.4 });
      inkPoly(g, ash, { w: 1, seed: 94, open: true });
      for (let i = 0; i < 14; i++) {
        const x = x0 + 50 + r() * 50, y = base - 6 - r() * 14;
        g.fillStyle = rgba(INK, 0.5);
        g.fillRect(x, y, 1.2, 1.2);
      }
      L(g, [[x0 + 40, base - 4], [x1 - 40, base - 6]], 2.4, 95, IRON);
      // mantel shelf
      const sh: Pt[] = [[x0 - 14, mantel - 10], [x1 + 14, mantel - 10], [x1 + 18, mantel], [x0 - 18, mantel]];
      inked(g, sh, '#6a4024', { alpha: 0.85, seed: 96, w: 2 });
      // mantel clock, stopped; candlestick; a jar of spills
      const mc: Pt[] = [[x1 - 44, mantel - 10], [x1 - 44, mantel - 48], [x1 - 24, mantel - 60], [x1 - 4, mantel - 48], [x1 - 4, mantel - 10]];
      inked(g, mc, '#7a4a2a', { alpha: 0.8, seed: 97, w: 1.5 });
      clockFace(g, x1 - 24, mantel - 34, 12, { seed: 98 });
      clockHands(g, x1 - 24, mantel - 34, 12, 3, 50, 99);
      typeText(g, 'stopped', x1 - 42, mantel - 3, { size: 7, seed: 100, color: '#e8dcc0' });
      inked(g, [[x0 + 4, mantel - 10], [x0 + 4, mantel - 30], [x0 + 16, mantel - 30], [x0 + 16, mantel - 10]], VERD, { alpha: 0.55, seed: 101, w: 1 });
      for (let i = 0; i < 4; i++) L(g, [[x0 + 7 + i * 3, mantel - 30], [x0 + 5 + i * 4, mantel - 44]], 0.8, 102 + i);
    }

    // bookshelf with crooked books, one rust spine
    {
      const x0 = 424, x1 = 574, y0 = 108, y1 = 300;
      const sh: Pt[] = rectPts(x0, y0, x1 - x0, y1 - y0);
      inked(g, sh, '#5a3420', { alpha: 0.8, seed: 110, w: 2.2 });
      const r = rng(111);
      const rows = 4;
      const cols = ['#5f7a6a', '#7a6a4a', '#4a5a6a', '#8a6a3a', '#6a4a5a', '#7f8fa6', '#9a8a6a'];
      for (let k = 0; k < rows; k++) {
        const top = y0 + 8 + k * 46, bot = top + 40;
        L(g, [[x0 + 2, bot + 2], [x1 - 2, bot + 2]], 2.2, 112 + k);
        let x = x0 + 6;
        let n = 0;
        while (x < x1 - 12) {
          const w = 6 + r() * 8, h = 26 + r() * 12;
          const lean = r() < 0.12 ? 8 : 0;
          const book: Pt[] = [[x, bot], [x + lean, bot - h], [x + w + lean, bot - h], [x + w, bot]];
          const c = k === 1 && n === 3 ? RUST : cols[Math.floor(r() * cols.length)];
          wash(g, pathOf(book), c, { alpha: 0.75, seed: 120 + k * 30 + n, gran: 0.1 });
          inkPoly(g, book, { w: 0.8, seed: 121 + k * 30 + n, overshoot: 0.5 });
          if (w > 9) L(g, [[x + 2 + lean * 0.5, bot - h * 0.6], [x + w - 2 + lean * 0.5, bot - h * 0.6]], 0.5, 122 + n);
          x += w + lean + 1;
          n++;
          if (r() < 0.06) x += 14;
        }
      }
      shade(g, [[x1 - 14, y0], [x1, y0], [x1, y1], [x1 - 14, y1]], { angle: 1.2, spacing: 3.5, w: 0.5, seed: 125 });
      // a horology book lies open on top
      typeText(g, 'HOROLOGY', x0 + 20, y0 - 6, { size: 8, seed: 126 });
    }

    // writing desk with the half-written letter
    {
      const { x0, x1, top } = DESK;
      const tp: Pt[] = [[x0 - 8, top], [x1 + 8, top], [x1 + 18, top + 18], [x0 - 18, top + 18]];
      inked(g, tp, '#6a4024', { alpha: 0.82, seed: 130, w: 2 });
      const fr: Pt[] = [[x0 - 18, top + 18], [x1 + 18, top + 18], [x1 + 18, top + 44], [x0 - 18, top + 44]];
      inked(g, fr, '#5a3420', { alpha: 0.85, seed: 131, w: 1.6 });
      for (const k of [0.25, 0.75]) {
        const dx = x0 - 18 + (x1 - x0 + 36) * k;
        inkPoly(g, rectPts(dx - 24, top + 24, 48, 14), { w: 0.9, seed: 132 + k * 10 });
        inkCircle(g, dx, top + 31, 2.4, { w: 0.8, seed: 133 + k * 10 });
      }
      for (const lx of [x0 - 12, x1 + 12]) inked(g, [[lx - 5, top + 44], [lx + 5, top + 44], [lx + 4, top + 82], [lx - 4, top + 82]], '#5a3420', { alpha: 0.85, seed: 134 + lx, w: 1.4, open: true });
      // the letter, inkwell and quill
      g.save();
      g.translate(x0 + 110, top + 4);
      g.rotate(0.06);
      g.fillStyle = SHEET;
      g.fill(pathOf([[0, 0], [56, -2], [60, 12], [2, 14]]));
      inkPoly(g, [[0, 0], [56, -2], [60, 12], [2, 14]], { w: 0.7, seed: 135 });
      for (let i = 0; i < 3; i++) L(g, [[6, 4 + i * 3], [44 - i * 6, 3 + i * 3]], 0.5, 136 + i, rgba(INK, 0.6));
      g.restore();
      inked(g, [[x1 - 40, top + 2], [x1 - 42, top - 12], [x1 - 26, top - 12], [x1 - 28, top + 2]], INK, { alpha: 0.85, seed: 140, w: 1 });
      L(g, [[x1 - 34, top - 10], [x1 - 6, top - 50], [x1 + 2, top - 54]], 1.2, 141);
      for (let i = 0; i < 6; i++) L(g, [[x1 - 18 + i * 3, top - 28 - i * 4], [x1 - 10 + i * 3, top - 32 - i * 4]], 0.6, 142 + i);
    }

    // the alcove (its contents are drawn live)
    {
      const a = alcovePts();
      inkPoly(g, a, { w: 2.6, seed: 150, open: true, overshoot: 2 });
      // sconce
      const sx = (ALC.x0 + ALC.x1) / 2;
      L(g, [[sx - 10, ALC.base - 40], [sx + 10, ALC.base - 40]], 2.4, 151, BRASS);
    }

    // the tower door on the right wall
    {
      const d = doorPts();
      inked(g, d, '#5a3a22', { alpha: 0.82, seed: 160, w: 2.6 });
      shade(g, d, { angle: 1.4, spacing: 4.5, w: 0.6, alpha: 0.5, seed: 161 });
      for (const u of [0.25, 0.5, 0.75]) L(g, [doorAt(u, 0.02), doorAt(u, 0.98)], 0.7, 162 + u * 10, rgba(INK, 0.6));
      for (const v of [0.12, 0.85]) {
        L(g, [doorAt(0.04, v), doorAt(0.9, v)], 3, 165 + v * 10, IRON);
        for (const u of [0.1, 0.5, 0.86]) {
          const p = doorAt(u, v);
          g.fillStyle = INK;
          g.beginPath();
          g.arc(p[0], p[1], 1.8, 0, 7);
          g.fill();
        }
      }
      // carved graffiti on the door
      const c = doorAt(0.2, 0.72);
      typeText(g, 'W+cat', c[0], c[1], { size: 8, seed: 168, color: '#e0cfa8' });
      // brass lock plate
      inked(g, LOCK, BRASS, { alpha: 0.8, seed: 169, w: 1.6 });
      // bare spindle
      const sp = doorAt(0.14, 0.66);
      g.fillStyle = INK;
      g.fillRect(sp[0] - 3, sp[1] - 3, 6, 6);
    }

    // a wall lamp between the bookshelf and the alcove, a coffee ring on the wainscot
    {
      const lx = 585;
      L(g, [[lx, 150], [lx, 180]], 2.4, 170, BRASS);
      inked(g, [[lx - 8, 128], [lx + 8, 128], [lx + 10, 150], [lx - 10, 150]], LAMP, { alpha: 0.8, seed: 171, w: 1.2 });
      coffeeRing(g, 368, 330, 10, 172);
    }
  });
  return bg;
}

function dials(s: RoomState): number[] {
  return s.nums.dials;
}

export const parlour: RoomDef = {
  id: 'parlour',
  name: 'The Parlour',
  intro:
    'At the top of the stair is the master\'s parlour: books, a cold hearth, a portrait of Odo himself scowling kindly through his spectacles.\n\n' +
    'A heavy door leads on up the tower. It has a lock of three dials, and someone has unscrewed its handle.',
  outro: 'The dials click home, the brass handle turns, and cold night air rushes down the last stairway: up to the master\'s star room.',
  views: {
    main: [
      { id: 'portrait', x: 240, y: 104, w: 130, h: 150, label: 'Portrait of the master' },
      { id: 'bookshelf', x: 420, y: 96, w: 158, h: 208, label: 'Bookshelf' },
      { id: 'fireplace', x: FIRE.x0 - 18, y: FIRE.mantel - 64, w: FIRE.x1 - FIRE.x0 + 36, h: FIRE.base - FIRE.mantel + 70, label: 'Fireplace' },
      { id: 'ashes', x: FIRE.x0 + 32, y: FIRE.base - 30, w: FIRE.x1 - FIRE.x0 - 64, h: 32, label: 'Ashes in the grate' },
      { id: 'poker', x: FIRE.x1 + 2, y: FIRE.mantel + 2, w: 26, h: FIRE.base - FIRE.mantel + 6, label: 'Fire poker', when: (s) => !s.flags.poker },
      { id: 'coat', x: 56, y: 112, w: 100, h: 332, label: 'Coat stand' },
      { id: 'desk', x: DESK.x0 - 20, y: DESK.top - 14, w: DESK.x1 - DESK.x0 + 40, h: 100, label: 'Writing desk' },
      { id: 'candle', x: DESK.x0 + 38, y: DESK.top - 46, w: 36, h: 50, label: 'Candle stub', when: (s) => !s.flags.candle },
      { id: 'alcove', ...bbox(alcovePts(), 4), label: (s) => (s.flags.lit ? 'Painted alcove' : 'Dark alcove') },
      { id: 'door', ...bbox(doorPts(), 2), label: 'Tower door' },
      { id: 'doorlock', ...bbox(LOCK, 8), label: 'Three-dial lock' },
    ],
    mural: [],
    dials: [0, 1, 2].map((i) => ({ id: 'dial' + i, x: 260 + i * 160, y: 120, w: 120, h: 170, label: 'Turn dial ' + (i + 1) })),
  },
  initial: () => ({ flags: {}, nums: { dials: [0, 0, 0] } }),
  interact(a, id, item) {
    const s = a.s;
    switch (id) {
      case 'portrait':
        if (item) return false;
        a.say('Master Odo, painted twenty years ago. A brass plate reads: "Time is a riddle. Wind it gently." Very him.');
        return true;
      case 'bookshelf':
        if (item) return false;
        a.say('Horology, astronomy, a well-thumbed book of riddles. Nothing tucked behind them; I checked.');
        return true;
      case 'fireplace':
        if (item) return false;
        a.say('The fire went out hours ago. Odd: the grate is heaped with ashes, as if something were buried in them.');
        return true;
      case 'ashes':
        if (item === 'poker') {
          if (s.flags.handle) {
            a.say('Nothing else in there but soot.');
            return true;
          }
          a.solve('handle');
          a.sfx('scrape');
          a.give('handle');
          a.say('You rake through the ashes with the poker and drag out... a brass door handle! Sooty, but whole.');
          return true;
        }
        if (item) return false;
        a.say(s.flags.handle ? 'Just ashes now.' : 'Something with a brass corner pokes out of the ashes. They\'re still warm underneath; I\'m not digging in with my hands.');
        return true;
      case 'poker':
        a.solve('poker');
        a.give('poker');
        a.say('You take the fire poker. Long, iron, with a hooked tip.');
        return true;
      case 'coat':
        if (item) return false;
        if (!s.flags.matches) {
          a.solve('matches');
          a.give('matches');
          a.say('The master\'s old coat. In the pocket: a box of matches and a toffee wrapper.');
        } else a.say('Just the coat and the toffee wrapper now.');
        return true;
      case 'desk':
        if (item) return false;
        a.say('A letter, half written: "...and if the girl is half as sharp as I think, she\'ll be on the roof by one o\'clock." Hmm.');
        return true;
      case 'candle':
        a.solve('candle');
        a.give('candle');
        a.say('A candle stub in a brass dish. Unlit, of course.');
        return true;
      case 'alcove':
        if (s.flags.lit) {
          if (item) return false;
          a.goto('mural');
          a.say('A painted mural of the sky. Beneath it the master has lettered: "First the moon climbs, then the stars wake, last the sun comes home."');
          return true;
        }
        if (item === 'lit-candle') {
          a.remove('lit-candle');
          a.solve('lit');
          a.sfx('match');
          a.goto('mural');
          a.say('You set the candle in the alcove\'s sconce. The dark wall blooms into a painted sky with words beneath it.');
          return true;
        }
        if (item === 'candle') {
          a.say('An unlit candle won\'t help in there. I need a flame.');
          return true;
        }
        if (item) return false;
        a.say('An alcove, pitch dark. I think there\'s something painted on the wall, but I can\'t make it out without a light.');
        return true;
      case 'doorlock':
        if (item) return false;
        a.goto('dials');
        a.say(s.flags.dials ? 'The dials are set: moon, star, sun. The lock is open.' : 'Three brass dials, each showing a sun, a moon or a star.');
        return true;
      case 'door':
        if (item === 'handle') {
          a.remove('handle');
          a.solve('fitted');
          a.sfx('click');
          if (s.flags.dials) {
            a.sfx('unlock');
            a.complete();
          } else a.say('The handle slides onto the spindle. It turns, but the dial lock still holds the door fast.');
          return true;
        }
        if (item) return false;
        if (s.flags.fitted && s.flags.dials) {
          a.complete();
          return true;
        }
        if (s.flags.dials) a.say('The lock is open, but without a handle I can\'t turn the latch. Just a bare square spindle.');
        else if (s.flags.fitted) a.say('The handle turns, but the three-dial lock still holds.');
        else a.say('The door up the tower. A three-dial lock, and the handle has been taken off, leaving a bare square spindle.');
        return true;
    }
    const m = /^dial(\d)$/.exec(id);
    if (m) {
      if (item) return false;
      if (s.flags.dials) {
        a.say('The lock is already open. Best not to scramble it.');
        return true;
      }
      const i = Number(m[1]);
      dials(s)[i] = (dials(s)[i] + 1) % SYMBOLS.length;
      if (dials(s).every((v, k) => v === TARGET[k])) {
        a.solve('dials');
        a.sfx('unlock');
        a.say(s.flags.fitted ? 'Moon, star, sun. Clunk! The lock opens, and the handle is already in place.' : 'Moon, star, sun. Clunk! Something inside the lock gives way. Now for that missing handle.');
        if (s.flags.fitted) a.complete();
      } else {
        a.sfx('dial');
        a.say(`Dial ${i + 1} now shows the ${SYMBOLS[dials(s)[i]]}.`);
      }
      return true;
    }
    return false;
  },
  hints: [
    { done: (s) => !!s.flags.lit || !!s.flags.dials || s.inv.includes('lit-candle'), text: 'The alcove is too dark to see. You need a lit candle: take the candle from the desk and the matches from the coat on the stand, then combine them.' },
    { done: (s) => !!s.flags.lit || !!s.flags.dials, text: 'Use the lit candle on the dark alcove.' },
    { done: (s) => !!s.flags.dials, text: 'The mural says: moon, then stars, then sun. Set the three dials on the tower door in that order.' },
    { done: (s) => !!s.flags.handle || !!s.flags.fitted, text: 'The door handle is hidden in the fireplace ashes. Use the fire poker on them.' },
    { done: () => false, text: 'Use the brass handle on the tower door.' },
  ],
  draw(g, s, t) {
    g.drawImage(background(), 0, 0);
    const alc = pathOf(alcovePts());
    if (s.flags.lit) {
      sprite(g, 'pl-mural', 0, 0, [ALC.x0 - 4, ALC.top - 4, ALC.x1 - ALC.x0 + 8, ALC.base - ALC.top + 8], (c) => {
        c.save();
        c.clip(alc);
        wash(c, alc, NIGHT, { alpha: 0.55, seed: 200, gran: 0.3, dx: 0, dy: 0 });
        wash(c, pathOf(rectPts(ALC.x0, ALC.base - 110, ALC.x1 - ALC.x0, 110)), LAMP, { alpha: 0.35, seed: 201, gran: 0.2, dx: 0, dy: 0 });
        c.restore();
        drawSymbol(c, 'moon', 626, 186, 18, 202);
        drawSymbol(c, 'star', 662, 212, 9, 203);
        drawSymbol(c, 'star', 640, 236, 7, 204);
        drawSymbol(c, 'star', 676, 252, 7, 205);
        drawSymbol(c, 'sun', 650, 292, 20, 206);
        inkPoly(c, alcovePts(), { w: 2.6, seed: 150, open: true, overshoot: 2 });
      });
      lampPool(g, 650, 330, 90, 0.4 + 0.06 * Math.sin(t * 9));
      const cx = (ALC.x0 + ALC.x1) / 2, cy = ALC.base - 44;
      const f = Math.sin(t * 13) * 1.2;
      const fl: Pt[] = [[cx + f * 0.3, cy - 30 - f], [cx + 4, cy - 21], [cx, cy - 17], [cx - 4, cy - 21]];
      sprite(g, 'pl-sconce-candle', cx, cy, [-8, -20, 16, 22], (c) => inked(c, [[-4, 0], [-4, -16], [4, -16], [4, 0]], SHEET, { alpha: 0.95, seed: 210, w: 1 }));
      wash(g, pathOf(fl), LAMP, { alpha: 0.95, seed: 211, gran: 0, edge: 0 });
      inkLine(g, [...fl, fl[0]], { w: 0.8, taper: 0.05, wob: 0.2, seed: 212 });
    } else {
      sprite(g, 'pl-dark', 0, 0, [ALC.x0 - 4, ALC.top - 4, ALC.x1 - ALC.x0 + 8, ALC.base - ALC.top + 8], (c) => {
        wash(c, alc, INK, { alpha: 0.82, seed: 220, gran: 0.3, dx: 0, dy: 0 });
        hatch(c, alc, [ALC.x0, ALC.top, ALC.x1, ALC.base], { angle: 0.8, spacing: 4, w: 0.6, alpha: 0.7, seed: 221, cross: true });
        inkPoly(c, alcovePts(), { w: 2.6, seed: 150, open: true, overshoot: 2 });
      });
      // a pair of spider's eyes: you can't see a thing in there
      if ((t % 4.2) > 0.15) {
        g.fillStyle = rgba(LAMP, 0.8);
        g.fillRect(660, 214, 2, 2);
        g.fillRect(666, 214, 2, 2);
      }
    }
    // brass corner in the ashes and a glowing ember
    if (!s.flags.handle) {
      sprite(g, 'pl-corner', FIRE.x0 + 84, FIRE.base - 18, [-10, -8, 22, 16], (c) => {
        c.rotate(-0.4);
        inked(c, [[-7, -3], [8, -3], [8, 4], [-7, 4]], BRASS, { alpha: 0.9, seed: 230, w: 1 });
      });
      const a = Math.max(0, Math.sin(t * 1.7 + 1));
      if (a > 0.1) {
        const gx = FIRE.x0 + 92, gy = FIRE.base - 22;
        inkLine(g, [[gx - 6 * a, gy], [gx + 6 * a, gy]], { w: 0.8, wob: 0, seed: 231, color: rgba('#fff3c0', a) });
        inkLine(g, [[gx, gy - 6 * a], [gx, gy + 6 * a]], { w: 0.8, wob: 0, seed: 232, color: rgba('#fff3c0', a) });
      }
      g.fillStyle = rgba(RUST, 0.6 + 0.3 * Math.sin(t * 3));
      g.beginPath();
      g.ellipse(FIRE.x0 + 58, FIRE.base - 6, 5, 2.5, 0, 0, 7);
      g.fill();
    }
    if (!s.flags.poker) {
      sprite(g, 'pl-poker', 0, 0, [FIRE.x1, FIRE.mantel, 32, FIRE.base - FIRE.mantel + 12], (c) => {
        const x = FIRE.x1 + 14;
        inkLine(c, [[x - 2, FIRE.mantel + 14], [x + 4, FIRE.base + 4]], { w: 3, taper: 0.05, seed: 240 });
        inkLine(c, [[x + 4, FIRE.base + 4], [x + 10, FIRE.base - 2]], { w: 2.4, taper: 0.2, seed: 241 });
        inked(c, [[x - 6, FIRE.mantel + 4], [x + 2, FIRE.mantel + 4], [x + 2, FIRE.mantel + 16], [x - 6, FIRE.mantel + 16]], BRASS, { alpha: 0.85, seed: 242, w: 1 });
      });
    }
    if (!s.flags.candle) {
      sprite(g, 'pl-candle', DESK.x0 + 56, DESK.top - 2, [-20, -44, 40, 48], (c) => {
        inked(c, [[-13, 0], [13, 0], [10, 4], [-10, 4]], BRASS, { alpha: 0.85, seed: 250, w: 1.1 });
        inked(c, [[-5, 0], [-5, -24], [5, -24], [5, 0]], SHEET, { alpha: 0.95, seed: 251, w: 1.2 });
        inkLine(c, [[0, -24], [1, -30]], { w: 1, seed: 252 });
      });
    }
    // the coat stand with the master's coat
    sprite(g, 'pl-coat', 0, 0, [40, 100, 130, 350], (c) => {
      const x = 104;
      inkLine(c, [[x, 120], [x + 2, 430]], { w: 3.2, taper: 0.03, seed: 260 });
      for (const dx of [-26, 26]) inkLine(c, [[x + 1, 424], [x + dx, 440]], { w: 2.6, taper: 0.1, seed: 261 + dx });
      inkLine(c, [[x - 18, 132], [x, 124], [x + 18, 132]], { w: 2, taper: 0.2, seed: 262 });
      const coat: Pt[] = [[x - 8, 134], [x + 12, 132], [x + 28, 180], [x + 34, 330], [x + 10, 340], [x - 22, 334], [x - 26, 200]];
      inked(c, coat, '#4a4a3a', { alpha: 0.82, seed: 263, w: 1.8 });
      shade(c, [[x + 10, 140], [x + 28, 180], [x + 34, 330], [x + 10, 340]], { angle: 1.25, spacing: 4, w: 0.6, seed: 264 });
      inkLine(c, [[x - 18, 250], [x + 2, 252], [x + 2, 274], [x - 16, 272]], { w: 1, seed: 265 });
      inked(c, [[x - 14, 126], [x + 16, 126], [x + 12, 108], [x - 10, 108]], '#3a3a40', { alpha: 0.85, seed: 266, w: 1.4 });
      inkLine(c, [[x - 22, 126], [x + 22, 126]], { w: 2, seed: 267 });
      inked(c, [[x - 6, 110], [x + 8, 110], [x + 8, 104], [x - 6, 104]], RUST, { alpha: 0.6, seed: 268, w: 0.7 });
    });
    // dials on the lock plate, and the fitted handle
    for (let i = 0; i < 3; i++) {
      const [x, y] = dialPos(i);
      sprite(g, 'pl-dial-' + i + '-' + SYMBOLS[dials(s)[i]], x, y, [-11, -11, 22, 22], (c) => {
        wash(c, ellipsePath(0, 0, 8, 8), '#3a4656', { alpha: 0.85, seed: 270 + i, gran: 0, edge: 0 });
        inkCircle(c, 0, 0, 8.5, { w: 1.1, seed: 271 + i });
        drawSymbol(c, SYMBOLS[dials(s)[i]], 0, 0, 6.5, 272 + i);
      });
    }
    if (s.flags.fitted) {
      const sp = doorAt(0.14, 0.66);
      sprite(g, 'pl-handle', sp[0], sp[1], [-8, -10, 34, 20], (c) => {
        inked(c, [[-5, -7], [5, -7], [5, 7], [-5, 7]], BRASS, { alpha: 0.9, seed: 280, w: 1 });
        inked(c, [[2, -3], [22, -1], [24, 3], [2, 3]], BRASS, { alpha: 0.9, seed: 281, w: 1.1 });
      });
    }
  },
  drawCloseup(g, s) {
    if (s.view === 'mural') {
      sprite(g, 'pl-mural-close', 0, 0, [150, 40, 660, 380], (c) => {
        const arch: Pt[] = [[220, 330], [220, 140]];
        for (let i = 0; i <= 24; i++) {
          const a = Math.PI + (i / 24) * Math.PI;
          arch.push([480 + Math.cos(a) * 260, 140 + Math.sin(a) * 84]);
        }
        arch.push([740, 330]);
        const p = pathOf(arch);
        wash(c, p, NIGHT, { alpha: 0.6, seed: 300, gran: 0.35, dx: 0, dy: 0 });
        c.save();
        c.clip(p);
        wash(c, pathOf(rectPts(220, 230, 520, 110)), LAMP, { alpha: 0.32, seed: 301, gran: 0.3, dx: 0, dy: 0 });
        c.restore();
        inkPoly(c, arch, { w: 2.4, seed: 302, open: true });
        L(c, [[210, 332], [750, 332]], 2.4, 303);
        // the path the sky takes, in dotted pencil
        for (let i = 0; i < 28; i++) {
          const u = i / 27;
          const x = 300 + u * 360, y = 120 + Math.sin(u * Math.PI) * -30 + u * 140;
          c.fillStyle = rgba(INK, 0.55);
          c.beginPath();
          c.arc(x, y, 1.3, 0, 7);
          c.fill();
        }
        drawSymbol(c, 'moon', 290, 118, 40, 304);
        const r = rng(77);
        for (let i = 0; i < 8; i++) drawSymbol(c, 'star', 400 + r() * 170, 110 + r() * 110, 8 + r() * 9, 305 + i);
        drawSymbol(c, 'sun', 670, 270, 46, 320);
        for (const [x, y, n] of [[240, 80, 'I'], [470, 86, 'II'], [610, 250, 'III']] as Array<[number, number, string]>) {
          inkCircle(c, x, y, 13, { w: 1.2, seed: 330 + x });
          nibText(c, n, x - nibWidth(n, 13, 1) / 2, y + 6, { size: 13, nib: 2.2, track: 1, seed: 331 + x, serif: false, color: RUST });
        }
        const l1 = 'FIRST THE MOON CLIMBS, THEN THE STARS WAKE,';
        const l2 = 'LAST THE SUN COMES HOME.';
        nibText(c, l1, 480 - nibWidth(l1, 17, 2) / 2, 366, { size: 17, nib: 2.8, track: 2, seed: 340 });
        nibText(c, l2, 480 - nibWidth(l2, 17, 2) / 2, 392, { size: 17, nib: 2.8, track: 2, seed: 341 });
      });
      return;
    }
    if (s.view !== 'dials') return;
    sprite(g, 'pl-dials-plate', 0, 0, [180, 50, 600, 360], (c) => {
      const plate: Pt[] = [[214, 78], [746, 74], [750, 330], [210, 334]];
      inked(c, plate, BRASS, { alpha: 0.65, seed: 350, w: 2.6 });
      wash(c, pathOf(plate), VERD, { alpha: 0.18, seed: 351, gran: 0.5 });
      hatch(c, pathOf([[650, 78], [746, 74], [750, 330], [660, 334]]), [640, 70, 760, 340], { angle: 1.2, spacing: 5, w: 0.6, alpha: 0.5, seed: 352 });
      for (const [x, y] of [[234, 96], [726, 94], [232, 314], [730, 312]] as Pt[]) {
        inkCircle(c, x, y, 6, { w: 1.2, seed: 353 + x });
        L(c, [[x - 4, y - 1], [x + 4, y + 1]], 1, 354 + x);
      }
      for (let i = 0; i < 3; i++) {
        const x = 320 + i * 160;
        wash(c, ellipsePath(x, 205, 66, 66), BRASS, { alpha: 0.6, seed: 360 + i });
        inkCircle(c, x, 205, 66, { w: 2.4, seed: 361 + i });
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          L(c, [[x + Math.cos(a) * 60, 205 + Math.sin(a) * 60], [x + Math.cos(a) * 66, 205 + Math.sin(a) * 66]], 1, 362 + k + i * 30);
        }
        wash(c, ellipsePath(x, 205, 50, 50), '#3a4656', { alpha: 0.85, seed: 363 + i, gran: 0.3 });
        inkCircle(c, x, 205, 50, { w: 1.6, seed: 364 + i });
        const tri: Pt[] = [[x, 132], [x - 10, 116], [x + 10, 116]];
        inked(c, tri, RUST, { alpha: 0.9, seed: 365 + i, w: 1.2 });
        typeText(c, String(i + 1), x, 300, { size: 16, seed: 366 + i, align: 'center' });
      }
    });
    for (let i = 0; i < 3; i++) {
      const kind = SYMBOLS[dials(s)[i]];
      sprite(g, 'pl-sym-' + kind, 320 + i * 160, 205, [-46, -46, 92, 92], (c) => drawSymbol(c, kind, 0, 0, 38, 370));
    }
    typeText(g, s.flags.dials ? 'unlocked!' : 'click a dial to turn it', 480, 372, { size: 16, seed: 380, align: 'center', color: s.flags.dials ? VERD : INK });
  },
};
