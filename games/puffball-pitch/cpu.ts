import { BALL_R, FLOOR, GOAL_BOTTOM, PLAYER_R, W, type Controls, type Player, type Side, type World } from './physics';

export type Difficulty = 0 | 1 | 2;
export const DIFFICULTY_NAMES = ['Breezy', 'Gusty', 'Gale'] as const;

interface Tuning {
  /** Seconds between fresh reads of the ball. */
  reaction: number;
  /** Fraction of full running speed. */
  speed: number;
  /** Chance per decision to go for a header. */
  hop: number;
  /** Chance per decision to puff when a shot is lined up. */
  puff: number;
  /** Random error in the aim point, px. */
  sloppy: number;
}

const TUNING: Record<Difficulty, Tuning> = {
  0: { reaction: 0.34, speed: 0.68, hop: 0.35, puff: 0.35, sloppy: 46 },
  1: { reaction: 0.2, speed: 0.86, hop: 0.6, puff: 0.6, sloppy: 24 },
  2: { reaction: 0.1, speed: 1, hop: 0.85, puff: 0.9, sloppy: 8 },
};

export interface CpuBrain {
  side: Side;
  difficulty: Difficulty;
  timer: number;
  targetX: number;
  wantHop: boolean;
  wantPuff: boolean;
  hopHeld: number;
  jitter: number;
}

export function makeBrain(side: Side, difficulty: Difficulty): CpuBrain {
  return { side, difficulty, timer: 0, targetX: side === 0 ? 210 : W - 210, wantHop: false, wantPuff: false, hopHeld: 0, jitter: 0 };
}

/** A simple, readable opponent: get behind the puffball, head it when it drops, puff when lined up. */
export function think(brain: CpuBrain, world: World, dt: number): Controls {
  const t = TUNING[brain.difficulty];
  const me: Player = world.players[brain.side];
  const b = world.ball;
  // +1 when this CPU attacks towards the right-hand goal.
  const attack = brain.side === 0 ? 1 : -1;
  const ownGoalX = brain.side === 0 ? 0 : W;

  brain.timer -= dt;
  brain.hopHeld = Math.max(0, brain.hopHeld - dt);
  if (brain.timer <= 0) {
    brain.timer = t.reaction * (0.7 + Math.random() * 0.6);
    brain.jitter = (Math.random() * 2 - 1) * t.sloppy;
    const look = 0.18 + t.reaction;
    const fx = clamp(b.x + b.vx * look, BALL_R, W - BALL_R);
    const fy = Math.min(FLOOR - BALL_R, b.y + b.vy * look + 280 * look * look);

    const towardsOwnGoal = Math.sign(b.vx) === -attack && Math.abs(b.vx) > 160;
    const distToOwnGoal = Math.abs(fx - ownGoalX);
    const behind = (me.x - b.x) * attack < 0;

    if (towardsOwnGoal && distToOwnGoal < 340 && !behind) {
      // Ball racing at our goal and we are on the wrong side of it: drop back under the tulip.
      brain.targetX = brain.side === 0 ? 95 : W - 95;
    } else {
      brain.targetX = fx - attack * (BALL_R + PLAYER_R * 0.7) + brain.jitter;
    }
    if (!behind && Math.abs(me.x - b.x) < 70 && b.y > me.y - 20) {
      // Wrong side of a low ball: hop over it.
      brain.wantHop = Math.random() < t.hop;
    } else {
      const above = me.y - fy;
      brain.wantHop = Math.abs(fx - me.x) < 80 && above > 50 && above < 230 && Math.random() < t.hop;
    }
    brain.targetX = clamp(brain.targetX, PLAYER_R, W - PLAYER_R);
  }

  const dx = brain.targetX - me.x;
  let axis = Math.abs(dx) < 10 ? 0 : Math.sign(dx) * t.speed;

  // Face the attacking direction when close to the ball so a puff goes the right way.
  const bdx = b.x - me.x;
  const bdy = b.y - me.y;
  const dist = Math.hypot(bdx, bdy);
  if (axis === 0 && dist < 200 && me.facing !== attack) axis = attack * 0.2;

  let puff = false;
  const lined = Math.sign(bdx) === attack && dist < 165 && bdy < 40 && me.facing === attack;
  if (lined && me.puffCd <= 0) {
    // Roll the dice once per chance so lower difficulties hesitate.
    puff = Math.random() < t.puff * dt * 14;
  }
  // Clear a ball sitting right in front of our own goal mouth.
  if (!puff && me.puffCd <= 0 && Math.abs(b.x - ownGoalX) < 150 && b.y < GOAL_BOTTOM + 40 && Math.sign(bdx) === attack && dist < 150) {
    puff = Math.random() < t.puff;
  }

  let jump = false;
  if (brain.wantHop && me.onGround) {
    jump = true;
    brain.wantHop = false;
    brain.hopHeld = 0.25;
  }
  return { axis, jump, jumpHeld: jump || brain.hopHeld > 0, puff };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
