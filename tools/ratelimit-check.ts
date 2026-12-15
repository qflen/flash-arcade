import { WebSocket } from 'ws';

const target = process.argv[2] ?? 'http://127.0.0.1:8787';
const slug = process.argv[3] ?? 'volt-and-moss';
const attempts = 24;
// The router refuses a socket upgrade with no Origin header, so a check has to
// carry one. Any allowed origin works; the limiter keys on CF-Connecting-IP.
const origin = process.argv[4] ?? (target.startsWith('https://') ? target : 'http://127.0.0.1:4173');
const lobby = `${target.replace(/^http/, 'ws')}/party/${slug}`;

type Outcome = 'upgrade' | 'limited' | string;

function once(): Promise<Outcome> {
  return new Promise(resolve => {
    let settled = false;
    const finish = (outcome: Outcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };
    const socket = new WebSocket(lobby, { origin });
    socket.on('message', () => {
      socket.close();
      finish('upgrade');
    });
    socket.on('unexpected-response', (_request, response) => {
      finish(response.statusCode === 429 ? 'limited' : `HTTP ${response.statusCode}`);
    });
    socket.on('error', error => finish(`error: ${error.message}`));
    setTimeout(() => {
      socket.terminate();
      finish('timeout');
    }, 4000);
  });
}

const outcomes: Outcome[] = [];
for (let i = 0; i < attempts; i++) outcomes.push(await once());
const count = (outcome: Outcome) => outcomes.filter(value => value === outcome).length;
const upgrades = count('upgrade');
const limited = count('limited');
const others = outcomes.filter(outcome => outcome !== 'upgrade' && outcome !== 'limited');

console.log(JSON.stringify({ target, slug, attempts, upgrades, limited, others: [...new Set(others)] }));

if (others.length) {
  console.error(`Not a rate limit: ${[...new Set(others)].join(', ')}. Check the slug, the origin and that the Worker is reachable.`);
  process.exit(1);
}
if (!limited) {
  console.error('No request was limited: the ROOMS rate limit is not active on this target.');
  process.exit(1);
}
if (!upgrades) {
  console.error('No upgrade was admitted: the limiter is rejecting everything, so nothing was proven.');
  process.exit(1);
}
