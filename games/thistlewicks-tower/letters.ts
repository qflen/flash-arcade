import { INK, MONO, type Pt, SHEET, inkLine, resample, rgba, rng } from './ink';

/**
 * Broad-nib capitals: each glyph is a centreline (M, L, Q commands in a 100-unit-tall box) that a
 * flat pen held at 30 degrees drags along, so verticals come out thick and the nib-angle diagonals thin.
 */
const GLYPHS: Record<string, [number, string]> = {
  A: [62, 'M4 100 Q18 52 31 0 Q44 52 58 100 M15 64 L47 62'],
  B: [58, 'M9 100 L9 0 L30 0 Q50 2 50 24 Q50 46 28 48 L9 48 M28 48 Q54 50 54 74 Q54 100 30 100 L9 100'],
  C: [56, 'M52 16 Q44 0 30 0 Q4 2 4 50 Q4 100 30 100 Q45 100 53 84'],
  D: [60, 'M9 0 L9 100 L26 100 Q56 98 56 50 Q56 2 26 0 Z'],
  E: [52, 'M48 0 L9 0 L9 100 L49 100 M9 48 L38 47'],
  F: [50, 'M48 0 L9 0 L9 100 M9 48 L38 47'],
  G: [60, 'M53 15 Q45 0 30 0 Q4 2 4 50 Q4 100 30 100 Q55 100 55 60 L35 59'],
  H: [62, 'M9 0 L9 100 M53 0 L53 100 M9 50 L53 49'],
  I: [20, 'M10 0 L10 100'],
  J: [48, 'M40 0 L40 70 Q40 100 21 100 Q7 100 3 84'],
  K: [56, 'M9 0 L9 100 M50 0 L11 58 M25 40 L53 100'],
  L: [48, 'M9 0 L9 100 L47 100'],
  M: [72, 'M6 100 L11 0 L36 64 L61 0 L66 100'],
  N: [62, 'M9 100 L9 0 L53 100 L53 0'],
  O: [62, 'M31 0 Q4 2 4 50 Q4 100 31 100 Q58 98 58 50 Q58 0 31 0 Z'],
  P: [54, 'M9 100 L9 0 L28 0 Q52 2 52 27 Q52 54 28 54 L9 54'],
  Q: [62, 'M31 0 Q4 2 4 50 Q4 100 31 100 Q58 98 58 50 Q58 0 31 0 Z M36 74 Q46 92 62 106'],
  R: [58, 'M9 100 L9 0 L29 0 Q52 2 52 26 Q52 52 28 52 L9 52 M27 52 Q44 70 56 100'],
  S: [54, 'M48 14 Q40 0 27 0 Q7 1 7 23 Q7 42 28 49 Q50 56 50 76 Q50 100 26 100 Q9 100 3 85'],
  T: [58, 'M2 1 L56 0 M29 0 L29 100'],
  U: [60, 'M8 0 L8 66 Q9 100 30 100 Q52 100 52 66 L52 0'],
  V: [60, 'M3 0 L30 100 L57 0'],
  W: [80, 'M2 0 L19 100 L40 34 L61 100 L78 0'],
  X: [58, 'M5 0 L53 100 M53 0 L5 100'],
  Y: [58, 'M3 0 L29 50 L55 0 M29 50 L29 100'],
  Z: [56, 'M6 0 L50 0 L6 100 L51 100'],
  '0': [54, 'M27 0 Q4 2 4 50 Q4 100 27 100 Q50 98 50 50 Q50 0 27 0 Z'],
  '1': [32, 'M5 18 L21 0 L21 100'],
  '2': [54, 'M6 20 Q10 0 29 0 Q50 1 50 26 Q50 46 6 100 L51 100'],
  '3': [54, 'M6 12 Q14 0 28 0 Q50 1 50 24 Q50 47 26 48 Q53 50 53 74 Q53 100 27 100 Q11 100 4 88'],
  '4': [56, 'M39 100 L39 0 L4 66 L54 66'],
  '5': [54, 'M48 0 L12 0 L8 44 Q18 38 29 38 Q52 40 52 68 Q52 100 27 100 Q11 100 4 88'],
  '6': [54, 'M47 8 Q39 0 29 0 Q4 2 4 56 Q4 100 29 100 Q52 100 52 70 Q52 43 29 42 Q11 43 5 58'],
  '7': [54, 'M4 0 L51 0 L20 100'],
  '8': [56, 'M28 0 Q8 1 8 24 Q8 47 28 48 Q48 47 48 24 Q48 0 28 0 Z M28 48 Q4 49 4 74 Q4 100 28 100 Q52 100 52 74 Q52 48 28 48 Z'],
  '9': [54, 'M50 44 Q44 58 27 58 Q4 57 4 30 Q4 0 27 0 Q52 1 52 40 Q52 100 25 100 Q13 100 6 93'],
  "'": [16, 'M9 0 Q9 14 5 24'],
  '!': [20, 'M10 0 L10 64 M10 98 L10 100'],
  '?': [50, 'M6 18 Q10 0 25 0 Q46 1 46 24 Q46 42 25 52 L25 66 M25 98 L25 100'],
  '-': [40, 'M6 56 L34 54'],
  '.': [18, 'M9 98 L9 100'],
  ',': [18, 'M11 92 Q10 104 4 112'],
  ':': [18, 'M9 40 L9 42 M9 98 L9 100'],
  '&': [62, 'M58 100 L17 38 Q9 24 14 11 Q20 0 30 0 Q42 1 44 13 Q45 29 22 50 Q2 66 6 84 Q10 100 28 100 Q45 100 57 70'],
  ' ': [28, ''],
};

