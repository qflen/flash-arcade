/** World constants, bodies and the fixed-step simulation for Puffball Pitch. */

export const W = 960;
export const H = 540;
export const FLOOR = 470;
export const GOAL_DEPTH = 66;
export const GOAL_BOTTOM = 378;
export const GOAL_TOP = 270;
export const GOAL_TOP_BLOOM = 222;
export const BLOOM_AFTER = 25;
export const WINS_NEEDED = 3;

export const PLAYER_R = 30;
export const BALL_R = 16;

const PLAYER_GRAVITY = 1900;
const MOVE_SPEED = 330;
const GROUND_ACCEL = 3200;
const AIR_ACCEL = 1900;
const JUMP_V = 770;
const COYOTE = 0.09;
const JUMP_BUFFER = 0.12;
const BALL_GRAVITY = 560;
const BALL_DRAG = 0.32;
const BALL_MAX = 1050;
const PUFF_RANGE = 175;
const PUFF_COS = Math.cos((58 * Math.PI) / 180);
const PUFF_COOLDOWN = 0.5;
const IDLE_HOP_AFTER = 3.5;

export type Side = 0 | 1;

export interface Controls {
  /** -1..1 */
  axis: number;
  jump: boolean;
  jumpHeld: boolean;
  puff: boolean;
}

export const NO_INPUT: Controls = { axis: 0, jump: false, jumpHeld: false, puff: false };

export interface Player {
  side: Side;
  x: number;
  y: number;
  vx: number;
  vy: number;
  px: number;
  py: number;
  facing: 1 | -1;
  onGround: boolean;
  coyote: number;
  buffer: number;
  puffCd: number;
  /** Seconds since the last puff, for the cheek animation. */
  puffAge: number;
  stun: number;
  /** Landing squash 0..1. */
  squash: number;
  blink: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  px: number;
  py: number;
  spin: number;
  angle: number;
  lastTouch: Side | -1;
  idle: number;
}

export interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Things the renderer and sound layer react to; cleared by the game after each step. */
export type WorldEvent =
  | { kind: 'hop'; side: Side; x: number; y: number }
  | { kind: 'land'; side: Side; x: number; y: number; speed: number }
  | { kind: 'puff'; side: Side; x: number; y: number; dir: number; hitBall: boolean; hitPlayer: boolean }
  | { kind: 'bounce'; x: number; y: number; speed: number; surface: 'wall' | 'player' | 'goal' }
  | { kind: 'sprout'; x: number; y: number }
  | { kind: 'goal'; scorer: Side; x: number; y: number };

export interface World {
  players: [Player, Player];
  ball: Ball;
  goalTop: number;
  roundTime: number;
  events: WorldEvent[];
}

export function startX(side: Side): number {
  return side === 0 ? 210 : W - 210;
}

export function makePlayer(side: Side): Player {
  const x = startX(side);
  const y = FLOOR - PLAYER_R;
  return {
    side, x, y, vx: 0, vy: 0, px: x, py: y,
    facing: side === 0 ? 1 : -1,
    onGround: true, coyote: 0, buffer: 0, puffCd: 0, puffAge: 9, stun: 0, squash: 0,
    blink: 2 + Math.random() * 3,
  };
}

export function makeWorld(): World {
  return {
    players: [makePlayer(0), makePlayer(1)],
    ball: { x: W / 2, y: 150, vx: 0, vy: 0, px: W / 2, py: 150, spin: 0, angle: 0, lastTouch: -1, idle: 0 },
    goalTop: GOAL_TOP,
    roundTime: 0,
    events: [],
  };
}

/** Puts both puffers on their marks and hangs the ball over the centre line. */
export function resetRound(world: World): void {
  world.players = [makePlayer(0), makePlayer(1)];
  const b = world.ball;
  b.x = b.px = W / 2;
  b.y = b.py = 150;
  b.vx = b.vy = 0;
  b.spin = 0;
  b.lastTouch = -1;
  b.idle = 0;
  world.goalTop = GOAL_TOP;
  world.roundTime = 0;
}

/** Releases the ball with a small nudge towards `towards` (the side that conceded last). */
export function serve(world: World, towards: Side | -1): void {
  const dir = towards === -1 ? (Math.random() < 0.5 ? -1 : 1) : towards === 0 ? -1 : 1;
  world.ball.vx = dir * (70 + Math.random() * 50);
  world.ball.vy = -120;
}

