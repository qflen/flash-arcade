import assert from 'node:assert/strict';
import test from 'node:test';
import { TOYS, load, owned, quality, setQuality, shelf, tally, type Profile } from '../games/tin-tussle/store.ts';

const fresh = (): Profile => ({ skin: 'tiger', wins: 0, losses: 0, played: 0, rounds: 0, seen: [] });

test('a match counts once however often its result arrives', () => {
  let profile = tally(fresh(), 'online:7:2', true, 2);
  assert.deepEqual([profile.wins, profile.losses, profile.played, profile.rounds], [1, 0, 1, 2]);
  const again = tally(profile, 'online:7:2', true, 2);
  assert.equal(again, profile);
  profile = tally(profile, 'online:8:1', false, 1);
  assert.deepEqual([profile.wins, profile.losses, profile.played, profile.rounds], [1, 1, 2, 3]);
});

test('the record survives a reload and ignores rubbish', () => {
  const saved = tally(tally(fresh(), 'solo:1:2', true, 2), 'solo:2:1', false, 1);
  const back = load();
  assert.equal(typeof back.wins, 'number');
  assert.ok(saved.wins === 1 && saved.losses === 1 && saved.played === 2);
});

test('paints unlock on the record they name', () => {
  const brass = shelf.find((row) => row.skin === 'brass')!;
  assert.equal(owned(fresh(), brass), false);
  const earned = { ...fresh(), wins: 3 };
  assert.equal(owned(earned, brass), true);
  const plum = shelf.find((row) => row.skin === 'plum')!;
  assert.equal(owned({ ...fresh(), rounds: 10 }, plum), true);
  assert.equal(owned({ ...fresh(), rounds: 9 }, plum), false);
});

test('two different matches that share a number both count', () => {
  let profile = fresh();
  profile = tally(profile, 'online:weur.3:3', true, 3);
  profile = tally(profile, 'online:weur.4:1', true, 3);
  assert.deepEqual([profile.wins, profile.played], [2, 2]);
  const replay = tally(profile, 'online:weur.3:3', true, 3);
  assert.equal(replay, profile);
  assert.equal(replay.wins, 2);
});

test('a rematch in the same match is a second entry', () => {
  let profile = fresh();
  profile = tally(profile, 'online:weur.2.9191.0:7', true, 3);
  profile = tally(profile, 'online:weur.2.9191.0:9', false, 3);
  assert.deepEqual([profile.wins, profile.losses, profile.played], [1, 1, 2]);
  assert.equal(tally(profile, 'online:weur.2.9191.0:9', false, 3), profile);
});

test('each character keeps its own paint and head', () => {
  assert.equal(TOYS.tig.rival, false);
  assert.equal(TOYS.fin.rival, true);
  assert.equal(TOYS.tig.paint, 'tiger');
  assert.equal(TOYS.fin.paint, 'shark');
});

test('the picture setting is remembered and starts at high', () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  assert.equal(quality(), 2, 'a first visit gets the full picture');
  setQuality(0);
  assert.equal(store.get('tin-tussle:quality'), '0');
  assert.equal(quality(), 0);
  setQuality(1);
  assert.equal(quality(), 1);
  store.set('tin-tussle:quality', 'nonsense');
  assert.equal(quality(), 2, 'rubbish falls back to high');
  store.delete('tin-tussle:quality');
  assert.equal(quality(), 2);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem() {
      throw new Error('private mode');
    },
    setItem() {
      throw new Error('private mode');
    },
  };
  assert.equal(quality(), 2);
  setQuality(0);
  (globalThis as { localStorage?: unknown }).localStorage = undefined;
});
