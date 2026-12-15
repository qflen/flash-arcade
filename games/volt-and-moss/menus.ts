import type { Art } from './art.ts';
import { levels } from './sim/levels.ts';
import type { State } from './sim/index.ts';
import { clock, pad } from './scene.ts';
import { marks, score, type Best } from './progress.ts';

export interface Button {
  label: string;
  level?: number;
  x: number;
  y: number;
  w: number;
  h: number;
  run: () => void;
}

export function panel(a: Art, title: string, color = 'steel') {
  a.at(480, 92, 1, -0.027);
  const shape = 'M-198 -40H198L225 -17V17L198 41H-201L-225 18V-18Z';
  a.at(0, 8);
  a.P(shape, a.ink, a.ink, 8);
  a.end();
  const paint = color === 'red' ? ['#ab5d30', '#912e1e', '#522120'] :
    color === 'green' ? ['#709732', '#2e652e', '#103029'] : ['#546468', '#28363e', '#162029'];
  a.P(shape, a.V(-40, 80, paint), a.ink, 9);
  a.P(shape, null, '#d9924d', 3);
  a.rag(-202, -38, 405, 76, 462, 0.26);
  a.stamp(title, 0, 0, 41, '#ffda72', Math.min(363, title.length * 34), 0.65);
  for (const u of [-206, 206]) a.screw(u, 0, 1.22);
  a.end();
}

export function cabinet(a: Art, title: string) {
  a.B(0, 0, 960, 616, '#08111ac5');
  a.B(129, 95, 702, 472, a.V(95, 472, a.steel), a.ink, 8, 10);
  a.B(141, 109, 678, 443, a.V(109, 443, ['#354547', '#171c24', '#373a3c']), '#c68c57', 2, 5);
  for (const x of [155, 805]) for (const y of [124, 538]) a.screw(x, y, 1.35);
  a.rag(144, 113, 670, 433, 1300, 0.17);
  panel(a, title);
}

export function tutorial(a: Art) {
  cabinet(a, 'HOW TO PLAY');
  a.volt(242, 222, 0.49, 0.09);
  a.moss(719, 222, 0.49, -0.08);
  a.stamp('VOLT', 242, 305, 20, '#67efff');
  a.stamp('MOSS', 719, 305, 20, '#ccff60');
  a.type('A  W  D', 242, 343, 24);
  a.type('←  ↑  →', 719, 343, 26);
  a.trench(176, 381, 132, true);
  a.trench(653, 381, 132, false);
  a.type('Left    •    Jump    •    Right', 480, 177, 20);
  a.type('S or ↓ flips a switch', 480, 219, 20);
  a.type('Hold jump to go higher.', 480, 261, 20);
  a.type('Stand in both doors to finish.', 480, 303, 20);
  a.type('Solo: Space swaps heroes.', 480, 345, 20, '#ffcf5e');
  a.type('Online: either set of keys.', 480, 386, 19);
  a.type('Volt crosses wires. Moss crosses thorns. Both sink in tar.', 480, 443, 21);
}

export function breakers(a: Art, best: (Best | null)[], limit: number, select: (id: number) => void, buttons: Button[]) {
  cabinet(a, 'BREAKERS');
  const chapters = ['SWITCHYARD', 'TURBINE HALL', 'GREENHOUSE', 'WINDING ROOM'];
  for (const [i, chapter] of chapters.entries()) {
    const y = 180 + i * 73;
    const paint = ['#9b4c33','#486380','#3e7544','#913f22'][i];
    a.B(157, y - 24, 167, 48, a.V(y - 24, 48, [paint, '#1f252d']), a.ink, 2, 3);
    a.stamp(chapter, 241, y, 16, '#ffe4a5', 131);
    for (const x of [167, 315]) a.screw(x, y, 0.64);
    a.wire(`M324 ${y}H790`, 5);
  }
  levels.forEach((level, i) => {
    const x = 384 + (i % 5) * 93, y = 180 + Math.floor(i / 5) * 73;
    const record = best[i], locked = i > limit;
    a.B(x - 38, y - 29, 76, 58, a.V(y - 29, 58, a.steel), a.ink, 3, 4);
    a.B(x - 32, y - 23, 64, 46, '#162028', a.ink, 2);
    a.segment(pad(i + 1), x - 14, y - 10, 14, locked ? '#ad9576' : '#ffc04b');
    a.lampEye(x + 15, y - 10, record ? 1 : locked ? 0 : 3, 0.61);
    const top = y + (record ? 1 : 6);
    a.B(x - 26, top, 52, 16, a.V(top, 16, locked ? a.steel : a.brass), a.ink, 2, 2);
    if (record) {
      const grade = marks(i, record);
      a.stamp(`${grade.time} ${grade.gems}`, x, top + 8, 12, a.cream, 26, 0.8);
    } else if (locked) {
      a.E(x, y + 9, 6, 7, null, '#b4ada4', 2);
      a.B(x - 8, y + 8, 16, 13, '#b4ada4', a.ink, 1.5, 2);
      a.dot(x, y + 14, 2, a.ink);
    } else for (const v of [5, 10]) a.L([x - 15, top + v, x + 15, top + v], a.ink, 2);
    if (!locked) buttons.push({ label: level.name, level: i, x, y, w: 81, h: 63, run: () => select(i) });
  });
}

export function instrument(a: Art, id: string, seat: number, heading: string, angle: number) {
  const lost = id === 'partner-left', won = id === 'rematch';
  if (won || lost) a.B(0, 0, 960, 616, '#0b0b198c');
  a.housing(id);
  panel(a, heading, lost ? 'red' : won ? 'green' : 'steel');
  a.porthole(234, id, true, seat === 0);
  a.porthole(726, id, false, seat === 1);
  a.meter(angle);
}

export function invite(a: Art, link: string, copied: boolean) {
  a.B(358, 316, 244, 41, '#17171c', a.ink, 2, 4);
  a.type(new URL(link).searchParams.get('room') ?? '', 480, 338, 35, '#ffcf60', 800, 'Courier New, monospace');
  a.type(copied ? 'Link copied!' : 'Waiting for a friend…', 480, 385, 26);
  a.B(156, 411, 481, 60, '#13191d', a.ink, 4, 4);
  a.L([159, 472, 634, 472], '#8c8e7f', 1.4);
  const split = link.lastIndexOf('games/');
  for (const [j, line] of [link.slice(0, split), link.slice(split)].entries()) {
    a.type(line, 396, 429 + j * 24, 18, '#ffdc82', 700, 'Courier New, monospace', 461);
  }
}

export function ranks(a: Art, state: State, y: number) {
  const value = score(state);
  const grade = marks(state.level, value);
  a.B(334, y - 21, 292, 42, '#17171c', a.ink, 2, 4);
  a.segment(clock(value.time), 390, y, 20);
  a.stamp(grade.time, 452, y, 22, '#ffcc4a');
  a.gem(489, y, true, 0.67, false);
  a.gem(505, y, false, 0.67, false);
  a.type(`${value.gems} / ${grade.total}`, 549, y, 18);
  a.stamp(grade.gems, 601, y, 22, '#ffcc4a');
}