/** Collision geometry of the two tulip goals: lips for the ball, plus a mouth bar for puffers. */
export function goalSegs(top: number): { ball: Seg[]; player: Seg[] } {
  const ball: Seg[] = [
    { x1: 0, y1: top, x2: GOAL_DEPTH, y2: top },
    { x1: 0, y1: GOAL_BOTTOM, x2: GOAL_DEPTH, y2: GOAL_BOTTOM },
    { x1: W - GOAL_DEPTH, y1: top, x2: W, y2: top },
    { x1: W - GOAL_DEPTH, y1: GOAL_BOTTOM, x2: W, y2: GOAL_BOTTOM },
  ];
  const player: Seg[] = [
    ...ball,
    { x1: GOAL_DEPTH, y1: top, x2: GOAL_DEPTH, y2: GOAL_BOTTOM },
    { x1: W - GOAL_DEPTH, y1: top, x2: W - GOAL_DEPTH, y2: GOAL_BOTTOM },
  ];
  return { ball, player };
}

/** Pushes a circle out of a segment and reflects its velocity. Returns the impact speed, or -1. */
function collideSeg(b: { x: number; y: number; vx: number; vy: number }, r: number, s: Seg, rest: number): number {
  const sx = s.x2 - s.x1;
  const sy = s.y2 - s.y1;
  const len2 = sx * sx + sy * sy;
  const t = Math.max(0, Math.min(1, ((b.x - s.x1) * sx + (b.y - s.y1) * sy) / len2));
  const cx = s.x1 + sx * t;
  const cy = s.y1 + sy * t;
  let dx = b.x - cx;
  let dy = b.y - cy;
  const d = Math.hypot(dx, dy);
  if (d >= r) return -1;
  if (d < 1e-6) {
    dx = -sy;
    dy = sx;
  }
  const n = Math.hypot(dx, dy);
  const nx = dx / n;
  const ny = dy / n;
  b.x = cx + nx * r;
  b.y = cy + ny * r;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  b.vx -= (1 + rest) * vn * nx;
  b.vy -= (1 + rest) * vn * ny;
  return -vn;
}

function stepPlayer(world: World, p: Player, c: Controls, dt: number, segs: Seg[]): void {
  p.px = p.x;
  p.py = p.y;
  p.puffCd = Math.max(0, p.puffCd - dt);
  p.puffAge += dt;
  p.squash = Math.max(0, p.squash - dt * 4);
  p.blink -= dt;
  if (p.blink < -0.12) p.blink = 2 + Math.random() * 3.5;

  const stunned = p.stun > 0;
  p.stun = Math.max(0, p.stun - dt);
  const axis = stunned ? 0 : c.axis;
  if (axis !== 0) p.facing = axis > 0 ? 1 : -1;

  const target = axis * MOVE_SPEED;
  const accel = (p.onGround ? GROUND_ACCEL : AIR_ACCEL) * dt;
  if (p.vx < target) p.vx = Math.min(target, p.vx + accel);
  else if (p.vx > target) p.vx = Math.max(target, p.vx - accel);

  p.coyote = p.onGround ? COYOTE : Math.max(0, p.coyote - dt);
  p.buffer = c.jump && !stunned ? JUMP_BUFFER : Math.max(0, p.buffer - dt);
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -JUMP_V;
    p.buffer = 0;
    p.coyote = 0;
    p.onGround = false;
    p.squash = -0.6;
    world.events.push({ kind: 'hop', side: p.side, x: p.x, y: p.y + PLAYER_R });
  }
  if (!c.jumpHeld && p.vy < -280) p.vy *= 0.82;

  p.vy += PLAYER_GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  const wasGround = p.onGround;
  const fallSpeed = p.vy;
  p.onGround = false;
  if (p.y > FLOOR - PLAYER_R) {
    p.y = FLOOR - PLAYER_R;
    p.vy = 0;
    p.onGround = true;
  }
  if (p.y < PLAYER_R) {
    p.y = PLAYER_R;
    p.vy = Math.max(0, p.vy);
  }
  if (p.x < PLAYER_R) {
    p.x = PLAYER_R;
    p.vx = 0;
  } else if (p.x > W - PLAYER_R) {
    p.x = W - PLAYER_R;
    p.vx = 0;
  }
  for (const s of segs) {
    if (collideSeg(p, PLAYER_R, s, 0) >= 0) {
      const top = s.y1 === s.y2 && p.y < s.y1;
      if (top && p.vy >= 0) p.onGround = true;
    }
  }
  if (p.onGround && !wasGround && fallSpeed > 200) {
    p.squash = Math.min(1, fallSpeed / 900);
    world.events.push({ kind: 'land', side: p.side, x: p.x, y: p.y + PLAYER_R, speed: fallSpeed });
  }

  if (c.puff && !stunned && p.puffCd <= 0) puff(world, p);
}

