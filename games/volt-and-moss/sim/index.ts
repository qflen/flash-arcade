import type { Sim, Seat, StartContext } from '../../../net/protocol/game.ts';
import { Reader, Writer } from '../../../net/protocol/wire.ts';
import { levels, type Pair, type Point, type Level } from './levels.ts';

export const left = 1, right = 2, jump = 4, use = 8;
export const ready = 32, select = 64, next = 128, retry = 256, cancel = 512, finish = 1024;
export const seats = [0, 1] as const;
const phases = ['sync', 'choose', 'play', 'dead', 'clear'] as const;

function hero([x, y]: Point) {
  return { x, y, vx: 0, vy: 0, face: x < 480 ? 1 : -1, grounded: 1, grace: 6, buffer: 0, gems: 0 };
}

export type Hero = ReturnType<typeof hero>;
export interface State {
  phase: typeof phases[number];
  host: number;
  reached: Pair<number>;
  inputs: Pair<number>;
  prev: Pair<number>;
  votes: Pair<number>;
  level: number;
  round: number;
  ticks: number;
  heroes: Pair<Hero>;
  latch: number;
  power: number;
  lift: number;
  returning: number;
  dwell: number;
  box: number;
  death: number;
  hold: number;
}

export function start(level = 0): State {
  const def = levels[level];
  return {
    phase: 'play', level, host: -1, reached: [-1, -1], inputs: [0, 0], prev: [0, 0], votes: [0, 0],
    round: 0, ticks: 0, heroes: [hero(def.spawn[0]), hero(def.spawn[1])],
    latch: 0, power: 0, lift: def.lift?.[1] ?? 0, returning: 0, dwell: 0, box: def.crate?.[0] ?? 0,
    death: 0, hold: 0,
  };
}

function reset(s: State, level: number) {
  Object.assign(s, start(level), { host: s.host, reached: s.reached, prev: [...s.inputs], round: (s.round + 1) & 0xffff });
}

function validInput(bits: number) {
  if (!Number.isInteger(bits) || bits < 0) return false;
  if (bits < 16) return (bits & 3) !== 3;
  return (bits >= ready && bits < ready + levels.length) ||
    (bits >= select && bits < select + levels.length) || bits === next || bits === retry || bits === cancel || bits === finish;
}

function setup(s: State) {
  if (s.phase === 'sync') {
    for (const seat of seats) {
      const id = s.inputs[seat] - ready;
      if (s.reached[seat] < 0 && id >= 0 && id < levels.length) s.reached[seat] = id;
    }
    const common = Math.min(...s.reached);
    if (common < 0) return;
    if (s.host === -1) reset(s, common);
    else s.phase = 'choose';
  } else {
    const id = s.inputs[s.host] - select;
    if (id >= 0 && id <= Math.max(...s.reached)) reset(s, id);
  }
}

function riding(h: Hero, s: State) {
  const lift = levels[s.level].lift;
  return lift && h.grounded && h.y === s.lift && Math.abs(h.x - lift[0]) < 68;
}

function hoist(s: State, def: Level) {
  if (!def.lift) return;
  const [, base, top, bit] = def.lift;
  const active = (s.power & bit) === bit;
  if (!active) {
    s.returning = 0;
    s.dwell = 0;
  }
  if (def.shuttle && active && s.dwell) {
    s.dwell--;
    return;
  }
  const target = active && !s.returning ? top : base;
  const dy = Math.max(-2.5, Math.min(2.5, target - s.lift));
  for (const h of s.heroes) {
    if (riding(h, s)) h.y += dy;
  }
  s.lift += dy;
  if (def.shuttle && active && dy && s.lift === target) {
    s.returning ^= 1;
    s.dwell = 65;
  }
}

