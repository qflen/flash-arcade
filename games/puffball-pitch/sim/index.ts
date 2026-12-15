import type { Seat, Sim, StartContext } from '../../../net/protocol/game.ts';

export const UNIT = 64;
export const LEFT = 1;
export const RIGHT = 2;
export const JUMP = 4;
export const KICK = 8;
export const POWER_DURATION = 5 * 60;
export const PICKS = [1, 2, 4, 8] as const;
const PICK_TIME = 10 * 60;
const LOCKED = 3;

const CLOD = 0,
  PIP = 1,
  SPRIG = 2,
  MOREL = 3;
const BOOT = 1,
  SPEED = 2,
  SPRING = 3;
const RAIN = 1,
  GUSTS = 2;
const WIDTH = 960 * UNIT;
const MID = 480 * UNIT;
const POST = 95 * UNIT;
const BAR = 300 * UNIT;
const TOP = 104 * UNIT;
const FLOOR = 442 * UNIT;
const STAND = 394 * UNIT;
export const REGULATION = 60 * 60;
export const EXTRA_TIME = 20 * 60;

interface Motion {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Player extends Motion {
  captain: number;
  power: number;
  remaining: number;
  collected: number;
  score: number;
  input: number;
  previous: number;
  kick: number;
  cooldown: number;
  struck: number;
}

export interface State {
  pickTime: number;
  locked: number;
  players: [Player, Player];
  ball: Motion;
  seed: number;
  tick: number;
  time: number;
  overtime: number;
  freeze: number;
  scorer: -1 | Seat;
  hit: number;
  hitter: -1 | Seat;
  arena: number;
  wind: number;
  pickup: number;
  px: number;
  py: number;
  anchor: number;
  idle: number;
}

function div(n: number, d: number) {
  return Math.trunc(n / d) | 0;
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(n, hi));
}

function kickoff(x: number) {
  return {
    x: x * UNIT,
    y: STAND,
    vx: 0,
    vy: 0,
    input: 0,
    previous: 0,
    kick: 0,
    cooldown: 0,
    struck: 0,
  };
}

function player(x: number, captain: number): Player {
  return { ...kickoff(x), captain, power: 0, remaining: 0, collected: 0, score: 0 };
}

function launch(s: State, serve: boolean) {
  s.hitter = -1;
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  if (serve) {
    s.ball.x = MID;
    s.ball.y = 162 * UNIT;
  }
  const right = s.ball.x === MID ? s.seed & 1 : s.ball.x < MID;
  s.ball.vx = (right ? 1 : -1) * (UNIT + ((s.seed >>> 24) % 160));
  s.ball.vy = serve ? -2 * UNIT - ((s.seed >>> 16) & 127) : -11 * UNIT;
  s.idle = 0;
  s.anchor = s.ball.x;
}

export function exhibition(seed: number, arena: number, left: number, right: number): State {
  const state: State = {
    pickTime: 0,
    locked: LOCKED,
    players: [player(245, left), player(715, right)],
    ball: { x: 0, y: 0, vx: 0, vy: 0 },
    arena,
    wind: arena === GUSTS ? (seed & 128 ? -1 : 1) : 0,
    seed,
    tick: 0,
    time: REGULATION,
    overtime: 0,
    pickup: 0,
    px: 0,
    py: 0,
    hitter: -1,
    freeze: 0,
    scorer: -1,
    hit: -1,
    anchor: MID,
    idle: 0,
  };
  launch(state, true);
  return state;
}

function init(seed: number, context?: StartContext): State {
  if (!context) return exhibition(seed, 0, CLOD, PIP);
  const roll = Math.imul(seed, 0x9e3779b1) >>> 8;
  const left = roll % 4;
  const right = (left + 1 + (div(roll, 4) % 3)) % 4;
  const s = exhibition(seed, div(roll, 12) % 3, left, right);
  s.pickTime = PICK_TIME;
  s.locked = 0;
  return s;
}

function choose(s: State, seat: number, bits: number) {
  const flag = 1 << seat;
  const choice = PICKS.findIndex((value) => value === bits);
  if (choice === -1 || s.locked & flag) return;
  s.players[seat].captain = choice;
  s.locked |= flag;
  if (s.locked === LOCKED && s.pickTime) s.pickTime = 30;
}

