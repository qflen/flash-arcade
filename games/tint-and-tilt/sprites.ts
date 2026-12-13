/**
 * Hand-authored pixel sprites: the paint blobs (string maps per frame), the
 * jam-jar pebble, the fly, and the colour-blind marks every paint carries.
 */
import { BLUE, MUD, RED, STONE, YELLOW } from './logic';
import { CREAM, INK, RAMP, bitmap, layer, px, type Ctx } from './pal';

/*
 * Legend: o ink outline, l selective outline (the colour's darkest step, where
 * the light hits), 0-2 body ramp, 3 specular. Feet sit on row 14; the drip hangs
 * off the bottom right into row 15.
 */
const FRAMES = {
  idle0: [
    '................',
    '................',
    '..........o.....',
    '.........o2o....',
    '......lll221o...',
    '....ll3322211o..',
    '...l233222111o..',
    '..l22222211111o.',
    '..l22221111111o.',
    '.l222211111110o.',
    '.l221111111100o.',
    '.l211111111000o.',
    '.o111111110000o.',
    '.o111111100000o.',
    '..ooooooooo10o..',
    '...........oo...',
  ],
  idle1: [
    '................',
    '................',
    '................',
    '..........o.....',
    '.....llll2o2o...',
    '...ll33222211o..',
    '..l2332222111o..',
    '.l222222111111o.',
    '.l222211111111o.',
    '.l22111111111100',
    'l2111111111110o.',
    'l2111111111000o.',
    'o1111111110000o.',
    'o1111111000000o.',
    '.oooooooooo10o..',
    '............oo..',
  ],
  squash: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..........o.....',
    '....llllll2oo...',
    '..ll3322222111o.',
    '.l2332222111111o',
    'l222222111111110',
    'l211111111100000',
    'o111111110000000',
    '.oooooooooooo10o',
    '.............oo.',
  ],
  stretchH: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.......ooo......',
    '....lll2222o....',
    '..ll3322221110o.',
    '.l233222211111o.',
    'l2222221111111o.',
    'l22211111111110o',
    'l21111111111000o',
    'o11111111100000o',
    'o11111110000000o',
    '.ooooooooooo10o.',
    '............oo..',
  ],
  stretchV: [
    '................',
    '.......o........',
    '......o2o.......',
    '.....l221o......',
    '....l32211o.....',
    '....l332111o....',
    '...l2322111o....',
    '...l22221111o...',
    '...l22211111o...',
    '...l21111111o...',
    '...l11111110o...',
    '...l11111100o...',
    '...o11111000o...',
    '...o11110000o...',
    '....ooooo10o....',
    '.........oo.....',
  ],
  fuse0: [
    '................',
    '................',
    '................',
    '...........o....',
    '.....llll2o2o...',
    '...ll332222111o.',
    '..l233222221111o',
    '.l2222222111111o',
    'l222221111111110',
    'l221111111111100',
    'l211111111110000',
    'o111111111100000',
    'o111111110000000',
    'o111111100000000',
    '.ooooooooooooo0o',
    '..............o.',
  ],
  fuse1: [
    '................',
    '.........o......',
    '........o2o.....',
    '.....lll2221o...',
    '....l3322211o...',
    '...l23322211o...',
    '...l222221111o..',
    '...l222111111o..',
    '..l2221111111o..',
    '..l2111111110o..',
    '..l21111111100o.',
    '..o11111110000o.',
    '..o11111100000o.',
    '..o11111000000o.',
    '...oooooooo10o..',
    '...........oo...',
  ],
} as const;
export type Frame = keyof typeof FRAMES;

/** Left-eye anchor per frame; the right eye sits 5 px further right and 1 px lower (a lopsided look). */
const EYES: Record<Frame, [number, number]> = {
  idle0: [5, 8], idle1: [5, 8], squash: [5, 10], stretchH: [5, 9], stretchV: [5, 6], fuse0: [5, 8], fuse1: [5, 7],
};

export type Eyes = 'open' | 'blink' | 'happy' | 'alarm' | 'sulk' | 'none';

