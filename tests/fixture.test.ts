import assert from 'node:assert/strict';
import test from 'node:test';
import grid from './fixtures/test-grid/sim/index.ts';
import rally from './fixtures/test-rally/sim/index.ts';
import { duration, type Table } from './fixtures/table.ts';

test('table snapshots resume held-input rounds in both modes', () => {
  for (const bits of [-1, 0.5, 3, 65535]) assert.equal(grid.validInput(bits), false);
  for (const seed of [0, 1]) {
    const full = grid.init(seed);
    let resumed = rally.decodeSnapshot(grid.encodeSnapshot(full));
    for (let tick = 0; tick < duration; tick++) {
      assert.equal(grid.result(full), null);
      const base = Object.freeze({ ...full });
      for (const [game, state] of [[grid, full], [rally, resumed]] as const) {
        game.applyInput(state, 0, tick < 50 ? 1 : 0);
        game.applyInput(state, 1, tick < 50 ? 2 : 0);
        game.step(state);
      }
      const delta = grid.encodeSnapshot(full, base);
      assert.ok(delta.length < grid.encodeSnapshot(full).length);
      assert.deepEqual(resumed, full);
      resumed = rally.decodeSnapshot(delta, base);
      assert.deepEqual(resumed, full);
      assert.equal(rally.hash(resumed), rally.hash(full));
    }
    assert.equal(grid.result(full), 'p1');
    assert.equal(rally.result(resumed), 'p1');
    for (const key of Object.keys(full) as (keyof Table)[]) {
      assert.notEqual(rally.hash({ ...full, [key]: full[key] + 1 }), rally.hash(full));
    }
  }
});

test('table deltas require a base and interpolation preserves the predicted bat', () => {
  const from = Object.freeze(grid.init(0));
  const to = Object.freeze({ ...from, left: 150, right: 250 });
  const predicted = Object.freeze({ ...from, left: 110, right: 290 });
  const delta = grid.encodeSnapshot(to, from);
  assert.throws(() => grid.decodeSnapshot(delta));
  assert.throws(() => grid.decodeSnapshot(delta.subarray(0, -1), from));
  assert.throws(() => grid.decodeSnapshot(new Uint8Array([...delta, 0]), from));
  assert.deepEqual(grid.interpolate(predicted, from, to, 0.5, 0), { ...to, left: 110, right: 225 });
  assert.deepEqual(grid.interpolate(predicted, from, to, 0.5, 1), { ...to, left: 175, right: 290 });
});
