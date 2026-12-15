import type { Seat, Sim } from '../../../net/protocol/game.ts';

export const UNIT = 64;
export const LEFT = 1;
export const RIGHT = 2;
export const JUMP = 4;
export const KICK = 8;

const WIDTH = 960 * UNIT;
const MID = 480 * UNIT;
const POST = 95 * UNIT;
const BAR = 300 * UNIT;
const FLOOR = 442 * UNIT;
const STAND = 394 * UNIT;
const EXTRA_TIME = 20 * 60;

interface Motion {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Player extends Motion {
  score: number;
  input: number;
  previous: number;
  kick: number;
  cooldown: number;
  struck: number;
}

export interface State {
  players: [Player, Player];
  ball: Motion;
  seed: number;
  tick: number;
  time: number;
  overtime: number;
  freeze: number;
  scorer: -1 | Seat;
  hit: number;
  anchor: number;
  idle: number;
}

function div(n: number, d: number) {
  return Math.trunc(n / d) | 0;
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(n, hi));
}

function player(x: number, score = 0): Player {
  return {
    x: x * UNIT, y: STAND, vx: 0, vy: 0, score,
    input: 0, previous: 0, kick: 0, cooldown: 0, struck: 0,
  };
}

function launch(s: State, serve: boolean) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  if (serve) {
    s.ball.x = MID;
    s.ball.y = 162 * UNIT;
  }
  const right = s.ball.x === MID ? s.seed & 1 : s.ball.x < MID;
  s.ball.vx = (right ? 1 : -1) * (UNIT + (s.seed >>> 24) % 160);
  s.ball.vy = serve ? -2 * UNIT - ((s.seed >>> 16) & 127) : -11 * UNIT;
  s.idle = 0;
  s.anchor = s.ball.x;
}

function init(seed: number): State {
  const state: State = {
    players: [player(245), player(715)],
    ball: { x: 0, y: 0, vx: 0, vy: 0 },
    seed, tick: 0, time: 60 * 60, overtime: 0,
    freeze: 0, scorer: -1, hit: -1, anchor: MID, idle: 0,
  };
  launch(state, true);
  return state;
}

function direction(p: Player) {
  return p.input & LEFT ? -1 : p.input & RIGHT ? 1 : 0;
}

function move(p: Player, side: number) {
  const dx = direction(p);
  p.vx = dx ? clamp(p.vx + dx * 100, -7 * UNIT, 7 * UNIT) : div(p.vx * 2, 3);
  const x = p.x + p.vx;
  p.x = side === 1 ? clamp(x, 175 * UNIT, MID - 65 * UNIT)
    : clamp(x, MID + 65 * UNIT, WIDTH - 175 * UNIT);
  if (p.x !== x) p.vx = 0;

  if (p.y === STAND && (p.input & ~p.previous & JUMP)) p.vy = -15 * UNIT;
  p.vy += 39;
  p.y += p.vy;
  if (p.y >= STAND) {
    p.y = STAND;
    p.vy = 0;
  }

  if (p.kick > 0) p.kick--;
  if (p.cooldown > 0) p.cooldown--;
  if (!p.cooldown && (p.input & KICK)) {
    p.kick = 10;
    p.cooldown = 22;
    p.struck = 0;
  }
  p.previous = p.input;
}

function kick(s: State, p: Player, side: number) {
  if (!p.kick || p.struck) return false;
  const b = s.ball;
  const x = side * (b.x - p.x);
  const y = b.y - p.y;
  if (x < 12 * UNIT || x > 100 * UNIT || y < -26 * UNIT || y > 77 * UNIT) return false;
  const aim = direction(p) * side;
  b.vx = side * UNIT * (aim > 0 ? 15 : aim < 0 ? 9 : 12);
  b.vy = -UNIT * (aim > 0 ? 6 : aim < 0 ? 11 : 9);
  if (p.y < STAND) b.vy += div(STAND - p.y, 20);
  s.hit = s.tick;
  p.struck = 1;
  return true;
}

function integerSqrt(squared: number) {
  let d = 128 * UNIT;
  for (;;) {
    const next = div(d + div(squared, d), 2);
    if (next >= d) return d;
    d = next;
  }
}

function collide(b: Motion, x: number, y: number, radius: number, p?: Player) {
  const dx = b.x - x;
  const dy = b.y - y;
  const squared = dx * dx + dy * dy;
  if (squared >= radius * radius) return false;
  if (!squared) {
    b.y = y - radius;
    b.vy = -7 * UNIT;
    return true;
  }
  const d = integerSqrt(squared);
  b.x = x + div(dx * radius, d);
  b.y = y + div(dy * radius, d);
  const closing = (b.vx - (p?.vx ?? 0)) * dx + (b.vy - (p?.vy ?? 0)) * dy;
  if (closing >= 0) return false;
  b.vx -= div(7 * closing * dx, 4 * squared);
  b.vy -= div(7 * closing * dy, 4 * squared);
  return true;
}

function deflect(s: State, p: Player, side: number, kicked: boolean) {
  const b = s.ball;
  if (kicked) {
    if (side * (b.x - p.x) < 70 * UNIT) b.x = p.x + side * 70 * UNIT;
    return;
  }
  if (collide(b, p.x, p.y, 70 * UNIT, p) && b.y < p.y - 24 * UNIT) {
    const front = side * (b.x - p.x) > -22 * UNIT;
    if (front) {
      b.vx = side * (8 * UNIT + side * direction(p) * 2 * UNIT);
      b.vy = p.vy < 0 ? -11 * UNIT : -7 * UNIT;
    }
    s.hit = s.tick;
  }
  collide(b, p.x, p.y + 43 * UNIT, 53 * UNIT, p);
  if (b.y > FLOOR) {
    const out = b.x === p.x ? side : Math.sign(b.x - p.x);
    b.x = p.x + out * 54 * UNIT;
    b.vx = out * 7 * UNIT;
    b.vy = -3 * UNIT;
    b.y = FLOOR;
  }
}