function puff(world: World, p: Player): void {
  p.puffCd = PUFF_COOLDOWN;
  p.puffAge = 0;
  const fx0 = p.facing;
  const fy0 = -0.32;
  const fl = Math.hypot(fx0, fy0);
  const fx = fx0 / fl;
  const fy = fy0 / fl;

  let hitBall = false;
  const b = world.ball;
  const dx = b.x - p.x;
  const dy = b.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < PUFF_RANGE + BALL_R && d > 1 && (dx * fx + dy * fy) / d > PUFF_COS) {
    const strength = 760 * (1 - 0.55 * Math.max(0, (d - PLAYER_R) / PUFF_RANGE));
    let ix = (dx / d) * 0.45 + fx * 0.55;
    let iy = (dy / d) * 0.45 + fy * 0.55;
    const il = Math.hypot(ix, iy);
    ix /= il;
    iy /= il;
    b.vx = b.vx * 0.3 + ix * strength;
    b.vy = b.vy * 0.3 + iy * strength;
    b.spin += p.facing * 14;
    b.lastTouch = p.side;
    b.idle = 0;
    hitBall = true;
  }

  let hitPlayer = false;
  const o = world.players[p.side === 0 ? 1 : 0];
  const ox = o.x - p.x;
  const oy = o.y - p.y;
  const od = Math.hypot(ox, oy);
  if (od < PUFF_RANGE * 0.8 + PLAYER_R && od > 1 && (ox * fx + oy * fy) / od > PUFF_COS) {
    o.vx += p.facing * 520;
    o.vy = Math.min(o.vy, -240);
    o.onGround = false;
    o.stun = 0.28;
    hitPlayer = true;
  }

  world.events.push({ kind: 'puff', side: p.side, x: p.x + fx * PLAYER_R, y: p.y + fy * PLAYER_R, dir: p.facing, hitBall, hitPlayer });
}

function collidePlayers(world: World): void {
  const [a, b] = world.players;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER_R * 2;
  if (d >= min || d < 1e-6) return;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    a.vx += rel * nx * 0.6;
    a.vy += rel * ny * 0.6;
    b.vx -= rel * nx * 0.6;
    b.vy -= rel * ny * 0.6;
  }
  // A puffer landing on the other's head gets a little bounce.
  if (Math.abs(ny) > 0.7) {
    const top = ny > 0 ? a : b;
    if (top.vy > 0) {
      top.vy = -420;
      top.onGround = false;
    }
  }
}