function select(s: State) {
  s.pickTime--;
  const revealing = s.locked === LOCKED;
  for (const [seat, p] of s.players.entries()) {
    const flag = 1 << seat;
    const choice = PICKS.findIndex((bits) => bits === p.input);
    if (!(s.locked & flag) && choice !== -1) {
      p.captain = choice;
      s.locked |= flag;
    }
    p.input = 0;
  }
  if (!revealing && (!s.pickTime || s.locked === LOCKED)) {
    s.locked = LOCKED;
    s.pickTime = 30;
  }
}

function direction(p: Player) {
  return p.input & LEFT ? -1 : p.input & RIGHT ? 1 : 0;
}

function move(p: Player, side: number) {
  const dx = direction(p);
  const speed = 7 * UNIT + (p.captain === SPRIG ? UNIT >> 1 : 0) + (p.power === SPEED ? 2 * UNIT : 0);
  p.vx = dx ? clamp(p.vx + dx * 100, -speed, speed) : div(p.vx * 2, 3);
  const x = p.x + p.vx;
  p.x = side === 1 ? clamp(x, 175 * UNIT, MID - 65 * UNIT) : clamp(x, MID + 65 * UNIT, WIDTH - 175 * UNIT);
  if (p.x !== x) p.vx = 0;

  if (p.y === STAND && p.input & ~p.previous & JUMP) {
    p.vy = -15 * UNIT - (p.captain === MOREL ? UNIT >> 1 : 0) - (p.power === SPRING ? 2 * UNIT : 0);
  }
  p.vy += 39;
  p.y += p.vy;
  if (p.y >= STAND) {
    p.y = STAND;
    p.vy = 0;
  }

  if (p.kick > 0) p.kick--;
  if (p.cooldown > 0) p.cooldown--;
  if (!p.cooldown && p.input & KICK) {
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
  if (aim > 0 && p.captain === CLOD) b.vx += side * UNIT;
  if (aim < 0 && p.captain === PIP) b.vy -= UNIT;
  if (p.power === BOOT) b.vx += side * 2 * UNIT;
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
    return true;
  }
  const head = collide(b, p.x, p.y, 70 * UNIT, p);
  if (head && b.y < p.y - 24 * UNIT) {
    const front = side * (b.x - p.x) > -22 * UNIT;
    if (front) {
      b.vx = side * (8 * UNIT + side * direction(p) * 2 * UNIT);
      b.vy = p.vy < 0 ? -11 * UNIT : -7 * UNIT;
    }
    s.hit = s.tick;
  }
  const body = collide(b, p.x, p.y + 43 * UNIT, 53 * UNIT, p);
  if (b.y > FLOOR) {
    const out = b.x === p.x ? side : Math.sign(b.x - p.x);
    b.x = p.x + out * 54 * UNIT;
    b.vx = out * 7 * UNIT;
    b.vy = -3 * UNIT;
    b.y = FLOOR;
    return true;
  }
  return head || body;
}

function bounds(b: Motion, arena: number) {
  const wall = 24 * UNIT;
  if (b.x < wall || b.x > WIDTH - wall) {
    b.x = clamp(b.x, wall, WIDTH - wall);
    b.vx = div(-b.vx * 4, 5);
  }
  if (b.y < TOP) {
    b.y = TOP;
    b.vy = div(Math.abs(b.vy) * 4, 5);
  }
  if (b.y >= FLOOR) {
    b.y = FLOOR;
    const rebound = arena === RAIN ? 5 : 6;
    b.vy = b.vy > UNIT ? -div(b.vy * rebound, 8) : 0;
    b.vx = div(b.vx * 31, 32);
  }
}

function pickups(s: State, elapsed: number) {
  for (const p of s.players) {
    if (p.remaining > 0 && --p.remaining === 0) p.power = 0;
  }
  if (s.pickup && s.hitter !== -1) {
    const dx = s.ball.x - s.px;
    const dy = s.ball.y - s.py;
    if (dx * dx + dy * dy <= (44 * UNIT) ** 2) {
      const p = s.players[s.hitter];
      p.power = s.pickup;
      p.remaining = POWER_DURATION;
      p.collected++;
      s.pickup = 0;
    }
  }
  if (elapsed % (8 * 60) === 2 * 60) {
    const roll = Math.imul(s.seed ^ elapsed, 0x9e3779b1) >>> 0;
    s.pickup = 1 + (roll % 3);
    s.px = (390 + ((roll >>> 8) % 181)) * UNIT;
    s.py = (210 + ((roll >>> 16) % 131)) * UNIT;
  }
}

