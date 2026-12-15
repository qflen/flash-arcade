import { at, cream, crimp, c, deep, dot, ink, layer, line, path, rect, red, resetSeed, screen, v, wear } from './pen';
import { drum, toggle } from './lid';
import { letters, lettersWidth } from './letters';
import { PAINTS } from './toy';

export type HudTargets = { pause: Box; sound: Box };
type Box = { x: number; y: number; w: number; h: number };
const pause: Box = { x: 922, y: 26, w: 24, h: 24 };

function tally(x: number, y: number, filled: boolean) {
  at(x, y, 1.02, 0, () => {
    path('M-2 3 L-2 12', null, filled ? deep : '#a29c86', 2.6);
    path(
      'M0 -4 C-15 -21 -23 14 -2 4 L-2 7 H2 V4 C23 14 15 -21 0 -4Z',
      filled ? v(-21, 26, '#fff3bb', '#e9bd52', '#a9762c') : v(-21, 26, '#efe6c8', '#cfc4a3', '#9d947c'),
      filled ? ink : '#7d7a68',
      filled ? 1.5 : 1.2,
    );
  });
}

const plates = new Map<string, HTMLCanvasElement>();

export function drawHud(round: number, scores: [number, number], target: number, local: 0 | 1, muted: boolean): HudTargets {
  const key = `${round}|${scores[0]}|${scores[1]}|${local}|${muted}`;
  let plate = plates.get(key);
  if (!plate) {
    plate = layer(964, 64, () => at(2, 6, 1, 0, () => hudArt(round, scores, target, local, muted)));
    if (plates.size > 24) plates.delete(plates.keys().next().value!);
    plates.set(key, plate);
  }
  c.drawImage(plate, -2, -6);
  return { pause, sound: { x: 886, y: pause.y, w: 24, h: 24 } };
}

function hudArt(round: number, scores: [number, number], target: number, local: 0 | 1, muted: boolean) {
  resetSeed(90210);
  rect(-2, -6, 964, 64, v(-6, 64, '#d4ccb4', '#96917f', '#625f55'), 0, ink, 2);
  rect(-2, 0, 964, 52, v(0, 52, '#f4e7c1', '#e8d6ab', '#d8c08d'), 0, ink, 2);
  screen(-2, 0, 964, 52, '#b79b6755', 4);
  crimp(-2, 46, 964, 9);
  rect(-2, -2, 964, 4, red, 0);

  for (const seat of [0, 1] as const) {
    const p = seat ? PAINTS.shark : PAINTS.tiger;
    const name = seat ? 'FIN' : 'TIG';
    const tags = lettersWidth(name, 22, { track: 9 });
    const x = seat ? 950 - tags : 16;
    letters(name, x, 8, 22, { col: seat ? deep : '#8f3325', key: null, track: 9, weight: 20 });
    dot(seat ? x - 7 : x + tags + 7, 19, 3.2, seat ? p.ink[2] : p.ink[3]);
    if (local === seat) {
      const tag = lettersWidth('YOU', 9, { track: 7 });
      const tx = seat ? x + tags - tag : x;
      rect(tx - 3, 33, tag + 6, 12, seat ? deep : '#8f3325', 1.4);
      letters('YOU', tx, 34.5, 9, { col: cream, key: null, track: 7, weight: 28 });
    }
    const drumX = seat ? 836 : 128;
    drum(String(scores[seat]), drumX, 24, 30, 38);
    for (let i = 0; i < target; i++) {
      const key = seat ? 196 + i * 20 : 768 - i * 20;
      tally(key, 22, i < scores[seat]);
    }
  }

  const title = 'ROUND ' + String(round);
  const w = lettersWidth(title, 17, { track: 8 });
  letters(title, 480 - w / 2, 6, 17, { col: deep, key: cream, track: 8, weight: 22 });
  c.font = 'bold 9px Verdana, Geneva, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#5f5c4c';
  c.fillText(`BEST OF ${target * 2 - 1}`, 480, 33);

  toggle(pause.x, pause.y, pause.w, () => path('M-5 -7 L-5 7 L5 0Z', ink));
  toggle(886, pause.y, 24, () => {
    path('M-7 -6 H-3 L2 -10 V10 L-3 6 H-7Z', ink);
    if (muted) line('M-11 -10 L11 10', red, 2.6);
    else {
      line('M5 -4 Q10 0 5 4', ink, 1.8);
      line('M8 -7 Q14 0 8 7', ink, 1.6);
    }
  });
  wear(-2, 0, 964, 52, 260);
}
