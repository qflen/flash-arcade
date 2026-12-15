import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const base = JSON.parse(readFileSync('server/wrangler.jsonc', 'utf8'));
const test = process.argv.includes('--test');
const root = `server/.wrangler/${test ? 'cutover' : 'live'}`;
const gateway = 'flash-arcade-gateway';
const match = (color: string) => `flash-arcade-match-${color}`;
const stable = base.durable_objects.bindings.filter((b: { name: string }) => b.name !== 'MATCHES');

mkdirSync(root, { recursive: true });
function write(file: string, config: object) {
  writeFileSync(`${root}/${file}.json`, JSON.stringify({
    compatibility_date: base.compatibility_date, ...config,
  }, null, 2), { mode: 0o600 });
}

const router = {
  name: gateway, main: '../../gateway.ts', workers_dev: !test, ratelimits: base.ratelimits,
  migrations: [{ tag: 'v1', new_sqlite_classes: stable.map((b: { class_name: string }) => b.class_name) }],
};
if (test) writeFileSync(`${root}/.dev.vars`, `ROLLOUT_TOKEN=${crypto.randomUUID()}\n`, { mode: 0o600 });
else write('bootstrap', { ...router, workers_dev: false, durable_objects: { bindings: stable } });
write('gateway', {
  ...router,
  vars: test ? { DEV: 'true', TEST_DRAIN_SECONDS: '40' } : {},
  durable_objects: { bindings: [
    ...stable,
    { name: 'MATCHES', class_name: 'MatchShard', script_name: match('blue') },
    { name: 'GREEN', class_name: 'MatchShard', script_name: match('green') },
  ] },
});
for (const color of ['blue', 'green']) {
  write(color, {
    name: match(color), main: '../../backend.ts', workers_dev: false, preview_urls: false,
    vars: { COLOR: color },
    durable_objects: { bindings: [
      { name: 'MATCHES', class_name: 'MatchShard' },
      { name: 'PRESENCE_HUB', class_name: 'PresenceHub', script_name: gateway },
    ] },
    migrations: [{ tag: 'v1', new_sqlite_classes: ['MatchShard'] }],
  });
}
