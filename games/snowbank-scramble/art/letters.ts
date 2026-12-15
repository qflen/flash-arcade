import { I, F, A, L, W, T, O, H, Y, C, R, r, d, e, p, box, rng } from './pen';

// The 5 x 7 set, hand-cut, variable width. Every word in the game is set with it.
const font: Record<string, number[]> = {
A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[7,2,2,2,2,2,7],J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
0:[14,17,19,21,25,17,14],1:[2,6,2,2,2,2,7],2:[14,17,1,2,4,8,31],3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],6:[14,16,16,30,17,17,14],7:[31,1,2,4,4,8,8],8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14],
'!':[1,1,1,1,1,0,1],'.':[0,0,0,0,0,0,1],':':[0,1,1,0,1,1,0],'/':[1,1,2,4,8,16,16],'-':[0,0,0,7,0,0,0],'?':[14,17,1,2,4,0,4],'=':[0,0,15,0,15,0,0],' ':[0,0,0,0,0,0,0],'+':[0,4,4,31,4,4,0],'%':[17,1,2,4,8,16,17],'&':[12,18,18,8,21,18,13],',':[0,0,0,0,0,2,4],';':[0,0,0,2,0,2,4],'·':[0,0,0,1,0,0,0],
a:[0,0,14,1,15,17,15],b:[16,16,30,17,17,17,30],c:[0,0,7,8,8,8,7],d:[1,1,15,17,17,17,15],e:[0,0,14,17,31,16,15],f:[3,4,4,15,4,4,4],g:[0,15,17,17,15,1,14],h:[16,16,30,17,17,17,17],i:[1,0,1,1,1,1,1],j:[1,0,1,1,1,1,6],k:[8,8,9,10,12,10,9],l:[2,2,2,2,2,2,1],m:[0,0,26,21,21,21,21],n:[0,0,30,17,17,17,17],o:[0,0,14,17,17,17,14],p:[0,30,17,17,30,16,16],q:[0,15,17,17,15,1,1],r:[0,0,11,12,8,8,8],s:[0,0,15,16,14,1,30],t:[4,4,15,4,4,4,3],u:[0,0,17,17,17,17,15],v:[0,0,17,17,17,10,4],w:[0,0,17,17,21,21,10],x:[0,0,17,10,4,10,17],y:[0,17,17,17,15,1,14],z:[0,0,31,2,4,8,31]
};
const width = (a: string) => (font[a] ? Math.max(...font[a]).toString(2).length : 3);

/** Centred word. `c` may be a per-row array for a two-tone fill, as the period did. */
export function word(str: string, x: number, y: number, s = 1, c: string | string[] = W, edge = 0, bold = 0, gap = s + bold, ink = I) {
  const chars = [...str].map(ch => (font[ch] ? ch : '?'));
  const len = chars.reduce((l, a) => l + s * width(a) + gap, 0) - gap + bold;
  function draw(pad: number, dx: number, dy: number, q: string | string[]) {
    let k = x - Math.floor(len / 2);
    for (const a of chars) {
      const w = width(a);
      font[a].forEach((bits, j) => {
        for (let i = 0; i < w; i++) if ((bits >> (w - 1 - i)) & 1) r(k + i * s + dx * pad - pad, y + j * s + dy * pad - pad, s + 2 * pad + bold, s + 2 * pad, Array.isArray(q) ? q[j] : q);
      });
      k += w * s + gap;
    }
  }
  if (edge) for (const [ox, oy] of OFF) draw(edge, ox, oy, ink);
  draw(0, 0, 0, c);
  return len;
}
// The outline offsets: eight neighbours, so a small word keeps a solid dark edge.
const OFF: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
export const measure = (str: string, s = 1, gap = s + 1) => [...str].reduce((n, a) => n + s * width(font[a] ? a : '?') + gap, 0) - gap;
export function text(str: string, x: number, y: number, s = 1, c: string | string[] = W, edge = 0, bold = 0, gap = s + bold) {
  let k = x;
  for (const a of [...str].map(ch => (font[ch] ? ch : '?'))) {
    const w = width(a);
    if (edge) font[a].forEach((bits, j) => { for (let i = 0; i < w; i++) if ((bits >> (w - 1 - i)) & 1) for (const [ox, oy] of OFF) r(k + i * s + ox * edge, y + j * s + oy * edge, s + bold, s, I); });
    font[a].forEach((bits, j) => { for (let i = 0; i < w; i++) if ((bits >> (w - 1 - i)) & 1) r(k + i * s, y + j * s, s + bold, s, Array.isArray(c) ? c[j] : c); });
    k += w * s + gap;
  }
  return k - x;
}
// Two-tone fills: light on top, a single darker step underneath. Two values, never a ramp.
export const gold = [C, C, C, Y, Y, H, H];
export const ice = [W, W, W, L, L, A, A];
export const plain = (c: string) => [c, c, c, c, c, c, c];

