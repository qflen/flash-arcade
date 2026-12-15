import assert from 'node:assert/strict';
import test from 'node:test';
import sim, { FIND, READY, SELECT, SNOW, cell, rank, start, type State } from '../games/snowbank-scramble/sim/index.ts';
import { cols, plots, rows, worlds } from '../games/snowbank-scramble/sim/plots.ts';
import { act, reset } from './snowbank-solver.ts';

function play(s: State) {
  reset();
  for (let tick = 0; tick < 4000 && !sim.result(s); tick++) {
    sim.applyInput(s, 0, act(s, 0));
    if (s.players[1]) sim.applyInput(s, 1, act(s, 1));
    sim.step(s);
  }
  return s;
}

test('every plot is completable by walking to the buried finds', () => {
  for (const [i, plot] of plots.entries()) {
    const s = play(start(i, false));
    assert.equal(sim.result(s), 'won', `plot ${i} ${plot.name}`);
    assert.ok(rank(s) >= 1);
    assert.ok(s.tick < plots[i].par * 10, `plot ${i} should beat par in ${s.tick} ticks`);
  }
});

test('solo plots end as soon as the last find is dug', () => {
  const s = start(0, true);
  assert.equal(s.players.length, 1);
  play(s);
  assert.equal(sim.result(s), 'won');
});

test('shovelling raises a row and breaks it back down', () => {
  const s = start(0, true);
  s.ground.fill(0);
  const p = s.players[0];
  sim.applyInput(s, 0, p.dir | 8);
  sim.step(s);
  const ahead = cell(p) + 1;
  assert.equal(s.ground[ahead] & SNOW, SNOW);
  s.players[0].input = 0;
  sim.step(s);
  sim.applyInput(s, 0, p.dir | 8);
  sim.step(s);
  assert.equal(s.ground[ahead] & SNOW, 0);
});

test('a snowbank blocks walking', () => {
  const s = start(0, false);
  s.ground.fill(0);
  const [a] = s.players;
  sim.applyInput(s, 0, a.dir | 8);
  sim.step(s);
  const wall = cell(a) + 1;
  assert.equal(s.ground[wall] & SNOW, SNOW);
  sim.applyInput(s, 0, a.dir);
  for (let i = 0; i < 20; i++) sim.step(s);
  assert.notEqual(cell(a), wall);
});

test('two moles cannot walk onto the same tile, even head on', () => {
  const s = start(0, false);
  s.ground.fill(0);
  const [a, b] = s.players;
  Object.assign(a, { x: 4, y: 9, dir: 2 });
  Object.assign(b, { x: 7, y: 9, dir: 4 });
  for (let i = 0; i < 30; i++) {
    sim.applyInput(s, 0, 2);
    sim.applyInput(s, 1, 4);
    sim.step(s);
    assert.notEqual(cell(a), cell(b));
  }
  assert.equal(cell(b) - cell(a), 1);
});

test('snapshots round-trip as keyframes and as deltas', () => {
  const s = play(start(1, false));
  s.tick = 42;
  s.hearts = 2;
  const full = sim.decodeSnapshot(sim.encodeSnapshot(s));
  assert.deepEqual(full, { ...s, ground: full.ground });
  assert.deepEqual([...full.ground], [...s.ground]);
  const base = start(1, false);
  const delta = sim.decodeSnapshot(sim.encodeSnapshot(s, base), base);
  assert.deepEqual([...delta.ground], [...s.ground]);
  assert.equal(delta.tick, 42);
  assert.equal(delta.left, 0);
});

test('input masks outside the rules are rejected', () => {
  for (const bits of [16, 5, 24, 512, 65535, -1, 1.5]) assert.equal(sim.validInput(bits), false, `${bits}`);
  for (const bits of [0, 1, 2, 3, 4, 8, 10, 12, 32, 34]) assert.equal(sim.validInput(bits), true, `${bits}`);
});

test('the party host chooses the plot and both moles then share it', () => {
  const s = sim.init(7, { mode: 'party', host: 1 });
  assert.equal(s.chooser, 1);
  sim.applyInput(s, 0, READY + 4);
  sim.applyInput(s, 1, READY + 1);
  sim.applyInput(s, 1, SELECT + 1);
  sim.step(s);
  assert.equal(s.chooser, -1);
  assert.equal(s.level, 1);
  assert.equal(s.players.length, 2);
  assert.equal(s.ground[plots[1].waves[0][0]], FIND);
});

test('a party cannot start a plot past the furthest progress in the room', () => {
  const s = sim.init(7, { mode: 'party', host: 0 });
  sim.applyInput(s, 0, READY + 1);
  sim.applyInput(s, 1, READY);
  sim.applyInput(s, 0, SELECT + 5);
  sim.step(s);
  assert.equal(s.chooser, 0);
  assert.equal(s.level, 0);
  sim.applyInput(s, 0, SELECT + 1);
  sim.step(s);
  assert.equal(s.level, 1);
  assert.equal(s.chooser, -1);
});

test('the campaign is three worlds of eight well-formed plots', () => {
  assert.equal(plots.length, 24);
  assert.equal(worlds.length, 3);
  for (const [i, plot] of plots.entries()) {
    assert.equal(plot.cells.length, cols * rows, `plot ${i + 1} size`);
    assert.ok(plot.world >= 0 && plot.world < worlds.length);
    assert.equal(plot.waves.length >= 2, true, `plot ${i + 1} waves`);
    assert.equal(plot.cells[plot.spawns[0]], '1');
    assert.equal(plot.cells[plot.spawns[1]], '2');
    assert.ok(plot.waves.flat().length >= 8, `plot ${i + 1} finds`);
  }
});

test('plot one is the gentlest and no plot exceeds three pests per wave of space', () => {
  const pests = plots.map(p => [...p.cells].filter(c => '<>xg'.includes(c)).length);
  assert.equal(pests[0], 1);
  assert.ok(Math.max(...pests) <= 6, `most pests ${Math.max(...pests)}`);
  const digs = plots.map(p => [...p.cells].filter(c => c === 'g').length);
  assert.equal(digs[0], 0, 'diggers arrive after the first world');
  assert.ok(digs[23] > 0, 'the last plot has diggers');
});