/** Colour-blind marks: each primary has a shape; a blend wears both of its parents' shapes. */
const MARKS: Record<number, readonly string[]> = {
  [RED]: ['.#.', '###'],
  [YELLOW]: ['.#.', '#.#', '.#.'],
  [BLUE]: ['##', '##'],
};
export function marksOf(color: number): number[] {
  if (color === STONE || color === MUD) return [];
  return [RED, YELLOW, BLUE].filter((p) => color & p);
}
/** Draws the marks for `color` centred on (cx, cy) in colour `c`. */
export function drawMarks(g: Ctx, color: number, cx: number, cy: number, c: string, back?: string): void {
  const ms = marksOf(color).map((m) => MARKS[m]);
  if (!ms.length) return;
  const w = ms.reduce((a, m) => a + m[0].length, 0) + (ms.length - 1);
  let x = Math.round(cx - w / 2);
  for (const m of ms) {
    const y = Math.round(cy - m.length / 2);
    if (back) for (let j = -1; j <= m.length; j++) for (let i = -1; i <= m[0].length; i++) px(g, x + i, y + j, back);
    bitmap(g, m, x, y, { '#': c });
    x += m[0].length + 1;
  }
}

const bodyCache = new Map<string, HTMLCanvasElement>();
function body(color: number, frame: Frame, flip: boolean): HTMLCanvasElement {
  const key = color + frame + flip;
  let c = bodyCache.get(key);
  if (c) return c;
  const [cv, g] = layer(16, 16);
  const R = RAMP[color];
  bitmap(g, FRAMES[frame], 0, 0, { o: INK, l: R[0], '0': R[0], '1': R[1], '2': R[2], '3': R[3] }, flip);
  bodyCache.set(key, cv);
  c = cv;
  return c;
}

export interface BlobOpts {
  frame?: Frame;
  eyes?: Eyes;
  /** Pupil offset in pixels, -1..1 each way. */
  look?: [number, number];
  flip?: boolean;
  marks?: boolean;
}

/** Draws a 16x16 blob with its feet centred on (cx, footY). */
export function drawBlob(g: Ctx, cx: number, footY: number, color: number, o: BlobOpts = {}): void {
  const frame = o.frame ?? 'idle0';
  const flip = o.flip ?? false;
  const x0 = (cx | 0) - 8;
  const y0 = (footY | 0) - 14;
  g.drawImage(body(color, frame, flip), x0, y0);
  const R = RAMP[color];
  let [ex, ey] = EYES[frame];
  if (flip) ex = 16 - ex - 7;
  const [lx, ly] = o.look ?? [0, 0];
  const eyes = o.eyes ?? 'open';
  const e1x = x0 + ex + lx;
  const e2x = e1x + 5;
  const e1y = y0 + ey + ly;
  const e2y = e1y + (flip ? -0 : 0) + 1;
  const pair: Array<[number, number]> = flip ? [[e1x, e1y + 1], [e2x, e2y - 1]] : [[e1x, e1y], [e2x, e2y]];
  if (eyes === 'open') {
    for (const [x, y] of pair) {
      px(g, x, y, INK, 2, 2);
      px(g, x, y, '#ffffff');
    }
  } else if (eyes === 'blink') {
    for (const [x, y] of pair) px(g, x, y + 1, INK, 2, 1);
  } else if (eyes === 'happy') {
    for (const [x, y] of pair) {
      px(g, x - 1, y + 1, INK);
      px(g, x, y, INK, 2, 1);
      px(g, x + 2, y + 1, INK);
    }
  } else if (eyes === 'alarm') {
    for (const [x, y] of pair) {
      px(g, x - 1, y - 1, INK, 4, 4);
      px(g, x, y - 1 + 1, '#ffffff', 2, 2);
      px(g, x + (lx > 0 ? 1 : 0), y + 1, INK);
    }
    px(g, e1x + 3, e1y + 4, INK, 2, 2);
  } else if (eyes === 'sulk') {
    for (const [x, y] of pair) {
      px(g, x, y + 1, INK, 2, 1);
      px(g, x, y, R[0], 2, 1);
    }
    px(g, e1x + 2, e1y + 4, INK, 3, 1);
  }
  if (o.marks !== false && (frame === 'idle0' || frame === 'idle1' || frame === 'fuse1')) {
    drawMarks(g, color, x0 + 8 + (flip ? -1 : 0), y0 + 12, R[3]);
  }
}