function polysOf(d: string, tf: (x: number, y: number) => Pt): Pt[][] {
  const toks = d.match(/[MLQZ]|-?[\d.]+/g) ?? [];
  const polys: Pt[][] = [];
  let cur: Pt[] = [];
  let cmd = '';
  let start: Pt = [0, 0];
  let last: Pt = [0, 0];
  let i = 0;
  while (i < toks.length) {
    const t = toks[i];
    if (/[MLQZ]/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'Z') cur.push(tf(start[0], start[1]));
      continue;
    }
    if (cmd === 'M') {
      start = last = [+toks[i], +toks[i + 1]];
      i += 2;
      cur = [tf(last[0], last[1])];
      polys.push(cur);
      cmd = 'L';
    } else if (cmd === 'L') {
      last = [+toks[i], +toks[i + 1]];
      i += 2;
      cur.push(tf(last[0], last[1]));
    } else if (cmd === 'Q') {
      const c: Pt = [+toks[i], +toks[i + 1]], p: Pt = [+toks[i + 2], +toks[i + 3]];
      i += 4;
      for (let k = 1; k <= 10; k++) {
        const s = k / 10, u = 1 - s;
        cur.push(tf(u * u * last[0] + 2 * u * s * c[0] + s * s * p[0], u * u * last[1] + 2 * u * s * c[1] + s * s * p[1]));
      }
      last = p;
    } else i++;
  }
  return polys;
}

export interface NibOpts {
  size?: number;
  /** Nib width in px. */
  nib?: number;
  /** Nib angle in radians (default 30 degrees). */
  angle?: number;
  color?: string;
  track?: number;
  seed?: number;
  serif?: boolean;
  /** Squash letters horizontally. */
  wide?: number;
}

export function nibWidth(text: string, size: number, track = 4, wide = 1): number {
  let w = 0;
  for (const ch of text) w += ((GLYPHS[ch.toUpperCase()]?.[0] ?? 30) * size * wide) / 100 + track;
  return w - track;
}

