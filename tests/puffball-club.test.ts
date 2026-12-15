import assert from 'node:assert/strict';
import test from 'node:test';
import { lineup, pick } from '../games/puffball-pitch/content.ts';
import { awards, loadRecords, recordMatch } from '../games/puffball-pitch/records.ts';

test('content links accept only the four captains and three grounds; swapping never duplicates a captain', () => {
  const squad = lineup(new URLSearchParams('captain=morel&arena=glasshouse-lane'));
  assert.deepEqual(squad, { left: 3, right: 1, arena: 1 });
  assert.deepEqual(lineup(new URLSearchParams('captain=__proto__&arena=-4&leg=3')), {
    left: 0,
    right: 1,
    arena: 0,
  });
  const picked = new Set<number>();
  for (let i = 0; i < 4; i++) {
    pick(squad, false, 1);
    picked.add(squad.left);
    assert.notEqual(squad.left, squad.right);
  }
  assert.equal(picked.size, 4);
  pick(squad, true, -1);
  assert.notEqual(squad.left, squad.right);
});

test('the cup advances only after wins, and trophies unlock once across modes', () => {
  const r = loadRecords();
  assert.deepEqual(recordMatch(r, 'online', true, 0, 0, 0, true), ['Green fingers', 'Away days']);
  assert.equal(r.shutouts, 0);
  assert.deepEqual(recordMatch(r, 'cup', true, 3, 1, 2, false), ['Off the mark']);
  recordMatch(r, 'cup', false, 2, 3, 1, false);
  recordMatch(r, 'solo', true, 3, 2, 1, false);
  assert.equal(r.leg, 1);
  assert.deepEqual(recordMatch(r, 'cup', true, 3, 0, 1, false), ['Clean sheet', 'Gatherer']);
  assert.deepEqual(recordMatch(r, 'cup', true, 3, 1, 2, false), ['Golden can']);
  assert.equal(r.leg, 3);
  assert.equal(r.cups, 1);
  assert.equal(r.games, 6);
  assert.equal(r.goals, 14);
  assert.equal(r.wins, 5);
  assert.ok(awards.every((a) => a.earned(r)));
});
