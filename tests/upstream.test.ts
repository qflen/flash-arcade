import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import type { Sim } from '../net/protocol/game.ts';
import { measureUpstream, upstreamBudget } from './upstream.ts';

const slugs = readdirSync('games', { withFileTypes: true })
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('_'))
  .map(entry => entry.name);

async function load(slug: string) {
  return (await import(`../games/${slug}/sim/index.ts`)).default as Sim<unknown>;
}

for (const slug of slugs) {
  test(`${slug} keeps upstream under ${upstreamBudget} messages per player-second`, async () => {
    const sim = await load(slug);
    const quiet = measureUpstream(sim, 20, 0);
    const busy = measureUpstream(sim, 30, 4);
    assert.ok(
      busy.perPlayerSecond <= upstreamBudget,
      `${slug} sends ${busy.perPlayerSecond.toFixed(2)} msgs/s upstream while changing controls four times a second`,
    );
    assert.ok(
      quiet.perPlayerSecond <= Math.max(2, upstreamBudget / 4),
      `${slug} sends ${quiet.perPlayerSecond.toFixed(2)} msgs/s while idle`,
    );
  });
}

test('the harness itself measures the two netcode modes differently', async () => {
  const authoritative = measureUpstream(await load('volt-and-moss'), 20, 4);
  const rollback = measureUpstream(await load('puffball-pitch'), 20, 4);
  assert.ok(authoritative.perPlayerSecond < rollback.perPlayerSecond, 'hashes make rollback dearer');
  assert.ok(Math.abs(authoritative.perPlayerSecond - 4) < 0.5, 'acks ride on input changes');
});
