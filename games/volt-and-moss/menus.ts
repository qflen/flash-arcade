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

function vignette(a: Art, x: number, y: number, title: string, draw: () => void) {
  a.B(x - 88, y - 42, 176, 84, '#101820', a.ink, 2, 4);
  a.B(x - 85, y - 39, 170, 78, a.V(y - 39, 78, ['#22303c', '#0f1820']), null, 0, 3);
  a.at(x - 50, y - 28, 0.55);
  draw();
  a.end();
  a.stamp(title, x, y + 48, 12, '#ffd875', 158);
}

export function tutorial(a: Art) {
  cabinet(a, 'HOW TO PLAY');
  a.type('Volt  W A S D', 372, 150, 18, '#8ff0ff');
  a.type('Moss  ↑ ← ↓ →', 590, 150, 18, '#d5ff7c');
  a.type('Solo: Space swaps heroes  •  online: either set of keys', 480, 176, 15, '#b9c3c9');
  const cells: [string, () => void][] = [
    ['VOLT CROSSES WIRES', () => {
      a.trench(-6, 74, 76, true);
      a.volt(40, 74, 0.3, 0.05);
      a.trench(84, 74, 76, false);
      a.moss(126, 46, 0.3);
    }],
    ['MOSS CROSSES THORNS', () => {
      a.trench(84, 74, 76, false);
      a.moss(126, 74, 0.3);
      a.bridge(-4, 74, 76, 20);
      a.volt(42, 74, 0.3);
    }],
    ['BOTH SINKS IN TAR', () => {
      a.B(20, 66, 130, 18, a.V(66, 18, ['#745775', '#17101f']), a.ink, 2);
      a.stamp('TAR', 85, 78, 11, a.cream, 30, 1);
      a.bridge(-4, 62, 34, 18);
      a.bridge(140, 62, 34, 18);
      a.volt(46, 52, 0.24);
      a.moss(118, 52, 0.24);
    }],
    ['PLATES HOLD A SIGNAL', () => {
      a.bridge(4, 62, 78, 22);
      a.plate(43, 62, true);
      a.moss(18, 62, 0.28);
      a.wire('M78 62H120V24', 4, '#e5931f', '#fff189');
      a.lampEye(120, 22, 1, 0.62);
    }],
    ['SWITCHES LATCH', () => {
      a.bridge(4, 62, 78, 22);
      a.knife(38, 62, true);
      a.lampEye(34, 30, 1, 0.7);
      a.type('S or ↓', 92, 32, 12);
    }],
    ['BUDS LAUNCH HIGH', () => {
      a.bridge(4, 62, 80, 22);
      a.spring(44, 62, true);
      a.at(112, 64, 0.55, -0.7, 0.7);
      a.volt(0, 0, 0.42, 0.05, 'jump');
      a.end();
    }],
    ['LIFTS RIDE THE CHAIN', () => {
      a.lift(58, 58);
      a.volt(47, 34, 0.24);
      a.moss(96, 70, 0.22);
    }],
    ['SWITCHES BRIDGE GAPS', () => {
      a.B(2, 74, 178, 30, a.V(74, 30, ['#241b28', '#0d0b12']));
      a.catwalk(0, 58, 42, true);
      a.catwalk(42, 58, 54, true);
      a.B(92, 53, 14, 26, a.V(53, 26, ['#fffce0', '#ffd267']), a.ink, 2);
      a.catwalk(110, 58, 66, false);
      a.knife(20, 36, true);
      a.lampEye(20, 17, 3, 0.55);
      a.moss(66, 58, 0.26);
    }],
    ['BOTH DOORS TO FINISH', () => {
      a.door(48, 84, true);
      a.door(124, 84, false);
      a.lampEye(48, 30, 1, 0.6);
      a.lampEye(124, 30, 1, 0.6);
    }],
  ];
  cells.forEach(([title, draw], i) => {
    vignette(a, 258 + (i % 3) * 222, 234 + Math.floor(i / 3) * 100, title, draw);
  });
}

export function attract(a: Art, now: number) {
  const t = now / 1000;
  const flicker = Math.sin(t * 17) > 0.55 || Math.sin(t * 3.1) > 0.9;
  if (flicker) a.flash('M286 210L262 219L276 199L250 206');
  for (let i = 0; i < 9; i++) {
    const x = 120 + ((i * 97 + t * (7 + i)) % 720);
    const y = 420 - ((t * (11 + i * 2) + i * 63) % 260);
    a.wash(0.22 + 0.14 * Math.sin(t * 2 + i));
    a.dot(x, y, 1.6 + (i % 3) * 0.4, i % 3 ? '#fff6a9' : '#d9ff7a');
    a.end();
  }
  const hum = 0.5 + 0.5 * Math.sin(t * 2.4);
  a.wash(0.13 + hum * 0.1);
  a.dot(293, 204, 18, '#7cf6ff');
  a.end();
}

export function code(a: Art, room: string, x: number, y: number) {
  a.B(x - 92, y - 24, 184, 48, '#0b1117', a.ink, 3, 4);
  a.B(x - 86, y - 18, 172, 36, '#101820', '#4d5a4e', 1.5, 3);
  a.segment(room, x, y + 1, 26, '#ffc352');
  for (const u of [-92, 92]) a.screw(x + u + (u < 0 ? 4 : -4), y, 0.7);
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
  a.type(copied ? 'Link copied!' : 'Waiting for a friend…', 480, 366, 26);
  a.B(156, 411, 481, 60, '#13191d', a.ink, 4, 4);
  a.L([159, 472, 634, 472], '#8c8e7f', 1.4);
  const split = link.lastIndexOf('games/');
  for (const [j, line] of [link.slice(0, split), link.slice(split)].entries()) {
    a.type(line, 396, 429 + j * 24, 18, '#ffdc82', 700, 'Courier New, monospace', 461);
  }
}

export function ranks(a: Art, state: State, y: number, age = 900) {
  const value = score(state);
  const grade = marks(state.level, value);
  a.B(334, y - 21, 292, 42, '#17171c', a.ink, 2, 4);
  a.segment(clock(value.time), 390, y, 20);
  a.gem(489, y, true, 0.67, false);
  a.gem(505, y, false, 0.67, false);
  a.type(`${value.gems} / ${grade.total}`, 549, y, 18);
  rivet(a, 452, y, grade.time, (age - 260) / 220);
  rivet(a, 601, y, grade.gems, (age - 520) / 220);
}

function rivet(a: Art, x: number, y: number, letter: string, progress: number) {
  if (progress <= 0) return;
  const t = Math.min(1, progress);
  const pop = 1 + 0.45 * Math.sin(Math.PI * t) * (1 - t) * 3.2;
  const r = 13 * (0.35 + 0.65 * t) * pop;
  a.dot(x + 1.5, y + 2, r, '#0d0a07aa');
  a.dot(x, y, r, '#8a5f22');
  a.dot(x, y, r * 0.8, '#d8a544');
  a.dot(x - r * 0.28, y - r * 0.3, r * 0.3, '#ffe1a0');
  if (t > 0.55) a.stamp(letter, x, y, 16 * (0.6 + 0.4 * t), '#3b2408', 0, 0.5);
}
