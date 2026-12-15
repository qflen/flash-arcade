import assert from 'node:assert/strict';
import test from 'node:test';
import { decodePresence, encodePresence, presenceId, sameCounts } from '../net/protocol/presence.ts';
import { Writer } from '../net/protocol/wire.ts';

test('presence snapshots include empty games, portal visitors and multi-byte counts', () => {
  const counts = { total: 300, games: { 'game-a': 256, 'game-b': 0 } };
  const frame = encodePresence(counts);
  assert.deepEqual([...frame.subarray(0, 4)], [20, 0xac, 2, 2]);
  assert.deepEqual(decodePresence(frame), counts);
  assert.deepEqual(decodePresence(encodePresence({ total: 1, games: {} })), { total: 1, games: {} });
});

test('presence rejects malformed, duplicate and inconsistent records', () => {
  const valid = encodePresence({ total: 1, games: { a: 1 } });
  for (const invalid of [
    valid.subarray(0, -1),
    Uint8Array.of(...valid, 0),
    Uint8Array.of(19, 0, 0),
    new Writer(20).uint(1).uint(1).text('__proto__').uint(0).finish(),
    new Writer(20).uint(2).uint(2).text('a').uint(1).text('a').uint(1).finish(),
    new Writer(20).uint(1).uint(2).text('a').uint(1).text('b').uint(1).finish(),
  ]) assert.throws(() => decodePresence(invalid));
});

test('presence only rebroadcasts changed totals, counts or catalog entries', () => {
  const counts = { total: 3, games: { a: 1, b: 0 } };
  assert.equal(sameCounts(undefined, counts), false);
  assert.equal(sameCounts(counts, { total: 3, games: { b: 0, a: 1 } }), true);
  assert.equal(sameCounts(counts, { total: 4, games: counts.games }), false);
  assert.equal(sameCounts(counts, { total: 3, games: { a: 0, b: 1 } }), false);
  assert.equal(sameCounts(counts, { total: 3, games: { a: 1 } }), false);
  assert.equal(sameCounts(counts, { total: 3, games: { a: 1, c: 0 } }), false);
});

test('only canonical random client IDs identify a presence connection', () => {
  const id = 'ab120000-0000-4000-8000-000000000001';
  assert.ok(presenceId.test(id));
  for (const invalid of ['', id.slice(1), `${id}x`, id.replace('-4', '-5'), id.toUpperCase()]) {
    assert.equal(presenceId.test(invalid), false);
  }
});
