import type { Art } from './art.ts';
import { levels } from './sim/levels.ts';
import type { State } from './sim/index.ts';
import { clock, pad } from './scene.ts';
import { marks, score, type Best } from './progress.ts';

export interface Button {
  label: string;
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
  a.stamp('SWITCHYARD', 480, 182, 22, '#ffd875');
  levels.forEach((level, i) => {
    const x = 232 + (i % 5) * 124, y = 289;
    const record = best[i], locked = i > limit;
    a.B(x - 49, y - 71, 98, 142, a.V(y - 70, 140, a.steel), a.ink, 3, 4);
    a.B(x - 37, y - 59, 74, 118, '#162028', a.ink, 3);
    a.segment(pad(i + 1), x - 7, y - 39, 20, locked ? '#88715a' : '#ffc04b');
    a.lampEye(x + 24, y - 39, record ? 1 : locked ? 0 : 3, 0.68);
    const top = y + (record ? -20 : 3);
    a.B(x - 30, top, 60, 32, a.V(top, 32, locked ? a.steel : a.brass), a.ink, 3, 3);
    for (let n = 1; n <= 3; n++) a.L([x - 17, top + n * 8, x + 17, top + n * 8], a.ink, 2);
    if (record) {
      const grade = marks(i, record);
      a.stamp(`${grade.time} ${grade.gems}`, x, y + 38, 17, '#fece59');
    } else if (locked) {
      a.E(x, y + 3, 9, 11, null, a.cream, 3);
      a.B(x - 11, y + 2, 22, 18, a.cream, a.ink, 2);
      a.dot(x, y + 10, 3, a.ink);
    }
    if (!locked) buttons.push({ label: level.name, x, y, w: 102, h: 146, run: () => select(i) });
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