function stepBall(world: World, dt: number, segs: Seg[]): void {
  const b = world.ball;
  b.vy += BALL_GRAVITY * dt;
  const drag = 1 - BALL_DRAG * dt;
  b.vx *= drag;
  b.vy *= drag;
  b.spin *= 1 - 0.8 * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.angle += (b.spin + b.vx / BALL_R) * dt;

  const bump = (speed: number, surface: 'wall' | 'player' | 'goal') => {
    if (speed > 90) world.events.push({ kind: 'bounce', x: b.x, y: b.y, speed, surface });
  };

  if (b.y > FLOOR - BALL_R) {
    b.y = FLOOR - BALL_R;
    if (b.vy > 0) {
      bump(b.vy, 'wall');
      b.vy = b.vy > 60 ? -b.vy * 0.72 : 0;
      b.vx *= 0.93;
    }
  }
  if (b.y < BALL_R) {
    b.y = BALL_R;
    if (b.vy < 0) {
      bump(-b.vy, 'wall');
      b.vy = -b.vy * 0.8;
    }
  }
  if (b.x < BALL_R) {
    b.x = BALL_R;
    if (b.vx < 0) {
      bump(-b.vx, 'wall');
      b.vx = -b.vx * 0.78;
    }
  } else if (b.x > W - BALL_R) {
    b.x = W - BALL_R;
    if (b.vx > 0) {
      bump(b.vx, 'wall');
      b.vx = -b.vx * 0.78;
    }
  }
  for (const s of segs) {
    const hit = collideSeg(b, BALL_R, s, 0.7);
    if (hit > 0) bump(hit, 'goal');
  }

  for (const p of world.players) {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER_R + BALL_R;
    if (d >= min || d < 1e-6) continue;
    const nx = dx / d;
    const ny = dy / d;
    b.x = p.x + nx * min;
    b.y = p.y + ny * min;
    const rvx = b.vx - p.vx;
    const rvy = b.vy - p.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      b.vx -= 1.75 * vn * nx;
      b.vy -= 1.75 * vn * ny;
      // Bumping from below always lofts the puffball a bit, which keeps rallies airborne.
      if (ny < -0.4) b.vy = Math.min(b.vy, -260);
      b.spin += (p.vx - b.vx) * 0.01;
      bump(-vn, 'player');
    }
    b.lastTouch = p.side;
  }

  // Re-apply the walls and lips after the puffer pushes, then squirt out a ball that is still
  // pinned (wedged between a puffer and a wall or a tulip lip) towards midfield.
  b.x = Math.max(BALL_R, Math.min(W - BALL_R, b.x));
  b.y = Math.max(BALL_R, Math.min(FLOOR - BALL_R, b.y));
  for (const s of segs) collideSeg(b, BALL_R, s, 0.7);
  for (const p of world.players) {
    const min = PLAYER_R + BALL_R;
    if (Math.hypot(b.x - p.x, b.y - p.y) >= min - 1) continue;
    const toMid = p.x < W / 2 ? 1 : -1;
    b.x = Math.max(BALL_R, Math.min(W - BALL_R, p.x + toMid * (min + 1)));
    b.vx = toMid * 380;
    b.vy = -320;
    world.events.push({ kind: 'sprout', x: b.x, y: b.y });
  }

  const speed = Math.hypot(b.vx, b.vy);
  if (speed > BALL_MAX) {
    b.vx *= BALL_MAX / speed;
    b.vy *= BALL_MAX / speed;
  }

  // A puffball left alone sprouts back into the air so a round can never stall.
  b.idle = speed < 40 ? b.idle + dt : 0;
  if (b.idle > IDLE_HOP_AFTER) {
    b.idle = 0;
    b.vy = -640;
    b.vx = b.x < W / 2 ? 120 : -120;
    world.events.push({ kind: 'sprout', x: b.x, y: b.y });
  }
}

/** Which side scored, if the ball is inside a goal cup. */
function checkGoal(world: World): Side | -1 {
  const b = world.ball;
  const inMouth = b.y > world.goalTop && b.y < GOAL_BOTTOM;
  if (!inMouth) return -1;
  if (b.x < GOAL_DEPTH - BALL_R * 0.4) return 1;
  if (b.x > W - GOAL_DEPTH + BALL_R * 0.4) return 0;
  return -1;
}

/** Advances the world one fixed step. Returns the scoring side, or -1. */
export function stepWorld(world: World, dt: number, c0: Controls, c1: Controls): Side | -1 {
  world.roundTime += dt;
  world.ball.px = world.ball.x;
  world.ball.py = world.ball.y;
  if (world.roundTime > BLOOM_AFTER) world.goalTop = Math.max(GOAL_TOP_BLOOM, world.goalTop - 30 * dt);
  const segs = goalSegs(world.goalTop);
  stepPlayer(world, world.players[0], c0, dt, segs.player);
  stepPlayer(world, world.players[1], c1, dt, segs.player);
  collidePlayers(world);
  stepBall(world, dt / 2, segs.ball);
  stepBall(world, dt / 2, segs.ball);
  const scorer = checkGoal(world);
  if (scorer !== -1) world.events.push({ kind: 'goal', scorer, x: world.ball.x, y: world.ball.y });
  return scorer;
}

/** Moves the ball only (used for the slow-motion goal replay and title screen). */
export function driftBall(world: World, dt: number): void {
  world.ball.px = world.ball.x;
  world.ball.py = world.ball.y;
  stepBall(world, dt, goalSegs(world.goalTop).ball);
}
