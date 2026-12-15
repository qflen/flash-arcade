import { at, c, clip, crimp, dot, drawOn, ink, layer, path, R, rect, resetSeed, rnd, screen, screw, v, wear } from './art/pen';
import { backdrop, cloud, logo } from './art/lid';
import { PAINTS, tinToy, toyBounds, type Paint } from './art/toy';
import { TOYS } from './store';
import { ball, ping } from './art/field';
import { lettersWidth } from './art/letters';

export const tiles = [] as const;

export const controls = { players: ['Tig', 'Fin'], up: 'Drive', down: 'Reverse', move: 'Steer' } as const;

const N = 960;
const P = 34;
const S = N - P * 2;
const KX = S / 870;
const KY = 1.185;
const HORIZON = Math.round(P + 432 * KY);

/** The litho landscape, opened out to the square and carried on under the horizon. */
function landscape() {
  at(P - 45 * KX, P - 36 * KY, KX, 0, backdrop, KY);
  rect(P - 4, HORIZON - 6, S + 8, N - P - HORIZON + 6, '#bd7f45');
  screen(P - 4, HORIZON + 10, S + 8, 44, '#a9683a55', 5);
  rect(P - 4, HORIZON + 150, S + 8, N - P - HORIZON - 130, '#bb7c42');
  screen(P - 4, HORIZON + 186, S + 8, 62, '#95562c66', 5);
  rect(P - 4, HORIZON + 262, S + 8, N - P - HORIZON - 244, '#9d6131');
  screen(P - 4, HORIZON + 300, S + 8, 40, '#8a532a44', 5);
  rect(P - 4, HORIZON - 6, S + 8, 3, '#fff3d26b');
  for (let i = 0; i < 18; i++) {
    const y = rnd(HORIZON + 6, N - P - 22);
    at(rnd(P - 12, N - P - 140), y, 1, -0.03, () =>
      path(`M0 0 l${rnd(70, 210)} -3 L0 ${rnd(2, 6)}Z`, rnd() < 0.5 ? '#ffeecb5e' : '#8a532a3d'),
    );
  }
  for (let i = 0; i < 30; i++) dot(rnd(P, N - P), rnd(HORIZON + 8, N - P - 8), rnd(1, 2.8), '#6f43223a');
  for (const [x, y, r] of [
    [112, 826, 15],
    [74, 878, 8],
    [884, 700, 9],
    [852, 876, 21],
    [898, 840, 10],
  ])
    at(x, y + r * 0.5, 1, rnd(-0.2, 0.2), () => {
      dot(3, 5, r * 1.1, '#5d3a1f2e');
      dot(0, 0, r, R(-r * 0.3, -r * 0.5, r * 1.5, '#f7e6bb', '#d3a065', '#a06a3a'), '#6d4425', 1.2);
      dot(-r * 0.3, -r * 0.45, r * 0.3, '#fdf2d4a8');
    }, 0.72);
  cloud(52, 250, 0.95);
  cloud(238, 196, 0.5);
  cloud(700, 300, 0.62);
  rect(P - 4, P - 4, S + 8, 236, v(P - 4, P + 232, '#2f6d6a55', '#2f6d6a18', '#2f6d6a00'));
  screen(P - 4, P - 4, S + 8, 120, '#2f6d6a2e', 4);
  rect(P - 4, P - 4, S + 8, 170, R(480, 130, 320, '#ffffff26', '#ffffff00', '#ffffff00'));
}

/** A tapered printed streak, so the shell reads as motion rather than a wire. */
function ribbon(a: [number, number], b: [number, number], wa: number, wb: number, col: string) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  path(
    `M${a[0] + nx * wa} ${a[1] + ny * wa}L${b[0] + nx * wb} ${b[1] + ny * wb}L${b[0] - nx * wb} ${b[1] - ny * wb}L${a[0] - nx * wa} ${a[1] - ny * wa}Z`,
    col,
  );
}

/** One shell, ricocheting across the plate between the lettering and the toys. */
function ricochet() {
  const tail: [number, number] = [-40, 646];
  const hit: [number, number] = [452, 328];
  const head: [number, number] = [880, 196];
  ribbon(tail, hit, 0, 19, '#ffe9ab33');
  ribbon(hit, head, 16, 4, '#ffe9ab33');
  ribbon(tail, hit, 0, 10, '#fffcead2');
  ribbon(hit, head, 8, 2, '#fffcead2');
  ping(hit[0] + 6, hit[1] - 4, 0.5, 1.35);
  ball(898, 184, -0.28, false, 44);
}

/**
 * Puts a toy's drawn bounds exactly inside a box. `face` picks the head that
 * belongs to the character (the sprite's flag, not the paint), and `mirror`
 * turns the whole toy round so the two can face each other.
 */
function place(paint: Paint, face: boolean, box: [number, number, number, number], mirror = 1) {
  const [x, y, w, h] = box;
  const bounds = toyBounds(paint, face);
  const scale = Math.min(w / bounds.w, h / bounds.h);
  c.save();
  c.translate(x + w / 2, y + h / 2);
  c.scale(mirror * scale, scale);
  c.translate(-(bounds.x + bounds.w / 2), -(bounds.y + bounds.h / 2));
  tinToy(paint, face);
  c.restore();
}

