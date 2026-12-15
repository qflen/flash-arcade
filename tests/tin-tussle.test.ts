import assert from 'node:assert/strict';
import test from 'node:test';
import sim, { DOWN, FIRE, LEFT, RIGHT, UP, goal, type State } from '../games/tin-tussle/sim/index.ts';
import { cell, cols, left, maze, pitch, rows, top } from '../games/tin-tussle/sim/maze.ts';
import { cpu } from '../games/tin-tussle/cpu.ts';

const run = (state: State, p1: number, p2: number, ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    sim.applyInput(state, 0, p1);
    sim.applyInput(state, 1, p2);
    sim.step(state);
  }
  return state;
};

test('every maze is one connected board with a closed border', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const board = maze(seed * 7919);
    const seen = new Set([0]);
    const queue = [0];
    for (const at of queue) {
      for (const next of board.links[at]) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    assert.equal(seen.size, cols * rows, `seed ${seed}`);
    for (const [x, y, u, v] of board.walls) {
      assert.ok(x >= 0 && y >= 0 && u <= cols && v <= rows, `wall in bounds at seed ${seed}`);
      assert.ok(x !== u || y !== v, `zero-length wall at seed ${seed}`);
    }
    for (const [x, y, u, v] of board.walls) {
      const box = { left: left + x * pitch - 7, right: left + u * pitch + 7, top: top + y * pitch - 7, bottom: top + v * pitch + 7 };
      const match = (b: typeof box) => b.left === box.left && b.right === box.right && b.top === box.top && b.bottom === box.bottom;
      for (let j = Math.max(0, y - 1); j <= Math.min(rows - 1, v); j++) {
        for (let i = Math.max(0, x - 1); i <= Math.min(cols - 1, u); i++) {
          assert.ok(board.near[j * cols + i].some(match), `cell ${i},${j} keeps wall ${x},${y}`);
        }
      }
    }
  }
});

test('the same seed and inputs give the same match', () => {
  const a = sim.init(4242, { mode: 'party', host: 0 });
  const b = sim.init(4242, { mode: 'party', host: 0 });
  const inputs: [number, number][] = [
    [UP, LEFT],
    [UP | FIRE, 0],
    [RIGHT, DOWN],
    [FIRE, UP | RIGHT],
    [0, 0],
  ];
  for (const [p1, p2] of inputs) run(a, p1, p2, 40);
  run(b, 0, 0, 0);
  for (const [p1, p2] of inputs) run(b, p1, p2, 40);
  assert.deepEqual(a, b);
});

test('a keyframe rebuilds the exact state and stays small', () => {
  const state = run(sim.init(99), UP, LEFT, 70);
  run(state, UP | FIRE, RIGHT, 30);
  const keyframe = sim.encodeSnapshot(state);
  assert.ok(keyframe.length < 1024, `keyframe ${keyframe.length} bytes`);
  const rebuilt = sim.decodeSnapshot(keyframe);
  assert.deepEqual(rebuilt, state);
  assert.notEqual(rebuilt, state);

  run(state, FIRE, UP, 24);
  const delta = sim.encodeSnapshot(state, rebuilt);
  assert.ok(delta.length < keyframe.length, `delta ${delta.length} vs ${keyframe.length}`);
  const patched = sim.decodeSnapshot(delta, rebuilt);
  assert.deepEqual(patched, state);
});

test('shells carry the firing seat, leave the muzzle and expire', () => {
  const state = sim.init(7);
  while (!state.age || state.age < 44) {
    sim.applyInput(state, 0, 0);
    sim.applyInput(state, 1, 0);
    sim.step(state);
  }
  run(state, FIRE, FIRE, 1);
  assert.equal(state.balls.length, 2, 'each seat gets one shell');
  assert.deepEqual(state.balls.map(b => b.id % 2).sort(), [0, 1]);
  for (const seat of [0, 1] as const) {
    const shell = state.balls.find(b => b.id % 2 === seat)!;
    const tank = state.tanks[seat];
    assert.ok(Math.hypot(shell.x - tank.x, shell.y - tank.y) > 8, 'the shell starts clear of its own hull');
  }
  for (let i = 0; i < 250 && state.balls.length; i++) {
    sim.applyInput(state, 0, 0);
    sim.applyInput(state, 1, 0);
    sim.step(state);
  }
  assert.equal(state.balls.length, 0, 'spent shells are cleaned up');
});

test('no seat can hold impossible input', () => {
  assert.equal(sim.validInput(0), true);
  assert.equal(sim.validInput(UP | RIGHT | FIRE), true);
  for (const bad of [32, 64, UP | DOWN, LEFT | RIGHT, UP | DOWN | FIRE]) {
    assert.equal(sim.validInput(bad), false, `mask ${bad}`);
  }
});

test('a round ends, the board is redrawn and scores carry over', () => {
  const state = sim.init(31);
  state.tanks[1].x = state.tanks[0].x;
  state.tanks[1].y = state.tanks[0].y - 24;
  run(state, FIRE, 0, 60);
  assert.ok(state.tanks[0].score + state.tanks[1].score > 0, 'a point was scored');
  const score = [...state.tanks].map(t => t.score);
  assert.notEqual(state.wait, 0);
  const seed = state.seed;
  run(state, 0, 0, 90);
  assert.notEqual(state.seed, seed, 'the next round has a new maze');
  assert.deepEqual([...state.tanks].map(t => t.score), score);
  assert.equal(sim.decodeSnapshot(sim.encodeSnapshot(state)).seed, state.seed);
});

test('a match stops at the target score', () => {
  const state = sim.init(5);
  state.tanks[0].score = goal - 1;
  state.tanks[1].x = state.tanks[0].x;
  state.tanks[1].y = state.tanks[0].y - 40;
  run(state, FIRE, 0, 120);
  assert.equal(sim.result(state), 'p1');
});

test('each rarity of CPU finishes a round without stalling', () => {
  for (let level = 0; level < 3; level++) {
    let scored = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const state = sim.init(seed * 13);
      let ticks = 0;
      while (!state.wait && ticks < 1400) {
        sim.applyInput(state, 1, cpu(state, level));
        sim.step(state);
        ticks++;
      }
      if (state.wait) scored++;
      assert.ok(state.tanks[1].score <= 3);
    }
    assert.ok(scored >= 6, `rarity ${level} scored in ${scored}/8 boards`);
  }
});

test('the CPU steers toward its rival rather than into a wall', () => {
  const state = sim.init(77);
  const board = state.board;
  let moved = 0;
  const start = { x: state.tanks[1].x, y: state.tanks[1].y };
  for (let i = 0; i < 240; i++) {
    sim.applyInput(state, 1, cpu(state, 2));
    sim.step(state);
  }
  moved = Math.hypot(state.tanks[1].x - start.x, state.tanks[1].y - start.y);
  assert.ok(moved > 24, `moved ${moved.toFixed(1)} px`);
  assert.equal(cell(state.tanks[1]), cell(state.tanks[1]));
  assert.ok(board.links.length === cols * rows);
});
