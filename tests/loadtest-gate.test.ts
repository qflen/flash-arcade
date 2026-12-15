import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import test from 'node:test';
import { loadTest, minKeyLength } from '../server/loadtest.ts';

const key = 'a'.repeat(minKeyLength);

test('the load test key only works on the temporary load test deployment', async () => {
  const request = new Request('https://arcade.example/party/test-grid', {
    headers: { 'x-loadtest-key': key },
  });
  assert.equal(await loadTest(request, { LOADTEST_KEY: key }), false);
  assert.equal(await loadTest(request, { LOADTEST_KEY: key, LOADTEST_MODE: 'false' }), false);
  assert.equal(await loadTest(request, { LOADTEST_KEY: key, LOADTEST_MODE: 'true' }), true);
});

test('a wrong, short or missing key never lifts the limit', async () => {
  const mode = { LOADTEST_MODE: 'true' };
  const request = (value: string) => new Request('https://arcade.example/party/test-grid', {
    headers: { 'x-loadtest-key': value },
  });
  assert.equal(await loadTest(request('b'.repeat(minKeyLength)), { ...mode, LOADTEST_KEY: key }), false);
  assert.equal(await loadTest(request(`${key}a`), { ...mode, LOADTEST_KEY: key }), false);
  assert.equal(await loadTest(request(''), { ...mode, LOADTEST_KEY: key }), false);
  assert.equal(await loadTest(request(key), mode), false);
  for (const short of ['a', 'a'.repeat(minKeyLength - 1)]) {
    assert.equal(await loadTest(request(short), { ...mode, LOADTEST_KEY: short }), false);
  }
});

test('production deploy configs carry no load test setting and stay private', t => {
  const root = 'server/.wrangler/live';
  const existed = existsSync(root);
  const run = spawnSync(process.execPath, ['tools/live.ts'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  t.after(() => {
    if (!existed) rmSync(root, { recursive: true, force: true });
  });
  for (const file of ['bootstrap', 'gateway', 'blue', 'green']) {
    const text = readFileSync(`${root}/${file}.json`, 'utf8');
    assert.doesNotMatch(text, /LOADTEST/, `${file} must not mention load testing`);
    assert.doesNotMatch(text, /ROLLOUT_TOKEN|CLOUDFLARE_/, `${file} must not carry a secret value`);
  }
  const gateway = JSON.parse(readFileSync(`${root}/gateway.json`, 'utf8'));
  assert.deepEqual(gateway.vars, {});
  assert.equal(gateway.workers_dev, true);
  assert.ok(gateway.ratelimits.length >= 2);
  const staging = readFileSync('server/wrangler.jsonc', 'utf8');
  assert.doesNotMatch(staging, /LOADTEST/, 'the shared deploy config must not mention load testing');
});

test('the test Worker differs from production only by its rate limits', () => {
  const e2e = JSON.parse(readFileSync('server/wrangler.e2e.jsonc', 'utf8'));
  const production = JSON.parse(readFileSync('server/wrangler.jsonc', 'utf8'));
  for (const key of ['name', 'main', 'compatibility_date', 'durable_objects', 'migrations']) {
    assert.deepEqual(e2e[key], production[key], `${key} must match the deploy config`);
  }
  assert.equal(e2e.ratelimits.length, production.ratelimits.length);
  for (const [index, limit] of production.ratelimits.entries()) {
    assert.equal(e2e.ratelimits[index].name, limit.name);
    assert.equal(e2e.ratelimits[index].namespace_id, limit.namespace_id);
    assert.ok(e2e.ratelimits[index].simple.limit >= limit.simple.limit * 10,
      `${limit.name} must be relaxed for the suite, which shares one client IP`);
  }
});