function play(s: State) {
  const elapsed = REGULATION - s.time + s.overtime;
  const [left, right] = s.players;
  move(left, 1);
  move(right, -1);
  const b = s.ball;
  if (s.wind && elapsed % (5 * 60) === 0) s.wind = -s.wind;
  if (b.y < FLOOR) b.vx += s.wind;
  b.vy += 23;
  b.x += b.vx;
  b.y += b.vy;
  bounds(b, s.arena);
  const leftKick = kick(s, left, 1);
  const rightKick = kick(s, right, -1);
  if (leftKick && rightKick) {
    b.vx = 0;
    b.vy = -14 * UNIT;
  }
  if (
    b.x > left.x + 35 * UNIT &&
    b.x < right.x - 35 * UNIT &&
    right.x - left.x < 140 * UNIT &&
    Math.abs(b.y - left.y) < 60 * UNIT &&
    Math.abs(b.y - right.y) < 60 * UNIT
  ) {
    b.x = div(left.x + right.x, 2);
    b.vy = -13 * UNIT;
    s.hitter = -1;
  } else {
    const leftTouch = deflect(s, left, 1, leftKick);
    const rightTouch = deflect(s, right, -1, rightKick);
    if (leftTouch || rightTouch) s.hitter = leftTouch && rightTouch ? -1 : leftTouch ? 0 : 1;
  }
  if (b.y < TOP) bounds(b, s.arena);
  const rail = b.x < MID ? Math.min(b.x, POST) : Math.max(b.x, WIDTH - POST);
  if (collide(b, rail, BAR, 30 * UNIT) && b.y < BAR) {
    b.vx = b.x < MID ? Math.max(b.vx, 4 * UNIT) : Math.min(b.vx, -4 * UNIT);
    b.vy = Math.min(b.vy, -4 * UNIT);
  }
  b.vx = clamp(b.vx, -18 * UNIT, 18 * UNIT);
  b.vy = clamp(b.vy, -18 * UNIT, 18 * UNIT);
  pickups(s, elapsed);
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
  if (s.pickTime) return select(s);
  s.tick++;
  if (s.freeze) {
    if (--s.freeze === 0) {
      Object.assign(s.players[0], kickoff(245));
      Object.assign(s.players[1], kickoff(715));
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
    return [
      p.x,
      p.y,
      p.vx,
      p.vy,
      p.score,
      p.input,
      p.previous,
      p.kick,
      p.cooldown,
      p.struck,
      p.captain,
      p.power,
      p.remaining,
      p.collected,
    ];
  }
  return [
    s.pickTime,
    s.locked,
    s.seed,
    s.tick,
    s.time,
    s.overtime,
    s.freeze,
    s.scorer,
    s.hit,
    s.anchor,
    s.idle,
    s.hitter,
    s.arena,
    s.wind,
    s.pickup,
    s.px,
    s.py,
    s.ball.x,
    s.ball.y,
    s.ball.vx,
    s.ball.vy,
    ...controls(s.players[0]),
    ...controls(s.players[1]),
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
  select(s, seat, bits) {
    choose(s, seat, bits);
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
    if (bytes.length !== 49 * 4) throw new Error('Invalid Puffball snapshot size');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    let i = 0;
    const read = () => view.getInt32(4 * i++, true);
    const motion = () => ({ x: read(), y: read(), vx: read(), vy: read() });
    const readPlayer = () => ({
      ...motion(),
      score: read(),
      input: read(),
      previous: read(),
      kick: read(),
      cooldown: read(),
      struck: read(),
      captain: read(),
      power: read(),
      remaining: read(),
      collected: read(),
    });
    return {
      pickTime: read(),
      locked: read(),
      seed: read() >>> 0,
      tick: read(),
      time: read(),
      overtime: read(),
      freeze: read(),
      scorer: read() as State['scorer'],
      hit: read(),
      anchor: read(),
      idle: read(),
      hitter: read() as State['hitter'],
      arena: read(),
      wind: read(),
      pickup: read(),
      px: read(),
      py: read(),
      ball: motion(),
      players: [readPlayer(), readPlayer()],
    };
  },
} satisfies Sim<State>;

export default sim;