function move(s: State, def: Level, seat: Seat) {
  const h = s.heroes[seat];
  const bits = s.inputs[seat] < 16 ? s.inputs[seat] : 0;
  const pressed = bits & ~s.prev[seat];
  const dir = (bits & right) ? 1 : (bits & left) ? -1 : 0;
  if (dir) h.face = dir;
  const accel = h.grounded ? 1 : 0.5;
  h.vx += Math.max(-accel, Math.min(accel, dir * 4.5 - h.vx));
  if (pressed & jump) h.buffer = 8;
  if (h.grounded) h.grace = 6;
  if (h.buffer && h.grace) {
    const launch = h.grounded && def.springs?.some(([x, y, feed]) =>
      y === h.y && Math.abs(x - h.x) <= 36 && (s.power & feed) === feed);
    h.vy = launch ? -15.5 : -11;
    h.grace = h.buffer = 0;
  }
  if (h.buffer) h.buffer--;
  if (h.grace) h.grace--;
  if (h.vy < -4 && !(bits & jump)) h.vy = -4;
  let x = Math.max(16, Math.min(944, h.x + h.vx));
  if (def.crate) {
    const floor = def.crate[1];
    const side = Math.sign(s.box - h.x);
    if (h.y > floor - 44 && h.y < floor + 36 && Math.abs(x - s.box) < 35 && side * h.vx > 0) {
      if (h.grounded && h.y === floor) {
        const [a, , w] = def.decks.find(([a, b, w]) => b === floor && def.crate![0] >= a && def.crate![0] <= a + w)!;
        s.box = Math.min(a + w - 22, Math.max(a + 22, s.box + side * Math.min(2, 35 - Math.abs(x - s.box))));
      }
      x = s.box - side * 35;
      h.vx = x - h.x;
    }
  }
  h.x = x;
  h.vy = Math.min(14, h.vy + (Math.abs(h.vy) < 1.5 ? 0.25 : 0.5));
  let y = h.y + h.vy;
  h.grounded = 0;
  if (y < 102) {
    y = 102;
    h.vy = 0;
  }
  if (h.vy > 0) {
    let floor = Infinity;
    for (const [a, b, w] of def.decks) {
      if (h.y <= b && x > a - 9 && x < a + w + 9) floor = Math.min(floor, b);
    }
    if (def.bridges) for (const [a, b, w, feed] of def.bridges) {
      if ((s.power & feed) === feed && h.y <= b && x > a - 9 && x < a + w + 9) floor = Math.min(floor, b);
    }
    if (def.lift && Math.abs(x - def.lift[0]) < 68 && h.y <= s.lift) floor = Math.min(floor, s.lift);
    if (def.crate && Math.abs(x - s.box) < 31 && h.y <= def.crate[1] - 44) floor = Math.min(floor, def.crate[1] - 44);
    if (y >= floor) {
      y = floor;
      h.grounded = 1;
      h.vy = 0;
    }
  }
  h.y = y;
  for (const [a, b, w, safe] of def.hazards) {
    if (safe !== seat && h.grounded && y === b && x > a - 5 && x < a + w + 5) {
      s.phase = 'dead';
      s.death = seat + 1;
      s.hold = 45;
      return;
    }
  }
  if (pressed & use) {
    for (const [a, b, bit, owner, feed = 0] of def.switches) {
      if (seat === owner && (s.power & feed) === feed && h.grounded && y === b && Math.abs(x - a) <= 38) s.latch |= bit;
    }
  }
  def.gems[seat].forEach(([a, b], i) => {
    if (Math.abs(a - x) < 26 && Math.abs(b - y + 22) < 32) h.gems |= 1 << i;
  });
}

export function onPlate(s: State, x: number, y: number) {
  return (levels[s.level].crate?.[1] === y && Math.abs(s.box - x) <= 38) ||
    s.heroes.some(h => h.y === y && h.grounded && Math.abs(h.x - x) <= 33);
}

export function inDoor(s: State, seat: Seat) {
  const [x, y, mask] = levels[s.level].exits[seat];
  const h = s.heroes[seat];
  return (s.power & mask) === mask && h.grounded && h.y === y && Math.abs(h.x - x) <= 33;
}