function bounds(b: Motion) {
  const wall = 24 * UNIT;
  const top = 104 * UNIT;
  if (b.x < wall || b.x > WIDTH - wall) {
    b.x = clamp(b.x, wall, WIDTH - wall);
    b.vx = div(-b.vx * 4, 5);
  }
  if (b.y < top) {
    b.y = top;
    b.vy = div(Math.abs(b.vy) * 4, 5);
  }
  if (b.y >= FLOOR) {
    b.y = FLOOR;
    b.vy = b.vy > UNIT ? -div(b.vy * 3, 4) : 0;
    b.vx = div(b.vx * 31, 32);
  }
}

function play(s: State) {
  const [left, right] = s.players;
  move(left, 1);
  move(right, -1);
  const b = s.ball;
  b.vy += 23;
  b.x += b.vx;
  b.y += b.vy;
  bounds(b);
  const leftKick = kick(s, left, 1);
  const rightKick = kick(s, right, -1);
  if (leftKick && rightKick) {
    b.vx = 0;
    b.vy = -14 * UNIT;
  }
  if (b.x > left.x + 35 * UNIT && b.x < right.x - 35 * UNIT && right.x - left.x < 140 * UNIT &&
      Math.abs(b.y - left.y) < 60 * UNIT && Math.abs(b.y - right.y) < 60 * UNIT) {
    b.x = div(left.x + right.x, 2);
    b.vy = -13 * UNIT;
  } else {
    deflect(s, left, 1, leftKick);
    deflect(s, right, -1, rightKick);
  }
  const rail = b.x < MID ? Math.min(b.x, POST) : Math.max(b.x, WIDTH - POST);
  if (collide(b, rail, BAR, 30 * UNIT) && b.y < BAR) {
    b.vx = b.x < MID ? Math.max(b.vx, 4 * UNIT) : Math.min(b.vx, -4 * UNIT);
    b.vy = Math.min(b.vy, -4 * UNIT);
  }
  b.vx = clamp(b.vx, -18 * UNIT, 18 * UNIT);
  b.vy = clamp(b.vy, -18 * UNIT, 18 * UNIT);
  if (b.y > BAR && (b.x < POST || b.x > WIDTH - POST)) {
    s.scorer = b.x < POST ? 1 : 0;
    s.players[s.scorer].score++;
    s.freeze = 60;
  } else if (Math.abs(b.x - s.anchor) >= 32 * UNIT) {
    s.anchor = b.x;
    s.idle = 0;
  } else if (++s.idle >= 120) {
    launch(s, false);
  }
}

function result(s: State) {
  const [left, right] = s.players;
  if (left.score === 3 || right.score === 3 || (!s.time && left.score !== right.score)) {
    return left.score > right.score ? 'p1' : 'p2';
  }
  return s.overtime >= EXTRA_TIME ? 'draw' : null;
}

function step(s: State) {
  if (result(s)) return;
  s.tick++;
  if (s.freeze) {
    if (--s.freeze === 0) {
      s.players = [player(245, s.players[0].score), player(715, s.players[1].score)];
      s.scorer = -1;
      launch(s, true);
    }
    return;
  }
  if (s.time) s.time--;
  else s.overtime++;
  play(s);
}

function words(s: State) {
  function controls(p: Player) {
    return [p.x, p.y, p.vx, p.vy, p.score, p.input, p.previous, p.kick, p.cooldown, p.struck];
  }
  return [
    s.seed, s.tick, s.time, s.overtime, s.freeze, s.scorer, s.hit, s.anchor, s.idle,
    s.ball.x, s.ball.y, s.ball.vx, s.ball.vy, ...controls(s.players[0]), ...controls(s.players[1]),
  ];
}

const sim = {
  mode: 'rollback',
  init,
  step,
  result,
  validInput(bits) {
    return Number.isInteger(bits) && bits >= 0 && bits <= 15 && (bits & (LEFT | RIGHT)) !== (LEFT | RIGHT);
  },
  applyInput(s, seat, bits) {
    s.players[seat].input = bits;
  },
  clone(s) {
    return { ...s, ball: { ...s.ball }, players: [{ ...s.players[0] }, { ...s.players[1] }] };
  },
  hash(s) {
    let h = 2166136261;
    for (const value of words(s)) h = Math.imul(h ^ value, 16777619);
    return h >>> 0;
  },
  encodeSnapshot(s, _base?: State) {
    const data = words(s);
    const bytes = new Uint8Array(data.length * 4);
    const view = new DataView(bytes.buffer);
    data.forEach((value, i) => view.setInt32(i * 4, value, true));
    return bytes;
  },
  decodeSnapshot(bytes, _base?: State): State {
    if (bytes.length !== 33 * 4) throw new Error('Invalid Puffball snapshot size');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    let i = 0;
    const read = () => view.getInt32(4 * i++, true);
    const motion = () => ({ x: read(), y: read(), vx: read(), vy: read() });
    const readPlayer = () => ({
      ...motion(), score: read(), input: read(), previous: read(),
      kick: read(), cooldown: read(), struck: read(),
    });
    return {
      seed: read() >>> 0, tick: read(), time: read(), overtime: read(), freeze: read(),
      scorer: read() as State['scorer'], hit: read(), anchor: read(), idle: read(),
      ball: motion(), players: [readPlayer(), readPlayer()],
    };
  },
} satisfies Sim<State>;

export default sim;
