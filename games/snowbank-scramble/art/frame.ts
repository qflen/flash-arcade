import { A, H, I, L, STAGE_H, STAGE_W, SNOW_HI, T, W, WOOD, WOOD_DEEP, d, fx, layer, r } from './pen';
import { lamp, post } from './sprites';
import { FIELD_X } from './pen';

export const BAR_TOP = 40;
export const BAR_BOTTOM = STAGE_H - 38;

/** A plank with a light top edge, a dark foot and iron studs: the frame's only material. */
function plank(x: number, y: number, w: number, h: number, studs = 0) {
  r(x, y, w, h, I);
  r(x + 1, y + 1, w - 2, h - 2, WOOD);
  r(x + 1, y + 1, w - 2, 2, '#9b6449');
  r(x + 1, y + h - 4, w - 2, 3, WOOD_DEEP);
  for (let i = 0; i < studs; i++) {
    const sx = x + 14 + Math.round((i * (w - 28)) / Math.max(1, studs - 1));
    r(sx - 1, y + h - 8, 3, 3, I);
    d(sx, y + h - 7, H);
  }
}

function rails() {
  for (const side of [0, STAGE_W - 35]) {
    r(side, 0, 35, STAGE_H, T);
    for (let y = 0; y < STAGE_H; y += 6) r(side + (side ? 6 : 0), y, 29, 3, '#124a5c');
    // A fence run: two timbers and posts every 64 px, lamps at the thirds.
    const cx = side + 17;
    for (const dx of [-7, 7]) { r(cx + dx - 2, 0, 4, STAGE_H, WOOD_DEEP); r(cx + dx - 1, 0, 2, STAGE_H, WOOD); }
    for (let y = 74; y < STAGE_H; y += 64) post(cx, y);
    for (const y of [104, 214, 324]) lamp(cx, y);
    r(side, 0, 3, STAGE_H, I);
    r(side + (side ? 32 : 0), 0, 3, STAGE_H, I);
  }
}

function field() {
  const w = 15 * 32, h = 10 * 32;
  // A 3 px ink gutter and a 2 px snow lip: the field sits inside the frame.
  r(FIELD_X - 3, 42 - 3, w + 6, 3, I);
  r(FIELD_X - 3, 42 + h, w + 6, 3, I);
  r(FIELD_X - 3, 42, 3, h, I);
  r(FIELD_X + w, 42, 3, h, I);
  r(FIELD_X - 2, 42 - 2, w + 4, 1, W);
  r(FIELD_X - 2, 42 - 2, 1, h + 4, SNOW_HI);
  r(FIELD_X + w + 1, 42 - 2, 1, h + 4, A);
  r(FIELD_X - 2, 42 + h + 1, w + 4, 1, A);
}

/** The bars, rails and field edge: painted once, never touched again. */
export function frame() {
  return layer(STAGE_W, STAGE_H, () => {
    rails();
    plank(0, 0, STAGE_W, BAR_TOP, 7);
    plank(0, BAR_BOTTOM, STAGE_W, STAGE_H - BAR_BOTTOM, 5);
    field();
  });
}

/** Snow drifting over the static rails, so the frame still moves a little at rest. */
export function flurry(now: number) {
  if (!fx()) return;
  const n = fx() > 1 ? 22 : 10;
  for (let i = 0; i < n; i++) {
    const seed = i * 97;
    const x = (seed * 37 + Math.floor(now / 74) * (i % 3 + 1)) % STAGE_W;
    const y = (seed * 13 + Math.floor(now / 48) * (i % 4 + 2)) % STAGE_H;
    if (x > FIELD_X - 2 && x < FIELD_X + 480 && y > 42 && y < 362) continue;
    r(x, y, i % 4 === 0 ? 2 : 1, 1, i % 3 ? W : L);
  }
}
