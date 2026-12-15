import { at, blue, box, clip, dot, G, golden, ink, mint, path, red, text, white, W } from './pen';
import { captains } from '../content';

// Period bevels: a hard two-stop face, a light rim along the top edge, a dark
// lip along the bottom, a 1 px outline and a flat drop shadow. No gloss, no
// blurred glow, no five-stop sheen.
const tones = {
  blue: ['#7ec0f2', '#3d80c4', '#1e4a83'],
  teal: ['#63e9df', '#11a6a3', '#0a6a74'],
  red: ['#ff9670', '#d8472c', '#8e1f2a'],
  gold: ['#ffeb8d', '#ffc31f', '#c07510'],
  steel: ['#f4f8fc', '#d3dee9', '#93a4b6'],
  ink: ['#3a4359', '#1d2438', '#11162a'],
};

export type Tone = keyof typeof tones;

export function plate(x: number, y: number, w: number, h: number, tone: Tone, focus = false) {
  const [lit, mid, dark] = tones[tone];
  const left = x - w / 2,
    top = y - h / 2,
    r = Math.min(4, h / 4);
  box(left + 1.5, top + 3, w, h, '#0d12269c', null, 0, r);
  box(left, top, w, h, mid, ink, 1.4, r);
  clip(
    (() => {
      const p = new Path2D();
      p.roundRect(left + 1, top + 1, w - 2, h - 2, r);
      return p;
    })(),
    () => {
      box(left, top, w, h * 0.46, lit);
      box(left, top + h - 2.5, w, 2.5, dark);
      box(left + 2, top + h * 0.5, w - 4, 1, '#ffffff3d');
    },
  );
  if (focus) box(left - 2.5, top - 2.5, w + 5, h + 5, null, golden, 2, r + 2);
  return { left, top, w, h };
}

export function bar(x: number, y: number, w: number, h: number, label: string, tone: Tone = 'teal', focus = false) {
  plate(x, y, w, h, focus ? 'gold' : tone, focus);
  const size = Math.min(19, h * 0.52);
  text(label, x, y + 0.5, size, focus ? ink : white, w - 16, focus ? null : blue, 1.2, 0.05);
  return { action: undefined };
}

export function keycap(x: number, y: number, label: string, size = 12) {
  const w = Math.max(18, label.length * size * 0.66 + 8),
    h = 17;
  box(x - w / 2, y - h / 2, w, h, G(y - h / 2, y + h / 2, white, '#dde7f3', '#aabdd5'), blue, 1.2, 3);
  box(x - w / 2 + 1, y + h / 2 - 2.5, w - 2, 1.6, '#7d92b1');
  text(label, x, y - 0.5, size, blue, w - 4, null, 0, 0.04);
  return w;
}

export function tvButton(x: number, y: number, kind: 'mute' | 'sound' | 'pause' | 'menu' | 'music' | 'note') {
  plate(x, y, 26, 26, 'blue');
  at(x, y - 2, 1, () => {
    if (kind === 'pause') {
      box(-6, -7, 4.6, 14, white);
      box(2.4, -7, 4.6, 14, white);
    } else if (kind === 'menu') for (const j of [-5, 0, 5]) box(-7, j - 1, 14, 2.4, white);
    else if (kind === 'music') {
      path('M-3 6V-6L7 -8.5V3.5', null, white, 1.6);
      dot(-4.5, 6, 3.1, white);
      dot(5.5, 3.5, 3.1, white);
    } else {
      path('M-8 -3.5H-4.6L0.4 -8V8L-4.6 3.5H-8Z', white);
      if (kind === 'mute') path('M4 -3L9 3 M9 -3L4 3', null, golden, 2);
      else path('M4 -3.5Q7 0 4 3.5 M6.5 -6Q11 0 6.5 6', null, white, 1.6);
    }
  });
}

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// Free-kick TV furniture: a dark slab across the top of the stage with the two
// captain names in their kit colour, the score at the outer edges and the clock
// over the score in the middle.
export function scoreboard(a: number, b: number, seconds: number, extra: boolean, ids: number[], seat?: number) {
  box(0, 0, W, 58, G(0, 58, '#243050', '#141a2c', '#0e1322'));
  box(0, 56, W, 2, '#0a0e19');
  box(0, 0, W, 1.5, '#54608a');
  const names = [0, 1].map((i) => captains[ids[i]].name.toUpperCase());
  for (const i of [0, 1]) {
    const x = i ? W - 86 : 86;
    plate(x, 15, 142, 19, i ? 'red' : 'teal');
    text(names[i], x, 11.5, 13, white, 128, blue, 1.6, 0.05);
    if (i === seat) text('YOU', i ? x - 84 : x + 84, 12, 10, golden, 36);
    for (const j of [-1, 0, 1]) dot(x + 11 * j, 29.5, 2.6, (i ? b : a) > j + 1 ? golden : '#22304d', (i ? b : a) > j + 1 ? ink : null, 0.8);
    text(String(i ? b : a), i ? W - 20 : 20, 33, 33, white, 46, blue, 2.4, 0.07);
  }
  text(clock(seconds), W / 2, 10, 13, extra ? golden : white, 90, blue, 1.6, 0.04);
  text(`${a} - ${b}`, W / 2, 30, 26, white, 74, blue, 2, 0.03);
  if (extra) text('GOLDEN GOAL', W / 2, 40, 11, golden, 110, null, 0.8, 0.06);
}

export function keyRow(x: number, y: number, seat: number, two: boolean, label: string) {
  const keys = seat
    ? ([
        ['← →', 'MOVE'],
        ['↑', 'JUMP'],
        ['↓', 'KICK'],
      ] as const)
    : ([
        ['A D', 'MOVE'],
        ['W', 'JUMP'],
        ['S', 'KICK'],
      ] as const);
  text(label, x + 4, y - 4, 8.2, two ? (seat ? red[0] : mint[0]) : golden, 20, ink, 1.2, 0.07);
  let dx = x + 14;
  for (const [key, hint] of keys) {
    const w = keycap(dx + 11, y, key, key.length > 1 ? 8 : 9);
    text(hint, dx + 11 + w / 2 + 15, y - 3, 7.2, white, 28, blue, 1.2, 0.05);
    dx += w + 34;
  }
}

export function footer(two: boolean, practice: boolean, seat: number, hint: string) {
  box(0, 396, W, 54, G(396, 450, '#2f5f3a', '#224b2f', '#193c28'));
  box(0, 396, W, 1.5, '#9be08a');
  box(0, 397.5, W, 1, '#12301f');
  if (two || practice) keyRow(8, 406, practice ? seat : 0, two, two ? 'P1' : 'YOU');
  if (two) keyRow(214, 406, 1, true, 'P2');
  if (!two) text(hint, 176, 410, 10, white, 220, blue, 1.4, 0.04);
  sponsor(150, 432);
}

export function sponsor(x: number, y: number) {
  plate(x, y, 118, 15, 'steel');
  text('MULCHMORE', x, y - 3, 9.5, '#1b5838', 106, null, 0, 0.12);
  text('C O M P O S T', x, y + 4, 5.4, '#2f7a4a');
}

export function bigPlay(x: number, y: number, w: number, h: number, label: string) {
  plate(x, y, w, h, 'gold', true);
  path(
    `M${x - w / 2 + 16} ${y - h / 2 + 9} l${h * 0.36} ${h / 2 - 9} l-${h * 0.36} ${h / 2 - 9}Z`,
    blue,
  );
  text(label, x + 12, y, 21, blue, w - 62, null, 0, 0.06);
}
