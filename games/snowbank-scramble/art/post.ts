import { A, B, C, D, F, H, I, L, O, P, S, U, V, W, Y, at, box, d, e, line, p, r, ring, rng } from './pen';
import { measure, word } from './letters';

/** The night-post bird: navy cap, red breast, one wing raised when it signals. */
export function mailbird(x: number, y: number, mode: string) {
  at(x, y, () => {
    p(I, -5, -8, -27, -21, -22, -11, -28, -11, -11, -2);
    p(B, -10, -10, -23, -17, -18, -10, -22, -10, -9, -5);
    ring(-2, -15, 17, 15, U, I, 2); e(-1, -15, 15, 13, S); e(1, -11, 12, 9, C);
    e(5, -17, 11, 10, P); e(3, -21, 10, 7, S);
    ring(8, -21, 6, 6, W); e(10, -21, 2, 3, I); d(10, -23, W);
    p(I, 13, -19, 25, -16, 15, -11, 12, -12); p(Y, 14, -17, 22, -16, 14, -13);
    if (mode === 'left') line(A, 2, 10, -16, 10, -13);
    ring(-14, -13, 8, 6, B); e(-15, -15, 6, 3, F);
    box(-14, -34, 28, 10, I, 4); box(-12, -33, 25, 8, B, 3); r(-11, -31, 22, 2, F);
    box(-12, -27, 32, 4, I, 1); r(-10, -26, 27, 1, V);
    ring(5, -29, 3, 3, O); e(5, -30, 2, 2, Y);
    if (mode === 'search') {
      for (const i of [11, 19]) { ring(i, -21, 5, 6, D); e(i, -21, 4, 5, Y); ring(i + 1, -21, 3, 4, B); line(L, 1, i - 1, -20, i + 2, -23); }
    } else if (mode === 'party') {
      box(19, -14, 20, 13, I, 1); r(20, -13, 18, 11, C); line(O, 1, 20, -13, 29, -6, 37, -13); r(28, -8, 3, 3, P);
    } else if (mode === 'win') { line(I, 1, 19, -15, 28, -17); line(P, 3, 26, -18, 31, -20, 34, -18, 32, -16); }
    for (const k of [-9, 2]) for (const j of [0, 3]) { r(k + j, -4, 3, 6, I); r(k + j + 1, -3, 1, 4, H); }
  }, mode === 'left');
}

export const PAPER = { x: 80, y: 46, w: 390, h: 268 };

/** A sheet of night-post paper pegged to the fence: deckle edge, ruled lines, two pegs. */
export function letter(x = PAPER.x, y = PAPER.y, w = PAPER.w, h = PAPER.h) {
  const cream = '#fff3ce', pale = '#ffdf9f', tan = '#d3956a';
  for (const q of [I, O]) line(q, q === I ? 3 : 1, x + 16, y - 4, x + w - 16, y - 4);
  box(x, y, w, h, I, 2);
  box(x + 2, y + 2, w - 4, h - 4, tan);
  r(x + 4, y + 4, w - 8, h - 8, cream);
  // Ruled lines: two values, evenly set.
  for (let ly = y + 26; ly < y + h - 12; ly += 13) { r(x + 16, ly, w - 32, 1, pale); }
  // Deckle: a torn edge on the right, one notch per 14 px.
  for (let k = 0; k < h - 8; k += 14) {
    const n = 2 + rng(3), nx = x + w - 6;
    p(tan, nx, y + 4 + k, nx + 4, y + 4 + k + 4, nx + n, y + 4 + k + 9, nx, y + 4 + k + 12);
  }
  for (const px of [x + 40, x + w - 40]) {
    box(px - 7, y - 16, 15, 26, I, 2); r(px - 6, y - 14, 11, 22, U); r(px - 5, y - 14, 8, 21, H); r(px - 4, y - 13, 2, 18, Y);
    r(px - 6, y - 4, 11, 3, D); ring(px, y - 4, 3, 3, F);
  }
}

export function paid(x: number, y: number) {
  ring(x, y, 17, 17, '#fff3ce', O); ring(x, y, 14, 14, '#fff3ce', O);
  for (const j of [-1, 0, 1]) line(O, 1, x - 34, y + j * 4, x - 28, y - 2 + j * 4, x - 21, y + j * 4, x - 13, y - 1 + j * 4);
  for (const k of [-1, 1]) { line(O, 2, x - k * 6, y - 6, x + k * 5, y + 5); r(x - 1, y - 10, 2, 20, O); r(x - 9, y - 1, 19, 2, O); r(x - 6, y + k * 4, 3, 2, O); r(x + 4, y + k * 4, 3, 2, O); }
}

/** Result star: flat gold, one wine shadow, a hard ink outline. */
export function star(x: number, y: number, won = true) {
  at(x, y, () => {
    p(I, 0, -18, 6, -7, 18, -5, 10, 4, 12, 16, 0, 11, -12, 16, -10, 4, -18, -5, -6, -7);
    p(won ? O : V, 0, -14, 5, -5, 14, -4, 8, 3, 9, 13, 0, 9, -9, 13, -8, 3, -14, -4, -5, -5);
    p(won ? Y : F, 0, -14, 5, -5, 14, -4, 6, 2, 8, 9, 0, 6, -8, 9, -6, 2, -14, -4, -5, -5);
    if (won) p(C, 0, -14, 0, 0, -13, -4, -3, -5);
  });
}

/** Pressed-ink grade stamp. */
/** Pressed-ink grade stamp, sized from its own lettering so nothing is ever clipped. */
export function stamp(grade: number, x: number, y: number) {
  const ink = ['#9a2346', '#a8562a', '#145469'][3 - grade] ?? '#6d4b63';
  const top = grade ? `GRADE ${['C', 'B', 'A'][grade - 1]}` : 'UNRANKED';
  const w = Math.max(measure(top, 1, 1), measure('SNOWBANK', 1, 1)) + 18;
  box(x - Math.round(w / 2), y - 18, w, 36, ink, 1);
  box(x - Math.round(w / 2) + 2, y - 16, w - 4, 32, ink, 1);
  r(x - Math.round(w / 2) + 4, y - 14, w - 8, 28, ink);
  r(x - Math.round(w / 2) + 5, y - 13, w - 10, 26, '#fff8e4');
  for (let i = 0; i < 20; i++) r(x - Math.round(w / 2) + 6 + rng(w - 12), y - 12 + rng(24), 1, 1, ink);
  word(top, x, y - 9, 1, ink, 0, 0, 1);
  word('SNOWBANK', x, y + 2, 1, ink, 0, 0, 1);
  r(x - 18, y + 7, 36, 1, ink);
}
