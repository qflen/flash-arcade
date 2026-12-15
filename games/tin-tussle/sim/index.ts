import type { Seat, Sim } from '../../../net/protocol/game.ts';
import { other, seats, type Pair } from '../../../net/protocol/simulation.ts';
import { Reader, Writer } from '../../../net/protocol/wire.ts';
import { center, cols, maze, move, rows, type Maze, type Point } from './maze.ts';

export const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
/** One turn step is 3°, so a full circle is 120 steps and speed tables stay exact. */
export const turn = 120, angle = (2 * Math.PI) / turn;
export const ready = 42, goal = 3, delay = 72, life = 240;
const radius = 20, rewind = 6, shells = 5, cooldown = 16, rapidCool = 6, giftLife = 240, muzzle = 8;

export interface Tank extends Point {
  dir: number;
  input: number;
  score: number;
  cool: number;
  boost: number;
  rapid: number;
  trail: Point[];
}
export type Gift = 'spring' | 'oil';
export interface Pickup extends Point {
  gift: Gift;
}
export interface Ball extends Point {
  id: number;
  vx: number;
  vy: number;
  bounce: number;
}
export interface State {
  tick: number;
  seed: number;
  round: number;
  age: number;
  out: number;
  wait: number;
  online: boolean;
  board: Maze;
  tanks: Pair<Tank>;
  balls: Ball[];
  pickup: Pickup | null;
  pickupAt: number;
  gifts: number;
}

function tank(seat: Seat, score = 0): Tank {
  return { ...center(seat ? 46 : 37), dir: seat ? 60 : 0, input: 0, score, cool: 0, boost: 0, rapid: 0, trail: [] };
}

/** A pickup lands on a free cell away from both toys, chosen from the round's seed. */
function lay(s: State): Pickup {
  const order = Array.from({ length: cols * rows }, (_, i) => i);
  let seed = (s.seed ^ Math.imul(s.round, 0x9e3779b9) ^ Math.imul(s.gifts + 1, 0x85ebca6b)) >>> 0;
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const n of order) {
    const p = center(n);
    if (s.tanks.some((t) => distance(t, p) < 160 * 160)) continue;
    if (move(s.board, { ...p }, 0, 0, radius + 8)) continue;
    if (s.balls.some((b) => distance(b, p) < 60 * 60)) continue;
    return { ...p, gift: next() < 0.5 ? 'spring' : 'oil' };
  }
  return { ...center(0), gift: 'spring' };
}

function start(seed: number, online: boolean): State {
  const state: State = {
    tick: 0, seed, round: 1, age: 0, out: 0, wait: 0, online,
    board: maze(seed), tanks: [tank(0), tank(1)], balls: [], pickup: null, pickupAt: 150, gifts: 0,
  };
  return state;
}

const cosine = Array.from({ length: turn }, (_, i) => Math.cos(i * angle));
const sine = Array.from({ length: turn }, (_, i) => Math.sin(i * angle));
const along = (dir: number, s: number) => Math.round(cosine[dir] * s * 64) / 64;
const across = (dir: number, s: number) => Math.round(sine[dir] * s * 64) / 64;

export function roll(board: Maze, b: Ball, tick: number) {
  const hit = move(board, b, b.vx, b.vy, 5, true);
  if (hit & 1) b.vx = -b.vx;
  if (hit & 2) b.vy = -b.vy;
  if (hit) b.bounce = tick;
}

/** Replays the same rolls step() runs between two ticks, so a delta can reuse a shell. */
function replay(base: State, b: Ball, tick: number): Ball {
  const ball = { ...b };
  if (base.wait) return ball;
  const born = ball.id >>> 1;
  for (let t = base.tick + 1; t <= tick; t++) {
    if (t !== born) roll(base.board, ball, t);
  }
  return ball;
}

/** The shell as it leaves the muzzle, already clear of its own hull. */
export function bearing(s: State, seat: Seat): Ball {
  const { x, y, dir } = s.tanks[seat];
  const b = { x, y, vx: across(dir, 4.5), vy: -along(dir, 4.5), id: s.tick * 2 + seat, bounce: 0 };
  for (let i = 0; i < 6; i++) roll(s.board, b, s.tick);
  return b;
}