function step(s: State) {
  if (s.phase === 'sync' || s.phase === 'choose') return setup(s);
  if (s.phase === 'dead') {
    if (--s.hold === 0) reset(s, s.level);
    return;
  }
  for (const i of seats) {
    const vote = s.inputs[i];
    if (vote === s.prev[i]) continue;
    if (vote === cancel) s.votes[i] = 0;
    if (vote === retry || (s.phase === 'clear' && (vote === next || vote === finish))) s.votes[i] = vote;
    if (s.phase === 'clear') s.prev[i] = vote;
  }
  if (s.votes[0] && s.votes[0] === s.votes[1]) {
    if (s.votes[0] === retry) return reset(s, s.level);
    if (s.votes[0] === next && s.level + 1 < levels.length) return reset(s, s.level + 1);
  }
  if (s.phase === 'clear') return;
  const def = levels[s.level];
  s.ticks++;
  hoist(s, def);
  for (const i of seats) {
    move(s, def, i);
    s.prev[i] = s.inputs[i];
    if (s.death) return;
  }
  s.power = s.latch;
  for (const [x, y, channel] of def.plates) if (onPlate(s, x, y)) s.power |= channel;
  s.hold = inDoor(s, 0) && inDoor(s, 1) ? s.hold + 1 : 0;
  if (s.hold === 18) {
    s.phase = 'clear';
    s.votes = [0, 0];
    s.prev = [0, 0];
  }
}

const header = ['round', 'latch', 'power', 'returning', 'dwell', 'death', 'hold'] as const;
const pairs = ['reached', 'inputs', 'prev', 'votes'] as const;
const motion = ['x', 'y', 'vx', 'vy'] as const;
const fields = ['grounded', 'face', 'grace', 'buffer', 'gems'] as const;

function encodeSnapshot(s: State) {
  const w = new Writer(phases.indexOf(s.phase)).uint(s.level).uint(s.ticks).uint(s.host + 1)
    .u16(s.lift * 4).u16(s.box * 4);
  for (const key of header) w.uint(s[key]);
  for (const i of seats) {
    for (const key of pairs) w.uint(s[key][i] + 1);
    for (const key of motion) w.u16((s.heroes[i][key] * 4) & 0xffff);
    for (const key of fields) w.uint(s.heroes[i][key] + 1);
  }
  return w.finish();
}

function decodeSnapshot(bytes: Uint8Array) {
  const r = new Reader(bytes);
  const level = r.uint();
  if (!phases[r.op] || !levels[level]) throw new Error('Invalid relay snapshot');
  const s = start(level);
  s.phase = phases[r.op];
  s.ticks = r.uint();
  s.host = r.uint() - 1;
  s.lift = r.u16() / 4;
  s.box = r.u16() / 4;
  for (const key of header) s[key] = r.uint();
  for (const i of seats) {
    for (const key of pairs) s[key][i] = r.uint() - 1;
    for (const key of motion) s.heroes[i][key] = ((r.u16() << 16) >> 16) / 4;
    for (const key of fields) s.heroes[i][key] = r.uint() - 1;
  }
  r.end();
  return s;
}

const sim: Sim<State> = {
  mode: 'authoritative', simHz: 60, netHz: 20,
  init(_seed: number, context?: StartContext) {
    const s = start();
    s.host = context?.mode === 'party' ? context.host : -1;
    s.phase = 'sync';
    return s;
  },
  validInput, applyInput(s, seat, bits) {
    s.inputs[seat] = validInput(bits) ? bits : 0;
  },
  step,
  result: s => s.phase === 'clear' && (s.level === levels.length - 1 || s.votes.every(v => v === finish)) ? 'won' : null,
  encodeSnapshot, decodeSnapshot,
  interpolate(predicted, from, to, alpha, local) {
    if (from.phase !== 'play' || to.phase !== 'play' || from.round !== to.round) return to;
    const remote = local === 0 ? 1 : 0;
    const a = from.heroes[remote], b = to.heroes[remote];
    const lift = from.lift + (to.lift - from.lift) * alpha;
    const heroes: Pair<Hero> = [...to.heroes];
    heroes[remote] = { ...b, x: a.x + (b.x - a.x) * alpha, y: a.y + (b.y - a.y) * alpha };
    if (predicted.phase === 'play' && predicted.round === to.round) {
      const h = predicted.heroes[local];
      heroes[local] = riding(h, predicted) ? { ...h, y: lift } : h;
    }
    return { ...to, heroes, lift };
  },
};

export default sim;