/** Broad-nib pen capitals on the baseline y; returns the x after the last letter. */
export function nibText(g: CanvasRenderingContext2D, text: string, x: number, y: number, o: NibOpts = {}): number {
  const size = o.size ?? 60, nibW = o.nib ?? size * 0.15, ang = o.angle ?? -0.52, color = o.color ?? INK, track = o.track ?? 4, wide = o.wide ?? 1;
  const r = rng(o.seed ?? 3);
  const s = size / 100;
  const nx = (Math.cos(ang) * nibW) / 2, ny = (Math.sin(ang) * nibW) / 2;
  let cx = x;
  g.save();
  g.fillStyle = color;
  for (const ch of text) {
    const gl = GLYPHS[ch.toUpperCase()];
    if (!gl) {
      cx += 30 * s + track;
      continue;
    }
    const [adv, d] = gl;
    const rot = (r() - 0.5) * 0.07, sc = 1 + (r() - 0.5) * 0.08, dy = (r() - 0.5) * size * 0.04;
    if (d) {
      const ox = cx, oy = y + dy;
      const tf = (px: number, py: number): Pt => {
        const ax = (px - adv / 2) * sc * wide, ay = (py - 100) * sc;
        const c = Math.cos(rot), sn = Math.sin(rot);
        return [ox + (adv * s * wide) / 2 + (ax * c - ay * sn) * s, oy + (ax * sn + ay * c) * s];
      };
      for (const poly of polysOf(d, tf)) {
        const P = resample(poly, Math.max(0.8, size / 60)).map(([px, py]) => [px + (r() - 0.5) * 0.4, py + (r() - 0.5) * 0.4] as Pt);
        g.beginPath();
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1], b = P[i];
          let q: Pt[] = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
          let area = 0;
          for (let k = 0; k < 4; k++) area += q[k][0] * q[(k + 1) % 4][1] - q[(k + 1) % 4][0] * q[k][1];
          if (area < 0) q = q.reverse();
          g.moveTo(q[0][0], q[0][1]);
          for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]);
          g.closePath();
        }
        g.fill('nonzero');
        inkLine(g, P, { w: Math.max(0.8, size * 0.016), taper: 0.05, wob: 0.2, vary: 0.2, color, seed: Math.floor(r() * 1e5) });
        if (P.length > 1) {
          for (const [e, f] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]] as const) {
            const ex = e[0] - f[0], ey = e[1] - f[1];
            const dl = Math.hypot(ex, ey) || 1;
            const px = -ey / dl, py = ex / dl;
            const sl = size * 0.05;
            if (o.serif !== false && size > 20) inkLine(g, [[e[0] - px * sl, e[1] - py * sl], [e[0] + px * sl, e[1] + py * sl]], { w: size * 0.02, taper: 0.4, wob: 0.15, color, seed: Math.floor(r() * 1e5) });
            g.globalAlpha = 0.35;
            g.beginPath();
            g.arc(e[0], e[1], nibW * 0.3, 0, 7);
            g.fill();
            g.globalAlpha = 1;
          }
        }
      }
    }
    cx += adv * s * sc * wide + track;
  }
  g.restore();
  return cx;
}

export interface TypeOpts {
  size?: number;
  color?: string;
  seed?: number;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
}

export function typeWidth(text: string, size: number): number {
  return text.length * size * 0.6;
}

/** Typewriter text: one character at a time with uneven inking and a slight baseline jitter. */
export function typeText(g: CanvasRenderingContext2D, text: string, x: number, y: number, o: TypeOpts = {}): number {
  const size = o.size ?? 16, color = o.color ?? INK;
  const r = rng(o.seed ?? 8);
  g.save();
  g.font = (o.bold ? 'bold ' : '') + size + 'px ' + MONO;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  const adv = size * 0.6;
  let cx = o.align === 'center' ? x - (text.length * adv) / 2 : o.align === 'right' ? x - text.length * adv : x;
  for (const ch of text) {
    const a = 0.66 + r() * 0.34;
    const dy = (r() - 0.5) * 0.9;
    if (ch !== ' ') {
      g.fillStyle = rgba(color, a);
      g.fillText(ch, cx, y + dy);
      if (r() < 0.55) {
        g.fillStyle = rgba(color, a * 0.4);
        g.fillText(ch, cx + 0.5, y + dy + 0.3);
      }
    }
    cx += adv;
  }
  g.restore();
  return cx;
}

