import { at, bevel, col, cream, crimp, c, dot, ink, layer, line, rect, red, resetSeed, v, wear } from './pen';
import { letters, lettersWidth } from './letters';
import { PAINTS, type Paint } from './toy';

export type Box = { x: number; y: number; w: number; h: number };

/**
 * The printed edge of the tin lid: dot + name + YOU tab | flip drum | wind-up
 * tallies, the round plate on the axis, then the same slots mirrored, with the
 * two toggles in their own corner cell.
 */
const AXIS = 320;
const BAR = 44;
const dotX = 16;
const nameX = 24;
const capName = 12;
const drumX = 92;
const tallyX = 116;
const tallyGap = 13;


/** A wind-up key: bow, shaft and bit, still legible at 12 units. */
function tally(x: number, y: number, filled: boolean) {
  at(x, y, 1, 0, () => {
    const tone = filled ? '#f7c85a' : '#cfc7ae';
    const edge = filled ? '#8a5214' : '#8b8570';
    dot(0, -3.6, 3, tone, edge, 1.1);
    rect(-1, -1.4, 2, 6.4, tone, 0, edge, 0.9);
    rect(-4.4, 4, 8.8, 1.8, tone, 0, edge, 0.9);
  });
}

const plates = new Map<string, HTMLCanvasElement>();

export function drawHud(
  round: number,
  scores: [number, number],
  target: number,
  local: 0 | 1,
  skins: [Paint, Paint] = [PAINTS.tiger, PAINTS.shark],
) {
  const key = `${round}|${scores[0]}|${scores[1]}|${local}|${target}|${skins[0].hull}${skins[1].hull}`;
  let plate = plates.get(key);
  if (!plate) {
    plate = layer(640, BAR + 1, () => hudArt(round, scores, target, local, skins));
    if (plates.size > 32) plates.delete(plates.keys().next().value!);
    plates.set(key, plate);
  }
  c.drawImage(plate, 0, 0);
}

function hudArt(round: number, scores: [number, number], target: number, local: 0 | 1, skins: [Paint, Paint]) {
  resetSeed(90210);
  rect(0, 0, 640, BAR, '#f3e6bd');
  rect(0, 0, 640, 4, red);
  rect(0, BAR - 5, 640, 5, '#c8b183');
  line('M0 1.4 H640', '#ff9d6b', 1.2);
  line(`M0 ${BAR - 5} H640`, '#8d7a51', 1.4);

  for (const seat of [0, 1] as const) {
    const p = skins[seat];
    const label = seat ? 'FIN' : 'TIG';
    const w = lettersWidth(label, capName, { track: 8 });
    const x = seat ? AXIS * 2 - nameX - w : nameX;
    letters(label, x, 7, capName, {
      col: seat ? col.deep : '#c0331c',
      key: null,
      track: 8,
      weight: 700,
      bevel: ['#ffffff90', '#00000020'],
    });
    dot(seat ? AXIS * 2 - dotX : dotX, 13, 4, seat ? p.ink[2] : p.ink[1], ink, 1.4);
    if (local === seat) {
      const tag = lettersWidth('YOU', 7, { track: 6 }) + 8;
      const tx = seat ? x - tag - 5 : x + w + 5;
      rect(tx, 7.5, tag, 12, seat ? col.deep : '#c0331c', 2, ink, 1.2);
      letters('YOU', tx + 4, 9.2, 7, { col: cream, key: null, track: 6, weight: 700 });
    }
    const dx = seat ? AXIS * 2 - drumX : drumX;
    const dw = 20, dh = 26;
    rect(dx - dw / 2, 9, dw, dh, v(9, 35, '#fff8dd', '#e2cfa0'), 3, ink, 1.6);
    const num = String(scores[seat]);
    const nw = lettersWidth(num, 16, { track: 0 });
    letters(num, dx - nw / 2, 14, 16, { col: col.deep2, key: null, track: 0, weight: 700 });
    line(`M${dx - dw / 2 + 1} 22 H${dx + dw / 2 - 1}`, '#b9a374', 1);
    for (let i = 0; i < target; i++) {
      const step = tallyX + i * tallyGap;
      tally(seat ? AXIS * 2 - step : step, 22, i < scores[seat]);
    }
  }

  const title = 'ROUND ' + String(round);
  const w = lettersWidth(title, 12, { track: 7 });
  letters(title, AXIS - w / 2, 6, 12, { col: col.deep, key: cream, track: 7, weight: 700 });
  const sub = `FIRST TO ${target}`;
  const sw = lettersWidth(sub, 7, { track: 6 });
  letters(sub, AXIS - sw / 2, 24, 7, { col: '#8a7a55', key: null, track: 6, weight: 700 });

  bevel(0, 0, 640, BAR - 5, 0, '#ffffffb0', '#5b4a2a55');
  crimp(2, BAR - 2, 636, 9);
  wear(0, 0, 640, BAR, 40, '#fff8dc', '#3b2a2a18');
}
