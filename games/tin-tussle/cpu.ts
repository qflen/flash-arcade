import type { Seat } from '../../net/protocol/game.ts';
import { other } from '../../net/protocol/simulation.ts';
import { angle, bearing, distance, DOWN, FIRE, LEFT, ready, RIGHT, roll, turn, UP, type State } from './sim/index.ts';
import { cell, center, move, type Point } from './sim/maze.ts';

/** Can a toy of this size drive straight from here to there? */
function open(s: State, from: Point, goal: Point) {
  const p = { ...from };
  const steps = Math.ceil(Math.sqrt(distance(p, goal)) / 6);
  const dx = (goal.x - p.x) / steps, dy = (goal.y - p.y) / steps;
  for (let i = 0; i < steps; i++) if (move(s.board, p, dx, dy, 20)) return false;
  return true;
}

/** Next cell centre on the shortest corridor route to the rival. */
function waypoint(s: State, seat: Seat) {
  const me = s.tanks[seat];
  const source = cell(me), end = cell(s.tanks[other(seat)]);
  const next: number[] = [];
  next[end] = end;
  const queue = [end];
  for (const u of queue) {
    if (u === source) break;
    for (const v of s.board.links[u]) {
      if (next[v] !== undefined) continue;
      next[v] = u;
      queue.push(v);
    }
  }
  const target = center(next[source] ?? end);
  return open(s, me, target) ? target : center(source);
}

function ahead(s: State, seat: Seat) {
  const me = s.tanks[seat];
  const probe = { x: me.x, y: me.y };
  const x = Math.round(Math.sin(me.dir * angle) * 2.6 * 64) / 64;
  const y = -Math.round(Math.cos(me.dir * angle) * 2.6 * 64) / 64;
  move(s.board, probe, x, y, 20);
  return Math.hypot(probe.x - me.x, probe.y - me.y) > 1.2;
}

/** Does a shell already in the air come this close? Then duck, or drive at it. */
function threat(s: State, seat: Seat) {
  const me = s.tanks[seat];
  for (const ball of s.balls) {
    if (distance(me, ball) > 150 ** 2) continue;
    if (!open(s, me, ball)) continue;
    const b = { ...ball };
    for (let i = 1; i <= 25; i++) {
      roll(s.board, b, s.tick + i);
      if (distance(me, b) >= 28 ** 2) continue;
      const dx = Math.sin(me.dir * angle), dy = -Math.cos(me.dir * angle);
      const behind = { x: me.x - 24 * dx, y: me.y - 24 * dy };
      const forward = { x: me.x + 24 * dx, y: me.y + 24 * dy };
      return open(s, me, behind) && (!open(s, me, forward) || distance(behind, b) > distance(forward, b)) ? DOWN : UP;
    }
  }
  return 0;
}

/** 0 milk-tooth, 1 charger, 2 pit bull. Same plan, tighter reflexes and a longer aim. */
export function cpu(s: State, level: number, seat: Seat = 1) {
  if (s.wait || s.age < ready + [32, 17, 5][level]) return 0;
  const me = s.tanks[seat];
  const enemy = s.tanks[other(seat)];
  const visible = open(s, me, enemy);
  if (!me.cool) {
    const b = bearing(s, seat);
    const leash = visible ? [52, 90, 135][level] : [16, 22, 30][level];
    for (let i = 0; i < leash; i++) {
      if (distance(b, me) < 25 ** 2) break;
      if (distance(b, enemy) < [32, 26, 24][level] ** 2) return FIRE;
      roll(s.board, b, s.tick + i);
      if (!level && b.bounce) break;
    }
  }
  if (level === 2) {
    const dodge = threat(s, seat);
    if (dodge) return dodge;
  }
  const p = visible ? enemy : waypoint(s, seat);
  const target = ((Math.atan2(p.x - me.x, me.y - p.y) / angle) + turn) % turn;
  const diff = ((target - me.dir + turn + 180) % turn + turn) % turn - turn / 2;
  const steering = Math.abs(diff) < 0.6 ? 0 : diff < 0 ? LEFT : RIGHT;
  if (!level && s.age % 5 < 2) return 0;
  if (!ahead(s, seat)) return steering || RIGHT;
  const go = Math.abs(diff) < 2 && (!visible || distance(me, p) > [110, 150, 210][level] ** 2);
  return steering | (go ? UP : 0);
}

/**
 * The party driver: the local seat played by the game's own level-2 AI, so the
 * round is a decided duel instead of a stand-off that has to be waited out. Over
 * 200 seeds it scores 3-0 in 1244-2257 ticks (mean 1641); a real match under the
 * latency shim measures 2200-3700. Shells in the air are hidden from it: the
 * rival never fires, so dodging is busywork, and on a client that cannot see its
 * own hits the ghosts of spent shells would keep it dancing across the maze.
 */
export function settle(s: State, seat: Seat): number {
  return cpu({ ...s, balls: [] }, 2, seat);
}