export function wrapType(text: string, width: number, size: number): string[] {
  const max = Math.max(4, Math.floor(width / (size * 0.6)));
  const out: string[] = [];
  for (const para of text.split('\n')) {
    if (!para) {
      out.push('');
      continue;
    }
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (next.length > max && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** A soft pencil line: grey, grainy, slightly wandering. */
export function pencil(g: CanvasRenderingContext2D, pts: Pt[], seed = 1, w = 1.1, color = '#5a5048'): void {
  inkLine(g, pts, { w, taper: 0.3, wob: 0.9, vary: 0.6, color: rgba(color, 0.55), seed });
}

/** The printer's pointing hand, drawn as paths. Points right; scale s around (x, y) = fingertip. */
export function manicule(g: CanvasRenderingContext2D, x: number, y: number, s = 1, seed = 5): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const hand: Pt[] = [[-38, -6], [-15, -8], [-1, -9], [2, -6], [0, -3], [-12, -2], [-10, 1], [-11, 5], [-13, 9], [-16, 12], [-26, 13], [-38, 11]];
  const p = new Path2D();
  p.moveTo(hand[0][0], hand[0][1]);
  for (const q of hand) p.lineTo(q[0], q[1]);
  p.closePath();
  g.fillStyle = SHEET;
  g.fill(p);
  const L = (pts: Pt[], w = 1.5) => inkLine(g, pts, { w, taper: 0.2, wob: 0.2, seed: seed++ });
  L([[-38, -6], [-15, -8], [-1, -9], [2, -6], [0, -3], [-12, -2]], 1.6);
  L([[-12, -2], [-8, 0], [-9, 3], [-14, 3]], 1.3);
  L([[-14, 3], [-10, 5], [-11, 8], [-15, 8]], 1.3);
  L([[-15, 8], [-12, 11], [-14, 13], [-19, 13]], 1.3);
  L([[-19, 13], [-26, 13], [-38, 11]], 1.6);
  L([[-38, -8], [-38, 13]], 2);
  L([[-39, -8], [-47, -9], [-47, 14], [-39, 13]], 1.4);
  L([[-28, -4], [-20, -4]], 0.7);
  g.restore();
}

/** The mouse cursor: an inked hand, open (over something) or pointing. Hot spot at (x, y). */
export function handCursor(g: CanvasRenderingContext2D, x: number, y: number, open: boolean): void {
  g.save();
  g.translate(x, y);
  if (open) {
    g.translate(-6, 10);
    g.rotate(-0.25);
    const o: Pt[] = [[0, 0], [-5, -20], [-1, -23], [4, -9], [5, -27], [10, -27], [10, -9], [13, -25], [18, -24], [16, -7], [20, -18], [24, -16], [20, 6], [11, 16], [0, 14], [-10, 3], [-14, -6], [-9, -7], [0, 0]];
    g.fillStyle = SHEET;
    g.fill(pathOfPts(o));
    inkLine(g, o, { w: 1.4, taper: 0.02, wob: 0.2, seed: 480 });
    inkLine(g, [[4, -9], [4, -3]], { w: 0.8, seed: 481 });
    inkLine(g, [[10, -9], [10, -3]], { w: 0.8, seed: 482 });
  } else {
    g.rotate(-0.45);
    const o: Pt[] = [[0, 0], [3, -1], [4, 14], [9, 12], [14, 13], [19, 15], [20, 28], [14, 38], [2, 38], [-4, 28], [-8, 20], [-6, 17], [-2, 20], [-3, 2], [0, 0]];
    g.translate(-1, 0);
    g.fillStyle = SHEET;
    g.fill(pathOfPts(o));
    inkLine(g, o, { w: 1.4, taper: 0.02, wob: 0.2, seed: 490 });
    inkLine(g, [[9, 12], [9, 19]], { w: 0.8, seed: 491 });
    inkLine(g, [[14, 13], [14, 20]], { w: 0.8, seed: 492 });
  }
  g.restore();
}

function pathOfPts(pts: Pt[]): Path2D {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (const q of pts) p.lineTo(q[0], q[1]);
  p.closePath();
  return p;
}
