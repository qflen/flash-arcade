import { c, cream, ink, rnd } from './pen';

/**
 * A toy-box alphabet, drawn as strokes on a 100-unit cap height.
 * Condensed, square terminals, no curves that a tin press would not hold.
 */
const G: Record<string, [number, string]> = {
  A: [58, 'M0 100 L21 0 L37 0 L58 100 M9 64 L50 64'],
  B: [56, 'M0 0 L0 100 M0 0 L40 0 L55 18 L40 47 L0 47 M0 47 L44 47 L58 73 L44 100 L0 100'],
  C: [56, 'M56 16 L40 0 L12 0 L0 17 L0 83 L12 100 L40 100 L56 84'],
  D: [56, 'M0 0 L0 100 M0 0 L36 0 L56 26 L56 74 L36 100 L0 100'],
  E: [52, 'M52 0 L0 0 L0 100 L52 100 M0 50 L40 50'],
  F: [52, 'M52 0 L0 0 L0 100 M0 50 L40 50'],
  G: [58, 'M57 15 L40 0 L12 0 L0 17 L0 83 L12 100 L44 100 L58 85 L58 56 L32 56'],
  H: [58, 'M0 0 L0 100 M58 0 L58 100 M0 50 L58 50'],
  I: [24, 'M12 0 L12 100 M0 0 L24 0 M0 100 L24 100'],
  J: [48, 'M44 0 L44 82 L26 100 L8 88 L2 72'],
  K: [54, 'M0 0 L0 100 M52 0 L4 54 M18 44 L54 100'],
  L: [50, 'M0 0 L0 100 L50 100'],
  M: [70, 'M0 100 L0 0 L35 52 L70 0 L70 100'],
  N: [60, 'M0 100 L0 0 L58 100 L58 0'],
  O: [60, 'M12 0 L44 0 L60 25 L60 75 L44 100 L12 100 L0 75 L0 25 Z'],
  P: [54, 'M0 100 L0 0 L40 0 L54 20 L54 40 L40 54 L0 54'],
  Q: [60, 'M12 0 L44 0 L60 25 L60 75 L44 100 L12 100 L0 75 L0 25 Z M36 76 L60 104'],
  R: [54, 'M0 100 L0 0 L40 0 L54 20 L54 40 L40 54 L0 54 M32 54 L54 100'],
  S: [56, 'M56 15 L38 0 L12 0 L0 18 L0 34 L12 45 L44 55 L56 66 L56 84 L42 100 L12 100 L0 84'],
  T: [56, 'M0 0 L56 0 M28 0 L28 100'],
  U: [58, 'M0 0 L0 74 L14 100 L44 100 L58 74 L58 0'],
  V: [58, 'M0 0 L25 100 L33 100 L58 0'],
  W: [82, 'M0 0 L15 100 L31 100 L41 46 L51 100 L67 100 L82 0'],
  X: [56, 'M0 0 L56 100 M56 0 L0 100'],
  Y: [56, 'M0 0 L28 54 L56 0 M28 54 L28 100'],
  Z: [54, 'M0 0 L54 0 L0 100 L54 100'],
  '0': [50, 'M10 0 L40 0 L50 24 L50 76 L40 100 L10 100 L0 76 L0 24 Z'],
  '1': [46, 'M4 22 L22 0 L22 100 M4 100 L40 100'],
  '2': [50, 'M0 20 L16 0 L36 0 L50 20 L50 34 L0 100 L50 100'],
  '3': [48, 'M0 12 L14 0 L36 0 L48 18 L48 38 L32 50 L48 62 L48 84 L34 100 L14 100 L0 88'],
  '4': [52, 'M36 100 L36 0 L0 68 L52 68'],
  '5': [48, 'M46 0 L6 0 L2 42 L28 40 L46 58 L46 82 L32 100 L10 100 L0 88'],
  '6': [46, 'M44 0 L18 0 L0 44 L0 80 L14 100 L32 100 L46 82 L46 60 L32 44 L8 46'],
  '7': [50, 'M0 0 L50 0 L18 100'],
  '8': [48, 'M14 0 L34 0 L44 16 L34 40 L14 40 L4 16 Z M14 40 L36 40 L48 62 L48 82 L34 100 L14 100 L0 82 L0 62 L14 40 Z'],
  '9': [46, 'M2 100 L28 100 L46 56 L46 20 L32 0 L14 0 L0 18 L0 40 L14 56 L36 54'],
  '.': [14, 'M2 94 L10 94 L10 100 L2 100Z'],
  ',': [16, 'M11 92 L11 100 L3 112'],
  ':': [14, 'M2 34 L10 34 L10 42 L2 42Z M2 92 L10 92 L10 100 L2 100Z'],
  '-': [40, 'M0 52 L40 52'],
  '!': [16, 'M8 0 L8 70 M8 92 L8 100'],
  '?': [46, 'M2 20 L16 0 L34 0 L44 18 L44 32 L22 48 L22 64 M22 92 L22 100'],
  "'": [14, 'M7 0 L7 22'],
  '/': [40, 'M0 100 L40 0'],
  '×': [44, 'M4 34 L40 66 M40 34 L4 66'],
  '+': [44, 'M22 26 L22 74 M0 50 L44 50'],
  '&': [56, 'M52 100 L8 44 L8 16 L26 0 L42 14 L20 40 L56 28 M44 100 L14 66'],
};

export type Lettering = {
  col?: string;
  key?: string | null;
  weight?: number;
  track?: number;
  slant?: number;
  jitter?: number;
  arc?: number;
  plate?: [number, number, string];
};

export function letters(t: string, x: number, y: number, h: number, o: Lettering = {}) {
  const k = h / 100;
  const weight = (o.weight ?? 15) / 1;
  const track = o.track ?? 15;
  const slant = o.slant ?? 0;
  const jitter = o.jitter ?? 0;
  const items: { d: string; x: number }[] = [];
  let cursor = 0;
  for (const ch of t.toUpperCase()) {
    if (ch === ' ') {
      cursor += 26;
      continue;
    }
    const g = G[ch];
    if (!g) continue;
    items.push({ d: g[1], x: cursor });
    cursor += g[0] + track;
  }
  const width = cursor - track;
  const scaleY = k;
  c.save();
  c.translate(x, y);
  c.rotate(slant);
  c.transform(1, 0, -slant * 0.6, 1, 0, 0);
  const passes: [number, number, string, number][] = [];
  if (o.key !== null) passes.push([0, 0, o.key ?? cream, weight + 7]);
  if (o.plate) passes.push([o.plate[0] / k, o.plate[1] / k, o.plate[2], weight]);
  passes.push([0, 0, o.col ?? ink, weight]);
  c.lineJoin = 'miter';
  c.lineCap = 'butt';
  c.scale(scaleY, scaleY);
  for (const [dx, dy, col, w] of passes) {
    c.strokeStyle = col;
    c.lineWidth = w;
    for (const item of items) {
      const lift = o.arc ? -Math.sin((item.x / Math.max(1, width)) * Math.PI) * o.arc : 0;
      c.save();
      c.translate(item.x + dx / k, lift + dy + (jitter ? rnd(-jitter, jitter) : 0));
      c.stroke(new Path2D(item.d));
      c.restore();
    }
  }
  c.restore();
  return width * k;
}

export function lettersWidth(t: string, h: number, o: Lettering = {}) {
  const track = o.track ?? 15;
  let width = 0;
  for (const ch of t.toUpperCase()) width += ch === ' ' ? 26 : (G[ch]?.[0] ?? 40) + track;
  return Math.max(0, (width - track) * h) / 100;
}
