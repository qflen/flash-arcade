import { at, blue, box, c, dot, G, golden, ink, mint, path, red, text, white } from './pen';
import { captains } from '../content';

export function bevel(
  x: number,
  y: number,
  w: number,
  h: number,
  style: 'blue' | 'gold' | 'teal' | 'red' | 'steel' | 'ice',
  radius = 2,
) {
  const colors = {
    blue: ['#95ceff', '#508aca', '#255ba5', '#113979', '#2666a6'],
    gold: ['#fff6b0', '#ffe356', '#ffc91e', '#ed9315', '#ffcf30'],
    teal: ['#a4fff2', '#34bfb4', '#068b88', '#075763', '#007579'],
    red: ['#ffaaa1', '#f56b44', '#c6371a', '#94242b', '#b91935'],
    steel: ['#fff', '#e5ecf1', '#d8dce2', '#adb7c4', '#e5edf5'],
    ice: ['#f1fcff', '#d2edff', '#bedef8', '#87b2e0', '#d1edff'],
  }[style];
  const left = x - w / 2,
    top = y - h / 2;
  c.save();
  c.shadowColor = '#0008';
  c.shadowOffsetY = 4;
  c.shadowBlur = 4;
  box(left, top, w, h, ink, null, 1, radius);
  c.restore();
  box(
    left,
    top,
    w,
    h,
    G(top, top + h, colors[0], colors[1], [0.49, colors[2]], [0.5, colors[3]], colors[4]),
    '#111a30',
    1.8,
    radius,
  );
  box(left + 1.5, top + 1.5, w - 3, h - 3, null, '#ffffffce', 1, Math.max(0, radius - 1));
  box(left + 3, top + h - 4, w - 6, 2, '#0003');
}

export function button(
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  primary: boolean,
  focus: boolean,
) {
  bevel(x, y, w, h, focus ? 'gold' : primary ? 'blue' : 'ice');
  if (focus) {
    path(`M${x - w / 2 + 9} ${y - 7} l9 7 -9 7Z`, blue);
    path(`M${x + w / 2 - 9} ${y - 7} l-9 7 9 7Z`, blue);
  }
  const size = Math.min(27, h * 0.56),
    bright = primary && !focus;
  text(label, x, y + 1, size, bright ? ink : white, w - 46, bright ? ink : white, 1, 0.04);
  text(label, x, y - 1, size, bright ? white : blue, w - 46, bright ? white : blue, 0.65, 0.04);
}

export function tvButton(x: number, y: number, kind: 'mute' | 'sound' | 'pause' | 'menu') {
  c.save();
  c.lineJoin = 'miter';
  bevel(x, y, 38, 38, 'blue', 0);
  c.restore();
  at(x, y, 1, () => {
    if (kind === 'pause') {
      box(-9, -10, 7, 20, white);
      box(3, -10, 7, 20, white);
    } else if (kind === 'menu') for (const j of [-7, 0, 7]) box(-10, j - 1.5, 20, 3, white);
    else {
      path('M-12 -5H-7L0 -11V11L-7 5H-12Z', white);
      if (kind === 'mute') path('M5 -4L13 4 M13 -4L5 4', null, golden, 3);
      else path('M5 -5Q9 0 5 5 M8 -9Q16 0 8 9', null, white, 2.5);
    }
  });
}

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function scoreboard(
  a: number,
  b: number,
  seconds: number,
  extra: boolean,
  ids: number[],
  seat?: number,
) {
  bevel(480, 28, 380, 39, 'blue');
  bevel(366, 28, 149, 36, 'teal');
  bevel(594, 28, 149, 36, 'red');
  bevel(480, 59, extra ? 182 : 94, 25, 'steel');
  box(442, 10, 76, 36, G(10, 46, '#162037', '#344369', '#0d1326'), ink);
  for (const i of [0, 1]) {
    const score = i ? b : a;
    const x = i ? 600 : 360;
    text(captains[ids[i]].name.toUpperCase(), x, 24, 21, white, 110, blue, 2, 0.07);
    for (const j of [-1, 0, 1])
      dot(x + 14 * j, 39, 4, score > j + 1 ? golden : '#1a2441', score > j + 1 ? ink : '#ffffffb3', 1);
    if (i === seat) text('YOU', i ? 696 : 264, 27, 17, white, 45, blue, 3, 0.1);
  }
  text(`${a} : ${b}`, 480, 27, 28, white, 71, ink, 2);
  text((extra ? 'GOLDEN GOAL   ' : '') + clock(seconds), 480, 58, 18, blue, 167);
}

export function footer(two: boolean, practice: boolean, seat: number, hint: string) {
  box(0, 503, 960, 37, G(503, 540, '#578bbe', '#203d6a', '#142748', '#294471'), ink, 2);
  box(0, 505, 960, 1, '#caeeff');
  for (const i of [0, 1]) {
    const x = 15 + 589 * i;
    const color = (i ? red : mint)[0];
    if (!two && i !== seat) {
      text(practice ? 'Still searching for a rival…' : hint, x + 165, 522, 17, white, 316);
      continue;
    }
    text(two ? `P${i + 1}` : 'YOU', x + 16, 522, 18, color, 39, ink, 2, 0.11);
    let a = x + 47;
    for (const [key, hint] of i
      ? [
          ['← →', 'Move'],
          ['↑', 'Jump'],
          ['↓', 'Kick'],
        ]
      : [
          ['A D', 'Move'],
          ['W', 'Jump'],
          ['S', 'Kick'],
        ]) {
      const w = key.length === 1 ? 26 : 45;
      box(a, 511, w, 23, G(511, 535, white, '#dde7f3', '#b0c5de'), blue, 2, 3);
      box(a + 2, 530, w - 4, 2, '#8297b8');
      text(key, a + w / 2, 521, i ? 19 : 16, blue, w - 3, blue, 0.5);
      text(hint, a + w + 30, 522, 16, white, 51);
      a += w + 68;
    }
  }
  bevel(480, 522, 210, 32, 'steel');
  text('MULCHMORE', 480, 518, 17, '#1b5838', 188, null, 1, 0.13);
  text('C O M P O S T', 480, 531, 10, '#1b5838');
}