export const distance = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function drive(s: State, i: Seat, fire: boolean) {
  const t = s.tanks[i];
  const m = t.input;
  t.dir = (t.dir + turn + Number(!!(m & RIGHT)) - Number(!!(m & LEFT))) % turn;
  const stride = t.boost ? 1.55 : 1;
  const velocity = (m & UP ? 2.5 : m & DOWN ? -1.85 : 0) * stride;
  if (velocity) {
    const { x, y } = t;
    move(s.board, t, across(t.dir, velocity), -along(t.dir, velocity), radius);
    if (distance(t, s.tanks[other(i)]) < (radius * 2) ** 2) {
      t.x = x;
      t.y = y;
    }
  }
  if (t.cool) t.cool--;
  if (fire && m & FIRE && !t.cool && s.balls.filter((b) => b.id % 2 === i).length < shells) {
    s.balls.push(bearing(s, i));
    t.cool = t.rapid ? rapidCool : cooldown;
  }
}

/** `predict` runs one seat locally: it moves and fires, but the server still owns every hit. */
function step(s: State, predict?: Seat) {
  s.tick++;
  const decided = s.tanks.some((t) => t.score === goal);
  if (s.wait) {
    s.wait--;
    if (s.wait || decided) return;
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    s.round++;
    s.age = 0;
    s.out = 0;
    s.board = maze(s.seed);
    s.balls = [];
    s.pickup = null;
    s.pickupAt = s.tick + 120;
    for (const i of seats) s.tanks[i] = tank(i, s.tanks[i].score);
    return;
  }
  if (decided) return;
  if (++s.age <= ready) return;
  for (const i of seats) {
    const t = s.tanks[i];
    if (t.boost) t.boost--;
    if (t.rapid) t.rapid--;
    if (s.online) {
      t.trail.push({ x: t.x, y: t.y });
      if (t.trail.length > rewind) t.trail.shift();
    }
    drive(s, i, predict === undefined || predict === i);
  }
  if (!s.pickup && s.tick >= s.pickupAt) s.pickup = lay(s);
  const gift = s.pickup;
  if (gift && predict === undefined) {
    const reach = (radius + 11) ** 2;
    const near = seats.filter((i) => distance(s.tanks[i], gift) <= reach);
    if (near.length) {
      const winner = near.length > 1 && distance(s.tanks[1], gift) < distance(s.tanks[0], gift) ? 1 : near[0];
      const t = s.tanks[winner];
      if (gift.gift === 'spring') t.boost = giftLife;
      else t.rapid = giftLife;
      s.pickup = null;
      s.pickupAt = s.tick + 180;
      s.gifts++;
    }
  }
  for (let j = s.balls.length - 1; j >= 0; j--) {
    const b = s.balls[j];
    const age = s.tick - (b.id >>> 1);
    if (age >= life) {
      s.balls.splice(j, 1);
      continue;
    }
    if (age) roll(s.board, b, s.tick);
    if (predict !== undefined) continue;
    for (const i of seats) {
      if (b.id % 2 === i && age < muzzle) continue;
      const t = s.tanks[i];
      const victim = b.id % 2 === i ? t : (t.trail[0] ?? t);
      if (distance(victim, b) < (radius + 5) ** 2) s.out |= 1 << i;
    }
  }
  if (s.out) {
    if (s.out !== 3) s.tanks[s.out === 1 ? 1 : 0].score++;
    s.wait = delay;
  }
}