const PEBBLE = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '.....ooooo......',
  '...ll33221oo....',
  '..l2332222111o..',
  '.l222222211110o.',
  '.l2221111111100o',
  'o21111111110000o',
  'o11111111100000o',
  'o1111100000000o.',
  '.o0000000000oo..',
  '..oooooooooo....',
  '................',
];
let pebbleC: HTMLCanvasElement | null = null;
/** A jam-jar pebble with its feet on (cx, footY). */
export function drawPebble(g: Ctx, cx: number, footY: number): void {
  if (!pebbleC) {
    const [c, pg] = layer(16, 16);
    const R = RAMP[STONE];
    bitmap(pg, PEBBLE, 0, 0, { o: INK, l: R[1], '0': R[0], '1': R[1], '2': R[2], '3': R[3] });
    // a fleck of quartz and a crack
    px(pg, 9, 9, R[3]);
    px(pg, 5, 11, R[0], 2, 1);
    px(pg, 7, 10, R[0]);
    pebbleC = c;
  }
  g.drawImage(pebbleC, (cx | 0) - 8, (footY | 0) - 14);
}

/** The little fly that circles mud. `t` in seconds. */
export function drawFly(g: Ctx, cx: number, cy: number, t: number, seed: number): void {
  const a = t * 3.1 + seed;
  const x = Math.round(cx + Math.cos(a) * 7 + Math.sin(a * 2.3) * 2);
  const y = Math.round(cy - 6 + Math.sin(a) * 3);
  px(g, x, y, INK, 2, 1);
  if (Math.floor(t * 24) % 2) {
    px(g, x, y - 1, '#c0e0ff');
    px(g, x + 1, y - 2, '#c0e0ff');
  } else px(g, x - 1, y - 1, '#c0e0ff', 2, 1);
}

/** A 7x7 pixel star, filled or empty. */
export function drawStar(g: Ctx, x: number, y: number, on: boolean, small = false): void {
  const rows = small
    ? ['..o..', '.oyo.', 'oyyyo', '.oyo.', 'o.o.o']
    : ['...o...', '..oyo..', 'ooyyyoo', 'oyyyyyo', '.oyyyo.', '.oyoyo.', '.o.o.o.'];
  bitmap(g, rows, x, y, { o: INK, y: on ? '#ffd84a' : '#4a6890' });
  if (on && !small) px(g, x + 3, y + 2, '#fff4a0');
}

/** Bouncing paint-drop pointer; `f` is the frame 0..2. */
export function drawDrop(g: Ctx, x: number, y: number, f: number, color = RED): void {
  const R = RAMP[color];
  const dy = [0, -1, 1][f % 3];
  bitmap(g, ['..o..', '.o2o.', 'o222o', 'o3221', 'o2210', '.ooo.'].map((r) => r.replace(/1$/, 'o').replace(/0$/, 'o')), x, y + dy, {
    o: INK, '1': R[1], '2': R[2], '3': R[3],
  });
}

/** A tiny keycap with a key name in the 3x5 font drawn by the caller. */
export function keycapBox(g: Ctx, x: number, y: number, w: number): void {
  px(g, x, y, INK, w, 9);
  px(g, x + 1, y + 1, '#d7dfe6', w - 2, 6);
  px(g, x + 1, y + 7, '#6f8296', w - 2, 1);
  px(g, x + 1, y + 1, '#ffffff', 1, 1);
}

export { CREAM };

const bigCache = new Map<string, HTMLCanvasElement>();
export type BigFace = 'open' | 'alarm' | 'happy' | 'sulk';
/**
 * A title-size blob (about 30x26): same construction as the 16 px sprites (ink
 * outline broken top-left, three-step shading, specular block, drop tip leaning
 * right, drip off the bottom right) but with room for a proper face.
 */