// The wordmark: an 11-row alphabet cut by hand, each letter expanded 4 px per column,
// a hard offset per letter so the line arches, and one hard extrusion behind it.
const cut: Record<string, string> = {
S:`..######. .######## ###...### ###...... ####..... .#######. .....#### ......### ###...### ########. .######..`,
N:`###...### ####..### ####..### #####.### #####.### ######### ###.##### ###.##### ###..#### ###..#### ###...###`,
O:`..#####.. .#######. ###...### ###...### ###...### ###...### ###...### ###...### ###...### .#######. ..#####..`,
W:`###.....### ###.....### ###.....### ###..#..### ###.###.### ###.###.### ###.###.### ########### .#########. .####.####. .###...###.`,
B:`########. ######### ###...### ###...### ###..###. ########. ###...### ###...### ###...### ######### ########.`,
A:`...####.. ..#####.. ..######. .###.###. .###.###. .###.###. ######### ######### ###...### ###...### ###...###`,
K:`###...### ###...### ###..###. ###.###.. ######... ######... #######.. ###.####. ###..###. ###...### ###...###`,
C:`..######. .######## ###...### ###...... ###...... ###...... ###...... ###...... ###...### .######## ..######.`,
R:`########. ######### ###...### ###...### ###...### ########. ######... ###.###.. ###..###. ###..#### ###...###`,
M:`###.....### ####...#### ####...#### #####.##### #####.##### ###.###.### ###.###.### ###..#..### ###.....### ###.....### ###.....###`,
L:`###..... ###..... ###..... ###..... ###..... ###..... ###..... ###..... ###..... ######## ########`,
E:`######## ######## ###..... ###..... #######. #######. ###..... ###..... ###..... ######## ########`
};
/** Flat two-tone letters, a hard extrusion and a 1 px outline. No glow, no ramps, no sparkles. */
export function logo(str: string, y: number, cold: boolean, centre = 275) {
  const letters = [...str].map(a => cut[a].split(' ')), sy = cold ? 4 : 3, sx = 4;
  const len = letters.reduce((n, l) => n + sx * l[0].length + 5, -5);
  let x = Math.floor(centre - len / 2);
  const fill = new Set<number>(), list: number[][] = [];
  const key = (u: number, v: number) => u + 1024 * v;
  letters.forEach((rows, i) => {
    const t = (i - (letters.length - 1) / 2) / Math.max(1, (letters.length - 1) / 2);
    const y0 = y + Math.round(11 * t * t), slant = Math.round(-3 * t);
    rows.forEach((row, j) => [...row].forEach((z, k) => {
      if (z !== '#') return;
      for (let a = 0; a < sx; a++) for (let b = 0; b < sy; b++) {
        const h = j * sy + b;
        const u = x + k * sx + a + Math.round(slant * (0.7 - h / (sy * 11))) + (cold ? 0 : 3 - Math.floor(h / 6));
        const v = y0 + h + Math.round(((k * sx + a - 17) * (i - 3.5)) / 26);
        list.push([u, v, h]);
        fill.add(key(u, v));
      }
    }));
    x += sx * rows[0].length + 5;
  });
  const body = cold ? [W, W, W, W, W, L, L, L, A, A, L] : [C, C, Y, Y, Y, H, H, H, O, O, H];
  const rows = body.length;
  const foot = cold ? A : O;
  const behind = cold ? T : R;
  const solid = (a: number, b: number) => fill.has(key(a, b));
  // Hard extrusion: the same letters, three rows down, one dark step.
  for (const [u, v] of list) for (let k = 1; k <= 3; k++) if (!solid(u, v + k)) d(u, v + k + 1, behind);
  // Outline, then fill.
  for (const [u, v] of list) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!solid(u + a, v + b)) d(u + a, v + b, I);
  for (const [u, v, h] of list) {
    const bottom = !solid(u, v + 1);
    d(u, v, bottom ? foot : body[Math.min(rows - 1, Math.floor(h / sy))]);
  }
}

/** A snow shelf lying on top of a word: lumps of powder, one flat highlight. */
export function cap(x: number, y: number, w: number) {
  box(x - 1, y + 1, w + 2, 7, F);
  box(x, y, w, 6, A);
  box(x, y - 1, w, 5, W);
  for (let i = 3; i < w - 3; i += 6) { const n = 2 + rng(3); e(x + i, y - 1, n, n, W); }
  for (let i = 4; i < w - 3; i += 10) { const z = y + 4 + rng(6); p(A, x + i - 2, y + 4, x + i + 3, y + 4, x + i, z + 3); }
}

/** The title panel: wordmark, the two lines, snow shelves on the upper line. */
export function emblem(centre = 275) {
  logo('SNOWBANK', 20, true, centre);
  logo('SCRAMBLE', 74, false, centre);
  // Snow shelves ride the arch of the upper line, one per letter that carries snow.
  const len = 8 * 45, left = centre - Math.floor(len / 2);
  for (const [n, w] of [[0, 24], [1, 12], [2, 20], [3, 30], [5, 24], [6, 16], [7, 12]] as const) {
    const x = left + n * 45 + 12;
    const t = (x - centre) / 177;
    cap(x, 16 + Math.round(11 * Math.min(1, t * t)), w);
  }
  for (const [dx, y] of [[-232, 44], [-166, 72], [-48, 19], [86, 66]]) { const h = 5 + rng(10); p(I, centre + dx - 3, y, centre + dx + 5, y, centre + dx, y + h + 3); p(A, centre + dx - 2, y, centre + dx + 3, y, centre + dx, y + h); }
}
