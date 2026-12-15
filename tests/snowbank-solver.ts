import { DOWN, FIND, LEFT, RIGHT, UP, cell, type State } from '../games/snowbank-scramble/sim/index.ts';
import { cols, plots, rows } from '../games/snowbank-scramble/sim/plots.ts';

const step = [0, -cols, 1, cols, -1];
const bits = [0, UP, RIGHT, DOWN, LEFT];

function blocked(s: State, i: number, seat: number, avoid: boolean) {
  if ('#tcw'.includes(plots[s.level].cells[i]) || s.ground[i] & 1) return true;
  if (s.pests.some(a => cell(a) === i || (avoid && Math.abs(a.x - i % cols) + Math.abs(a.y - Math.floor(i / cols)) < 2))) return true;
  return s.players.some((p, n) => n !== seat && cell(p) === i);
}

export function direction(s: State, seat: number) {
  const first = new Int16Array(cols * rows).fill(-1);
  const queue = [cell(s.players[seat])];
  first[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = i + step[dir];
      if (j < 0 || j >= cols * rows || Math.abs((j % cols) - (i % cols)) > 1) continue;
      if (first[j] !== -1 || blocked(s, j, seat, true)) continue;
      first[j] = head === 0 ? dir : first[i];
      if (s.ground[j] & FIND) return bits[first[j]];
      queue.push(j);
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = i + step[dir];
      if (j < 0 || j >= cols * rows || Math.abs((j % cols) - (i % cols)) > 1) continue;
      if (first[j] !== -1 || blocked(s, j, seat, false)) continue;
      first[j] = head === 0 ? dir : first[i];
      if (s.ground[j] & FIND) return bits[first[j]];
      queue.push(j);
    }
  }
  return 0;
}