/** Lettering on the top plate, centred and never clipped. */
function title(y: number, h: number) {
  const room = S - 60;
  let size = h;
  const natural = lettersWidth('TIN TUSSLE', size, { track: 14 });
  if (natural > room) size *= room / natural;
  const width = lettersWidth('TIN TUSSLE', size, { track: 14 });
  logo(P + (S - width) / 2, y, size, room);
}

function face() {
  rect(P, P, S, S, '#f2e5bd');
  landscape();

  at(648, 906, 1, 0, () => path('M0 0 L420 -90 L400 -34 L20 30Z', '#4a2c1721'));
  at(700, 872, 1, -0.12, () => dot(0, 0, 390, '#4a2c1738'), 0.09);
  at(688, 464, -1.34, -0.13, () => tinToy(PAINTS.tiger), 1.34);

  at(812, 528, 1, 0.02, () => dot(0, 0, 160, '#4a2c1733'), 0.1);
  at(716, 388, 0.43, 0.02, () => tinToy(PAINTS.shark, true));

  ricochet();
  title(P + 32, 106);

  screen(P, P, S, S, '#7d5a2a10', 5);
  for (let i = 0; i < 480; i++)
    dot(rnd(P, N - P), rnd(P, N - P), rnd(0.4, 1.7), rnd() < 0.5 ? '#fff6d34a' : '#6b4a3338');
  rect(P, P, S, S, R(480, 470, 640, '#00000000', '#00000000', '#4a2c1747'));
}

/** The anchor: a square poster of the two toys facing off, nothing cropped. */
function keyFace() {
  rect(P, P, S, S, '#f2e5bd');
  landscape();
  at(480, 872, 1, 0, () => dot(0, 0, 430, '#4a2c1733'), 0.07);
  at(300, 830, 1, 0, () => dot(0, 0, 210, '#4a2c1733'), 0.12);
  at(660, 830, 1, 0, () => dot(0, 0, 210, '#4a2c1733'), 0.12);
  place(PAINTS[TOYS.tig.paint], TOYS.tig.rival, [P + 4, 436, 404, 392], -1);
  place(PAINTS[TOYS.fin.paint], TOYS.fin.rival, [N - P - 408, 436, 404, 392]);
  ribbon([438, 636], [612, 486], 13, 13, '#ffe9ab3d');
  ribbon([612, 486], [N + 40, 402], 13, 3, '#ffe9ab3d');
  ribbon([438, 636], [612, 486], 7, 7, '#fffcead9');
  ribbon([612, 486], [N + 40, 402], 7, 1.6, '#fffcead9');
  ping(616, 480, 0.4, 1.35);
  ball(662, 462, -0.16, false, 44);
  title(96, 104);
  screen(P, P, S, S, '#7d5a2a0e', 5);
  for (let i = 0; i < 420; i++)
    dot(rnd(P, N - P), rnd(P, N - P), rnd(0.4, 1.6), rnd() < 0.5 ? '#fff6d34a' : '#6b4a3338');
  rect(P, P, S, S, R(480, 470, 640, '#00000000', '#00000000', '#4a2c1747'));
}

function frame(art: () => void) {
  rect(0, 0, N, N, v(0, N, '#efe7c9', '#c9c2ab', '#8e8a7c', '#e6dcbb', '#8e8a7c', '#c9c2ab', '#f4ecd0'));
  rect(3, 3, N - 6, N - 6, null, 15, '#6f6a55', 2);
  rect(8, 8, N - 16, N - 16, null, 13, '#fdf6da', 1.6);
  clip(rect(P, P, S, S, null, 10), art);
  rect(P, P, S, S, null, 10, '#f6ecc4', 3.2);
  rect(P + 3, P + 3, S - 6, S - 6, null, 8, ink, 2.4);
  clip(rect(P - 8, P - 8, S + 16, S + 16, null, 14), () => {
    at(0, P - 10, 1, 0, () => crimp(P, 0, S, 9));
    at(0, N - P + 1, 1, 0, () => crimp(P, 0, S, 9));
    at(P - 10, P, 1, Math.PI / 2, () => crimp(0, 0, S, 9));
    at(N - P + 1, P, 1, Math.PI / 2, () => crimp(0, 0, S, 9));
    wear(P - 12, P - 12, S + 24, 28, 280, '#fffbe8a8', '#2a101410');
    wear(P - 12, N - P - 10, S + 24, 28, 280, '#fffbe8a8', '#2a101410');
    wear(P - 14, P + 4, 26, S - 8, 240, '#fffbe8a8', '#2a101410');
    wear(N - P - 12, P + 4, 26, S - 8, 240, '#fffbe8a8', '#2a101410');
  });
  for (const [x, y] of [
    [P / 2 + 3, P / 2 + 3],
    [N - P / 2 - 3, P / 2 + 3],
    [P / 2 + 3, N - P / 2 - 3],
    [N - P / 2 - 3, N - P / 2 - 3],
  ])
    screw(x, y, 7);
}

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  const image = layer(N, N, () =>
    drawOn(c, () => {
      resetSeed(id === 'main' ? 4471 : 7281);
      frame(id === 'main' ? keyFace : face);
    }),
  );
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, size, size);
  ctx.restore();
}
