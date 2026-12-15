import type { Seat } from '../../net/protocol/game.ts';
import { JUMP, KICK, LEFT, RIGHT, UNIT, type State } from './sim/index.ts';

const levels = [
  { delay: 13, lead: 6, jump: 35 },
  { delay: 10, lead: 7, jump: 68 },
  { delay: 4, lead: 12, jump: 127 },
];

export function cpu(s: State, seat: Seat, difficulty: 0 | 1 | 2): number {
  if (s.freeze) return 0;
  const p = s.players[seat];
  const { delay, lead, jump } = levels[difficulty];
  if (s.tick % delay) return p.input;

  const b = s.ball;
  const side = seat ? -1 : 1;
  const forward = seat ? LEFT : RIGHT;
  const back = seat ? RIGHT : LEFT;
  const x = seat ? 960 * UNIT - p.x : p.x;
  const distance = (b.x - p.x) * side;
  const approach = -b.vx * side;
  const timing = (s.tick + s.seed) % 127;
  const target = x + distance - Math.max(0, approach) * lead - 68 * UNIT;
  const home = (285 - 20 * difficulty) * UNIT;
  const goal = x + distance > 525 * UNIT && approach <= 0 ? home : target;
  let input = goal < x - 15 * UNIT ? back : goal > x + 15 * UNIT ? forward : 0;
  if (
    distance > 0 &&
    distance < (92 + 7 * difficulty) * UNIT + Math.max(0, approach) * 4 &&
    b.y > p.y - 44 * UNIT &&
    b.y < p.y + 80 * UNIT
  ) {
    input = KICK;
    if (timing % 5 < difficulty + 1) input |= back;
    else if (s.players[1 - seat].y < 320 * UNIT || !difficulty) input |= forward;
  } else if (
    timing < jump &&
    approach >= 0 &&
    distance > 0 &&
    distance < 90 * UNIT + approach * lead &&
    b.y < 300 * UNIT &&
    b.y > 135 * UNIT
  ) {
    input |= JUMP;
  }
  return input;
}
