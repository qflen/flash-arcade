import { at, cream, crimp, c, deep, dot, ink, layer, line, path, rect, red, resetSeed, screen, v, wear } from './pen';
import { drum, toggle } from './lid';
import { letters, lettersWidth } from './letters';
import { PAINTS, type Paint } from './toy';

export type HudTargets = { pause: Box; sound: Box };
type Box = { x: number; y: number; w: number; h: number };

/**
 * The printed edge of the tin box, laid out on fixed slots:
 * dot + name + YOU tab | flip drum | wind-up tallies, then the centre round
 * plate, then the same three slots mirrored for the other toy, with the two
 * toggles in their own corner cell. Every x is mirrored about the plate axis
 * so the two halves stay exact.
 */
const cell = 20;
const toggleY = 27;
const edge = 20;
const nameX = 30;
const capName = 16;
const drumX = 120;
const tallyX = 150;
const tallyGap = 19;
const axis = 449;
const bar = 64;
/** hudArt is drawn 6 units low inside its plate; this puts content back on the bar. */
const lift = 6;

/** A wind-up key: bow, shaft and bit, still legible at 16 units. */
function tally(x: number, y: number, filled: boolean) {
  at(x, y, 1, 0, () => {
    const tone = filled ? v(-8, 8, '#fff3bb', '#e9bd52', '#a9762c') : v(-8, 8, '#f2e9cd', '#cfc4a3', '#9d947c');
    const edgeInk = filled ? '#7a4a1c' : '#8d8a76';
    dot(0, -5.4, 4.2, tone, edgeInk, 1.3);
    rect(-1.3, -2, 2.6, 9.4, tone, 0, edgeInk, 1);
    rect(-6.4, 5.6, 12.8, 2.4, tone, 0, edgeInk, 1);
    rect(-1.3, 7.4, 2.6, 2.2, filled ? '#a9762c' : '#9d947c', 0);
  });
}

const plates = new Map<string, HTMLCanvasElement>();

export function drawHud(round: number, scores: [number, number], target: number, local: 0 | 1, muted: boolean, skins: [Paint, Paint] = [PAINTS.tiger, PAINTS.shark]): HudTargets {
  const key = `${round}|${scores[0]}|${scores[1]}|${local}|${muted}|${target}|${skins[0].hull}${skins[1].hull}`;
  let plate = plates.get(key);
  if (!plate) {
    plate = layer(964, bar + 8, () => at(0, lift, 1, 0, () => hudArt(round, scores, target, local, muted, skins)));
    if (plates.size > 24) plates.delete(plates.keys().next().value!);
    plates.set(key, plate);
  }
  c.drawImage(plate, -2, 0);
  return {
    pause: { x: 910, y: toggleY, w: cell, h: cell },
    sound: { x: 934, y: toggleY, w: cell, h: cell },
  };
}

function hudArt(round: number, scores: [number, number], target: number, local: 0 | 1, muted: boolean, skins: [Paint, Paint]) {
  resetSeed(90210);
  rect(-2, 0, 964, bar + 8, v(0, bar + 8, '#d4ccb4', '#96917f', '#625f55'), 0, ink, 2);
  rect(-2, 0, 964, bar, v(0, bar, '#f4e7c1', '#e8d6ab', '#d8c08d'), 0, ink, 2);
  screen(-2, 0, 964, bar, '#b79b6755', 4);
  crimp(-2, bar - 7, 964, 9);
  rect(-2, 0, 964, 4, red, 0);
  line('M897 6 V46', '#c0a877', 1.2);

  for (const seat of [0, 1] as const) {
    const p = skins[seat];
    const label = seat ? 'FIN' : 'TIG';
    const w = lettersWidth(label, capName, { track: 10 });
    const x = seat ? axis * 2 - nameX - w : nameX;
    const dotX = seat ? axis * 2 - edge : edge;
    letters(label, x, 10, capName, { col: seat ? deep : '#8f3325', key: null, track: 10, weight: 700 });
    dot(dotX, 18, 3.2, seat ? p.ink[2] : p.ink[3]);
    if (local === seat) {
      const tag = lettersWidth('YOU', 9, { track: 8 }) + 9;
      const tx = seat ? x - tag - 7 : x + w + 7;
      rect(tx, 12, tag, 15, seat ? deep : '#8f3325', 1.6);
      letters('YOU', tx + 4.5, 14.4, 9, { col: cream, key: null, track: 8, weight: 700 });
    }
    drum(String(scores[seat]), seat ? axis * 2 - drumX : drumX, 27, 28, 34);
    for (let i = 0; i < target; i++) {
      const step = tallyX + i * tallyGap;
      tally(seat ? axis * 2 - step : step, 27, i < scores[seat]);
    }
  }

  const title = 'ROUND ' + String(round);
  const w = lettersWidth(title, 14, { track: 9 });
  letters(title, axis - w / 2, 8, 14, { col: deep, key: cream, track: 9, weight: 700 });
  const sub = `BEST OF ${target * 2 - 1}`;
  const sw = lettersWidth(sub, 8, { track: 7 });
  letters(sub, axis - sw / 2, 28, 8, { col: '#6a6250', key: null, track: 7, weight: 700 });

  toggle(910, toggleY, cell, () => path('M-4.5 -6 L-4.5 6 L5 0Z', ink));
  toggle(934, toggleY, cell, () => {
    path('M-6 -5 H-2.5 L1.5 -8.5 V8.5 L-2.5 5 H-6Z', ink);
    if (muted) line('M-9 -8 L9 8', red, 2.2);
    else {
      line('M4 -3 Q8 0 4 3', ink, 1.6);
      line('M7 -6 Q12 0 7 6', ink, 1.4);
    }
  });
  wear(-2, 0, 964, bar, 260);
}