export function drawBigBlob(g: Ctx, cx: number, footY: number, color: number, face: BigFace, look: number, w = 30, h = 26): void {
  const key = [color, face, look, w, h].join();
  let c = bigCache.get(key);
  if (!c) {
    const [cv, bg] = layer(w + 4, h + 10);
    const R = RAMP[color];
    const ox = 1;
    const oy = 6;
    const top = 0;
    const inside = (i: number, j: number) => {
      if (j < top || j >= h || i < 0 || i >= w) return false;
      const t = (j - top) / (h - 1);
      const hw = (w / 2) * Math.pow(Math.max(0, 1 - (1 - t) * (1 - t)), 0.45) - (j === h - 1 ? 1.5 : 0);
      const cxx = (w - 1) / 2 + (1 - t) * 1.5;
      return Math.abs(i - cxx) <= hw - 0.3;
    };
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if (!inside(i, j)) continue;
        const edge = !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
        const dx = (i - w / 2) / (w / 2);
        const dy = (j - h * 0.45) / (h / 2);
        const s = -dx * 0.6 - dy * 0.8;
        let col = s > 0.38 ? R[2] : s < -0.5 ? R[0] : R[1];
        if (edge) {
          const lit = (!inside(i, j - 1) && i < w * 0.45) || (!inside(i - 1, j) && j < h * 0.5);
          col = lit ? R[0] : INK;
        }
        px(bg, ox + i, oy + j, col);
      }
    }
    // drop tip leaning right
    const tx = ox + Math.round(w * 0.58);
    px(bg, tx - 1, oy - 3, INK, 4, 4);
    px(bg, tx, oy - 4, INK, 3, 1);
    px(bg, tx + 1, oy - 5, INK);
    px(bg, tx, oy - 2, R[2], 2, 3);
    px(bg, tx + 1, oy - 3, R[2]);
    // specular block
    px(bg, ox + Math.round(w * 0.22), oy + Math.round(h * 0.22), R[3], 3, 2);
    px(bg, ox + Math.round(w * 0.22) + 4, oy + Math.round(h * 0.18), R[3], 1, 1);
    // drip
    const dx0 = ox + Math.round(w * 0.74);
    px(bg, dx0, oy + h - 1, INK, 4, 5);
    px(bg, dx0 + 1, oy + h - 1, R[1], 2, 3);
    px(bg, dx0 + 1, oy + h + 1, R[0], 1, 1);
    // face
    const ey = oy + Math.round(h * 0.38);
    const e1 = ox + Math.round(w * 0.3) + look;
    const e2 = ox + Math.round(w * 0.58) + look;
    if (face === 'alarm') {
      for (const ex of [e1, e2]) {
        px(bg, ex - 1, ey - 2, INK, 5, 6);
        px(bg, ex, ey - 1, '#ffffff', 3, 4);
        px(bg, ex + 1 + Math.sign(look), ey + 1, INK, 1, 2);
      }
      px(bg, e1 + 4, ey - 4, INK, 1, 1);
      px(bg, (e1 + e2) / 2 + 1, ey + 6, INK, 3, 3);
      px(bg, (e1 + e2) / 2 + 2, ey + 7, R[0], 1, 1);
    } else if (face === 'happy') {
      for (const ex of [e1, e2]) {
        px(bg, ex - 1, ey + 1, INK, 1, 1);
        px(bg, ex, ey, INK, 3, 1);
        px(bg, ex + 3, ey + 1, INK, 1, 1);
      }
      px(bg, e1 + 3, ey + 5, INK, 1, 1);
      px(bg, e1 + 4, ey + 6, INK, 4, 1);
      px(bg, e1 + 8, ey + 5, INK, 1, 1);
    } else if (face === 'sulk') {
      for (const ex of [e1, e2]) {
        px(bg, ex, ey + 1, INK, 3, 1);
        px(bg, ex, ey, R[0], 3, 1);
      }
      px(bg, e1 + 4, ey + 6, INK, 4, 1);
    } else {
      for (const [ex, dy] of [[e1, 0], [e2, 1]]) {
        px(bg, ex, ey + dy, INK, 3, 3);
        px(bg, ex, ey + dy, '#ffffff', 1, 1);
      }
      px(bg, e1 + 5, ey + 6, INK, 2, 1);
    }
    bigCache.set(key, cv);
    c = cv;
  }
  g.drawImage(c, (cx | 0) - (w >> 1) - 1, (footY | 0) - h - 6);
}

/** Legend-size blob, 7x6, no face. */
export function drawMiniBlob(g: Ctx, x: number, y: number, color: number): void {
  const R = RAMP[color];
  bitmap(g, ['...o...', '.oo2oo.', 'o23211o', 'o22110o', 'o11100o', '.ooooo.'], x, y, { o: INK, '0': R[0], '1': R[1], '2': R[2], '3': R[3] });
}
