import { DOWN, FIND, LEFT, RIGHT, SNOW, UP, cell, type State } from '../games/snowbank-scramble/sim/index.ts';
import { cols, plots, rows } from '../games/snowbank-scramble/sim/plots.ts';

const step = [0, -cols, 1, cols, -1];
const bits = [0, UP, RIGHT, DOWN, LEFT];
const swing = [0, 0];
const forbidden = new Set<number>();

export function hold(s: State, keep: number) {
  forbidden.clear();
  if (!keep) return;
  const room = [...s.ground].flatMap((v, i) => (v & FIND ? [i] : []));
  const away = (i: number) =>
    Math.min(...s.players.map(p => Math.abs(p.x - i % cols) + Math.abs(p.y - Math.floor(i / cols))));
  for (const i of room.sort((a, b) => away(b) - away(a)).slice(0, keep)) {
    forbidden.add(i);
    for (const near of [i - cols, i + cols, i - 1, i + 1]) {
      if (near < 0 || near >= cols * rows || Math.abs((near % cols) - (i % cols)) > 1) continue;
      if (s.players.some(p => cell(p) === near)) continue;
      forbidden.add(near);
    }
  }
}

export function reset() {
  swing[0] = swing[1] = 0;
}

function blocked(s: State, i: number, seat: number, avoid: number, passSnow: boolean) {
  if ('#tcw'.includes(plots[s.level].cells[i]) || forbidden.has(i)) return true;
  if (!passSnow && s.ground[i] & SNOW) return true;
  const x = i % cols, y = Math.floor(i / cols);
  if (s.pests.some(a => cell(a) === i)) return true;
  if (avoid && s.pests.some(a => (a.kind !== 'digger' || !a.under) && Math.abs(a.x - x) + Math.abs(a.y - y) <= avoid)) return true;
  return s.players.some((p, n) => n !== seat && cell(p) === i);
}

function firstStep(s: State, seat: number, avoid: number) {
  const origin = cell(s.players[seat]);
  const seen = new Int16Array(cols * rows).fill(-1);
  const queue = [origin];
  seen[origin] = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (i !== origin && s.ground[i] & FIND) return seen[i];
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = i + step[dir];
      if (j < 0 || j >= cols * rows || Math.abs((j % cols) - (i % cols)) > 1) continue;
      if (seen[j] !== -1 || blocked(s, j, seat, avoid, false)) continue;
      seen[j] = head === 0 ? dir : seen[i];
      queue.push(j);
    }
  }
  return 0;
}

export function direction(s: State, seat: number) {
  return firstStep(s, seat, 1) || firstStep(s, seat, 0);
}

function component(s: State, seat: number) {
  const start = cell(s.players[seat]);
  const seen = new Set<number>([start]);
  const queue = [start];
  while (queue.length) {
    const i = queue.pop()!;
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = i + step[dir];
      if (j < 0 || j >= cols * rows || Math.abs((j % cols) - (i % cols)) > 1) continue;
      if (seen.has(j) || blocked(s, j, seat, 0, false)) continue;
      seen.add(j);
      queue.push(j);
    }
  }
  return seen;
}

function snowField(s: State) {
  const field = new Int16Array(cols * rows).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < cols * rows; i++) if (s.ground[i] & FIND) { field[i] = 0; queue.push(i); }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = i + step[dir];
      if (j < 0 || j >= cols * rows || Math.abs((j % cols) - (i % cols)) > 1) continue;
      if (field[j] !== -1 || '#tcw'.includes(plots[s.level].cells[j]) || forbidden.has(j)) continue;
      field[j] = field[i] + 1;
      queue.push(j);
    }
  }
  return field;
}

function planDig(s: State, seat: number) {
  const comp = component(s, seat), field = snowField(s);
  let target = -1, best = 1e9, through = 0;
  for (const i of comp) {
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = i + step[dir];
      if (j < 0 || j >= cols * rows || Math.abs((j % cols) - (i % cols)) > 1) continue;
      if (!(s.ground[j] & SNOW) || field[j] < 0) continue;
      if (field[j] < best) { best = field[j]; target = i; through = dir; }
    }
  }
  if (target < 0) return 0;
  const walk = pathTo(s, seat, target);
  if (walk) return walk;
  const swingNow = swing[seat] > 0;
  swing[seat] = 3;
  return bits[through] | (swingNow ? 0 : 8);
}

function pathTo(s: State, seat: number, goal: number) {
  const origin = cell(s.players[seat]);
  if (origin === goal) return 0;
  const seen = new Int16Array(cols * rows).fill(-1);
  const queue = [origin];
  seen[origin] = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (i === goal) return seen[i];
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = i + step[dir];
      if (j < 0 || j >= cols * rows || Math.abs((j % cols) - (i % cols)) > 1) continue;
      if (seen[j] !== -1 || blocked(s, j, seat, 0, false)) continue;
      seen[j] = head === 0 ? dir : seen[i];
      queue.push(j);
    }
  }
  return 0;
}

export function act(s: State, seat: number) {
  let dir = direction(s, seat);
  if (!dir && s.left) return planDig(s, seat);
  if (!dir) {
    const mate = s.players[1 - seat];
    if (!mate) return 0;
    dir = [UP, RIGHT, DOWN, LEFT]
      .filter(d => !blocked(s, cell(s.players[seat]) + step[d], seat, 0, false))
      .sort((a, b) => {
        const away = (d: number) => Math.hypot(
          s.players[seat].x + (d === RIGHT ? 1 : d === LEFT ? -1 : 0) - mate.x,
          s.players[seat].y + (d === DOWN ? 1 : d === UP ? -1 : 0) - mate.y,
        );
        return away(b) - away(a);
      })[0] ?? 0;
    return bits[dir];
  }
  const ahead = cell(s.players[seat]) + step[dir];
  if (s.ground[ahead] & SNOW) {
    const swingNow = swing[seat] > 0;
    swing[seat] = 3;
    if (!swingNow) return bits[dir] | 8;
  }
  if (swing[seat]) swing[seat]--;
  return bits[dir];
}

export function aim(s: State, seat: number, run: (s: State, b0: number, b1: number) => void) {
  const prior = direction(s, seat);
  let best = prior, score = -Infinity;
  for (const dir of [UP, RIGHT, DOWN, LEFT]) {
    const copy = {
      ...s,
      ground: s.ground.slice(),
      players: s.players.map(p => ({ ...p })),
      pests: s.pests.map(p => ({ ...p })),
    };
    run(copy, seat ? 0 : dir, seat ? dir : 0);
    let value = -distance(copy, seat) * 2;
    if (copy.hearts < s.hearts) value -= 500;
    if (copy.left < s.left) value += 40;
    if (cell(copy.players[seat]) === cell(s.players[seat])) value -= 3;
    if (bits[dir] === prior) value += 1;
    if (value > score) { score = value; best = bits[dir]; }
  }
  return best;
}

export function distance(s: State, seat: number) {
  const origin = cell(s.players[seat]);
  const seen = new Int16Array(cols * rows).fill(-1);
  const queue = [origin];
  seen[origin] = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (i !== origin && s.ground[i] & FIND) return seen[i];
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = i + step[dir];
      if (j < 0 || j >= cols * rows || Math.abs((j % cols) - (i % cols)) > 1) continue;
      if (seen[j] !== -1 || blocked(s, j, seat, 0, false)) continue;
      seen[j] = seen[i] + 1;
      queue.push(j);
    }
  }
  return 99;
}
