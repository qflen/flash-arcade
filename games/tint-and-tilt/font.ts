/**
 * The game's own lettering: a hand-made 5x7 pixel font for everything, and a
 * 3x5 one for keycaps and tin labels. Text is drawn with a 1 px ink outline and a
 * 1 px hard drop shadow, and cached per string so the HUD costs one blit.
 */
import { INK, layer, type Ctx } from './pal';

const BIG: Record<string, string> = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111', D: '11100 10010 10001 10001 10001 10010 11100',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00001 00001 00001 10001 10001 01110',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 11001 10101 10011 10011 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  '0': '01110 10011 10101 10101 10101 11001 01110', '1': '00100 01100 10100 00100 00100 00100 11111',
  '2': '01110 10001 00001 00010 00100 01000 11111', '3': '11110 00001 00001 01110 00001 00001 11110',
  '4': '00010 00110 01010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 00001 10001 01110',
  '6': '00110 01000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00100 01000 01000 01000',
  '8': '01110 10001 10001 01110 10001 10001 01110', '9': '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000', '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000', ':': '00000 01100 01100 00000 01100 01100 00000',
  '!': '00100 00100 00100 00100 00100 00000 00100', '?': '01110 10001 00001 00110 00100 00000 00100',
  "'": '00100 00100 01000 00000 00000 00000 00000', '-': '00000 00000 00000 01110 00000 00000 00000',
  '+': '00000 00100 00100 11111 00100 00100 00000', '=': '00000 00000 11111 00000 11111 00000 00000',
  '/': '00001 00010 00010 00100 01000 01000 10000', '&': '01100 10010 10100 01000 10101 10010 01101',
  '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000',
  '>': '01000 00100 00010 00001 00010 00100 01000', '<': '00010 00100 01000 10000 01000 00100 00010',
  '*': '00000 10101 01110 11111 01110 10101 00000', '#': '01010 01010 11111 01010 11111 01010 01010',
  '%': '11001 11010 00010 00100 01000 01011 10011', ';': '00000 01100 01100 00000 01100 00100 01000',
};

const TINY: Record<string, string> = {
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110',
  E: '111 100 110 100 111', F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101',
  I: '111 010 010 010 111', J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111',
  M: '101 111 111 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010', P: '110 101 110 100 100',
  Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010',
  U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 111 111 101', X: '101 101 010 101 101',
  Y: '101 101 010 010 010', Z: '111 001 010 100 111',
  '0': '111 101 101 101 111', '1': '010 110 010 010 111', '2': '110 001 010 100 111', '3': '110 001 010 001 110',
  '4': '101 101 111 001 001', '5': '111 100 110 001 110', '6': '011 100 111 101 111', '7': '111 001 010 010 010',
  '8': '111 101 111 101 111', '9': '111 101 111 001 110', ' ': '000 000 000 000 000', '.': '000 000 000 000 010',
  ':': '000 010 000 010 000', '-': '000 000 111 000 000', '!': '010 010 010 000 010', '/': '001 001 010 100 100', '(': '010 100 100 100 010', ')': '010 001 001 001 010', '+': '000 010 111 010 000', '=': '000 111 000 111 000',
};

const parse = (src: Record<string, string>) => {
  const out: Record<string, number[][]> = {};
  for (const k of Object.keys(src)) out[k] = src[k].split(' ').map((r) => [...r].map((c) => (c === '1' ? 1 : 0)));
  return out;
};
const BIG_G = parse(BIG);
const TINY_G = parse(TINY);

export interface TextStyle {
  /** One colour, or a ramp with one colour per glyph row (7 for big, 5 for tiny). */
  color?: string | readonly string[];
  /** Ink outline; false for none (keycaps, paper notes). */
  outline?: string | false;
  /** 1 px hard drop shadow below the outline. Default true when outlined. */
  shadow?: boolean;
  /** Integer pixel scale (2 for HUD headings, 3 for banners). */
  scale?: number;
  tiny?: boolean;
}

export function textW(s: string, st: TextStyle = {}): number {
  const sc = st.scale ?? 1;
  const adv = st.tiny ? 4 : 6;
  return Math.max(0, s.length * adv * sc - sc);
}
export const textH = (st: TextStyle = {}) => (st.tiny ? 5 : 7) * (st.scale ?? 1);

const cache = new Map<string, { c: HTMLCanvasElement; pad: number }>();

function render(s: string, st: TextStyle) {
  const sc = st.scale ?? 1;
  const glyphs = st.tiny ? TINY_G : BIG_G;
  const rows = st.tiny ? 5 : 7;
  const adv = st.tiny ? 4 : 6;
  const outline = st.outline === undefined ? INK : st.outline;
  const shadow = outline !== false && st.shadow !== false;
  const pad = outline ? sc + 1 : 0;
  const w = textW(s, st) + pad * 2 + (shadow ? sc : 0);
  const h = rows * sc + pad * 2 + (shadow ? sc : 0);
  const [c, g] = layer(Math.max(1, w), Math.max(1, h));
  const cells: Array<[number, number, number]> = [];
  [...s.toUpperCase()].forEach((ch, i) => {
    const gl = glyphs[ch] ?? glyphs['?'] ?? glyphs[' '];
    for (let r = 0; r < rows; r++) for (let k = 0; k < gl[r].length; k++) if (gl[r][k]) cells.push([pad + (i * adv + k) * sc, pad + r * sc, r]);
  });
  if (outline) {
    g.fillStyle = outline;
    const o = sc;
    for (const [x, y] of cells) {
      g.fillRect(x - o, y - o, sc + o * 2, sc + o * 2);
      if (shadow) g.fillRect(x, y, sc + o * 2, sc + o * 2);
    }
  }
  for (const [x, y, r] of cells) {
    const col = st.color ?? CREAM_DEFAULT;
    g.fillStyle = typeof col === 'string' ? col : col[Math.min(col.length - 1, r)];
    g.fillRect(x, y, sc, sc);
  }
  return { c, pad };
}
const CREAM_DEFAULT = '#fff4e0';

/** Draws text with its glyph box's top-left at (x, y). */
export function ptext(g: Ctx, s: string, x: number, y: number, st: TextStyle = {}): void {
  const key = s + '|' + JSON.stringify(st);
  let r = cache.get(key);
  if (!r) {
    r = render(s, st);
    if (cache.size > 600) cache.clear();
    cache.set(key, r);
  }
  g.drawImage(r.c, (x | 0) - r.pad, (y | 0) - r.pad);
}

export function ptextC(g: Ctx, s: string, cx: number, y: number, st: TextStyle = {}): void {
  ptext(g, s, Math.round(cx - textW(s, st) / 2), y, st);
}

/** Greedy word wrap to a pixel width. */
export function wrap(s: string, maxW: number, st: TextStyle = {}): string[] {
  const words = s.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (textW(next, st) > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}
