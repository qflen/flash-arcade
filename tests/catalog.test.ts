import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { launchFrom } from '../net/client/game.ts';
import { serverCatalog, slugs } from '../tools/catalog.ts';

test('game discovery is stable, server-only and requires complete entries', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'arcade-'));
  t.after(() => rmSync(cwd, { recursive: true }));
  function add(slug: string, files: string[]) {
    const dir = join(cwd, 'games', slug);
    mkdirSync(dir, { recursive: true });
    for (const file of files) writeFileSync(join(dir, file), '');
  }
  add('unfinished', ['client.ts']);
  assert.deepEqual(slugs(cwd), []);
  add('z', ['manifest.ts']);
  assert.throws(() => slugs(cwd), /Missing games\/z\/client/);
  add('z', ['client.ts']);
  add('a-2', ['manifest.ts', 'client.ts']);
  assert.deepEqual(slugs(cwd), ['a-2', 'z']);
  const source = serverCatalog(slugs(cwd));
  assert.match(source, /games\/a-2\/manifest/);
  assert.doesNotMatch(source, /client|unfinished/);
  add('Bad Name', ['manifest.ts', 'client.ts']);
  assert.throws(() => slugs(cwd), /kebab-case/);
});

test('party invites override the mode; unsupported launches go to the title', () => {
  const launch = (query: string) => launchFrom(new URLSearchParams(query));
  assert.deepEqual(launch('mode=solo&room=ABC234'), { mode: 'join', room: 'ABC234' });
  for (const mode of ['solo', 'quickplay', 'party']) {
    assert.deepEqual(launch(`mode=${mode}`), { mode });
  }
  assert.deepEqual(launch('mode=other'), { mode: 'title' });
});