function encode(s: State, base?: State) {
  const delta = base?.round === s.round && base.seed === s.seed;
  const w = new Writer(delta ? 1 : 0).uint(s.tick);
  if (!delta) w.uint(s.seed).uint(s.round).uint(+s.online);
  w.uint(s.age).uint(s.out).uint(s.wait);
  const point = (p: Point) => w.u16(p.x * 64).u16(p.y * 64);
  for (const t of s.tanks) {
    point(t);
    w.uint(t.dir).uint(t.input).uint(t.score).uint(t.cool).uint(t.boost).uint(t.rapid).uint(t.trail.length);
    for (const p of t.trail) point(p);
  }
  w.uint(s.balls.length);
  for (const b of s.balls) {
    const slot = delta && base ? base.balls.findIndex((old) => old.id === b.id) : -1;
    const kept = slot >= 0 && base ? replay(base, base.balls[slot], s.tick) : null;
    const same = !!kept && kept.x === b.x && kept.y === b.y && kept.vx === b.vx && kept.vy === b.vy && kept.bounce === b.bounce;
    w.uint(same ? slot + 1 : 0);
    if (same) continue;
    point(b);
    w.uint(b.id).u16(512 + b.vx * 64).u16(512 + b.vy * 64).uint(b.bounce);
  }
  w.uint(s.pickup ? 1 + (s.pickup.gift === 'oil' ? 1 : 0) : 0).uint(s.pickupAt).uint(s.gifts);
  if (s.pickup) point(s.pickup);
  return w.finish();
}

function decode(bytes: Uint8Array, base?: State): State {
  const r = new Reader(bytes);
  if (r.op && !base) throw new Error('Missing maze snapshot');
  const tick = r.uint();
  const seed = r.op ? base!.seed : r.uint();
  const round = r.op ? base!.round : r.uint();
  const online = r.op ? base!.online : !!r.uint();
  const board = r.op ? base!.board : maze(seed);
  const age = r.uint(), out = r.uint(), wait = r.uint();
  const point = () => ({ x: r.u16() / 64, y: r.u16() / 64 });
  const player = (): Tank => ({
    ...point(),
    dir: r.uint(),
    input: r.uint(),
    score: r.uint(),
    cool: r.uint(),
    boost: r.uint(),
    rapid: r.uint(),
    trail: Array.from({ length: r.uint() }, point),
  });
  const tanks: Pair<Tank> = [player(), player()];
  const balls: Ball[] = [];
  for (let n = r.uint(); n > 0; n--) {
    const slot = r.uint();
    if (slot) balls.push(replay(base!, base!.balls[slot - 1], tick));
    else balls.push({ ...point(), id: r.uint(), vx: (r.u16() - 512) / 64, vy: (r.u16() - 512) / 64, bounce: r.uint() });
  }
  const gift = r.uint();
  const pickupAt = r.uint();
  const gifts = r.uint();
  const pickup: Pickup | null = gift ? { ...point(), gift: gift === 2 ? 'oil' : 'spring' } : null;
  r.end();
  return { tick, seed, round, online, board, age, out, wait, tanks, balls, pickup, pickupAt, gifts };
}

function clone(s: State): State {
  const copy = (t: Tank) => ({ ...t, trail: t.trail.slice() });
  return { ...s, tanks: [copy(s.tanks[0]), copy(s.tanks[1])], balls: s.balls.map((b) => ({ ...b })) };
}

const sim: Sim<State> = {
  mode: 'authoritative',
  simHz: 60,
  netHz: 20,
  init(seed, context) {
    return start(seed, !!context);
  },
  validInput(m) {
    return (m & 31) === m && (m & 3) !== 3 && (m & 12) !== 12;
  },
  applyInput(s, i, m) {
    s.tanks[i].input = m;
  },
  step,
  clone,
  encodeSnapshot: encode,
  decodeSnapshot: decode,
  result(s) {
    if (s.wait) return null;
    return s.tanks[0].score === goal ? 'p1' : s.tanks[1].score === goal ? 'p2' : null;
  },
  interpolate(predicted, from, to, alpha, local) {
    if (from.round !== to.round || to.out || to.round !== predicted.round) return to;
    const remote = other(local);
    const a = from.tanks[remote], b = to.tanks[remote];
    const tanks: Pair<Tank> = [...to.tanks];
    tanks[remote] = {
      ...b,
      x: a.x + (b.x - a.x) * alpha,
      y: a.y + (b.y - a.y) * alpha,
      dir: (a.dir + (((b.dir - a.dir + 180) % 120) - 60) * alpha + 120) % 120,
    };
    tanks[local] = { ...predicted.tanks[local], score: to.tanks[local].score };
    return { ...to, tanks, tick: predicted.tick, balls: predicted.balls };
  },
};

export default sim;
