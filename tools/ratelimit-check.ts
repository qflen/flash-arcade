import { WebSocket } from 'ws';

const target = process.argv[2] ?? 'http://127.0.0.1:8787';
const lobby = `${target.replace(/^http/, 'ws')}/party/test-grid`;
// The router refuses a socket upgrade with no Origin header, so a check has to
// carry one. Any allowed origin works; the limiter keys on CF-Connecting-IP.
const origin = process.argv[3] ?? (target.startsWith('https://') ? target : 'http://127.0.0.1:4173');

function once(): Promise<boolean> {
  return new Promise(resolve => {
    const socket = new WebSocket(lobby, { origin });
    socket.on('message', () => {
      socket.close();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
    setTimeout(() => {
      socket.terminate();
      resolve(false);
    }, 4000);
  });
}

const results: boolean[] = [];
for (let i = 0; i < 24; i++) results.push(await once());
const upgrades = results.filter(Boolean).length;
const refused = results.length - upgrades;
console.log(JSON.stringify({ target, attempts: results.length, upgrades, refused }));

if (!refused) {
  console.error('No request was limited: the ROOMS rate limit is not active on this target.');
  process.exit(1);
}
