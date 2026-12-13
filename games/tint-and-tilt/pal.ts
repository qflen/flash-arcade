/**
 * The fixed palette and the low-level pixel helpers. Everything is drawn on a
 * 400x300 back buffer at integer coordinates and blown up 2x with smoothing off.
 */
import { BLUE, GREEN, MUD, ORANGE, PURPLE, RED, STONE, YELLOW } from './logic';

export type Ctx = CanvasRenderingContext2D;

export const BW = 400;
export const BH = 300;

export const INK = '#1a1423';
export const WALL = ['#2b3a55', '#34486a', '#4a6890'] as const;
export const WOOD = ['#5a3825', '#7a4e30', '#a8703f', '#d49a5a'] as const;
export const ENAMEL = ['#6f8296', '#aab8c6', '#d7dfe6'] as const;
export const CREAM = '#fff4e0';
export const NIGHT = ['#141c34', '#1d2f5a'] as const;

/** Four-step ramps, dark to light. Index by colour id from logic.ts. */
export const RAMP: Record<number, readonly [string, string, string, string]> = {
  [RED]: ['#7a1f2b', '#c8323d', '#f2645a', '#ffb0a0'],
  [YELLOW]: ['#8a5a10', '#e0a81e', '#ffd84a', '#fff4a0'],
  [BLUE]: ['#1d2f7a', '#2f5fd0', '#5fa0ff', '#c0e0ff'],
  [ORANGE]: ['#8a3a10', '#d86a1c', '#f08a24', '#ffc890'],
  [GREEN]: ['#1f5a2a', '#2f8a3a', '#4cb84a', '#b0f0a0'],
  [PURPLE]: ['#3a1a6a', '#6a34b0', '#8a4ad0', '#d0b0ff'],
  [MUD]: ['#3a2a1a', '#5a4632', '#7a6248', '#9a8a70'],
  [STONE]: ['#3a3a46', '#5a5a66', '#8a8a96', '#c0c0c8'],
};

export const px = (g: Ctx, x: number, y: number, c: string, w = 1, h = 1): void => {
  g.fillStyle = c;
  g.fillRect(x | 0, y | 0, w, h);
};

/** Outlined box: 1 px ink border around a fill. */
export const box = (g: Ctx, x: number, y: number, w: number, h: number, fill: string, ink = INK): void => {
  px(g, x, y, ink, w, h);
  px(g, x + 1, y + 1, fill, w - 2, h - 2);
};

const BAYER = [[0, 2], [3, 1]];
/** 2x2 ordered dither between two colours; `t(i, j)` in 0..1 picks how much of c2. */
export function dither(g: Ctx, x: number, y: number, w: number, h: number, c1: string, c2: string, t: (i: number, j: number) => number): void {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      px(g, x + i, y + j, t(i, j) > (BAYER[j & 1][i & 1] + 0.5) / 4 ? c2 : c1);
    }
  }
}

/** Checkerboard of ink over a region: the period "dim the screen" pixel fade. */
export function checker(g: Ctx, x: number, y: number, w: number, h: number, c = INK, phase = 0): void {
  g.fillStyle = c;
  for (let j = 0; j < h; j++) for (let i = (j + phase) & 1; i < w; i += 2) g.fillRect(x + i, y + j, 1, 1);
}

/** Small deterministic RNG so the hand-placed scatter is the same every load. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export function layer(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/** Draws a string-array bitmap. `map` maps characters to colours; '.' and unknown chars are clear. */
export function bitmap(g: Ctx, rows: readonly string[], x: number, y: number, map: Record<string, string>, flip = false): void {
  const w = rows[0]?.length ?? 0;
  for (let j = 0; j < rows.length; j++) {
    const r = rows[j];
    for (let i = 0; i < r.length; i++) {
      const c = map[r[i]];
      if (c) px(g, x + (flip ? w - 1 - i : i), y + j, c);
    }
  }
}
