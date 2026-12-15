import { expect, test } from '@playwright/test';
import { decodePresence } from '../net/protocol/presence.ts';

test('the cached presence feed and hibernated socket work from the Pages origin', async ({ page, request }) => {
  await page.goto('./');
  // A page can only read safelisted response headers, so the CORS headers are
  // checked on the wire; the fetch below proves the browser accepts the reply.
  for (const attempt of [1, 2]) {
    const feed = await request.get('http://127.0.0.1:8787/presence', { headers: { Origin: 'http://127.0.0.1:4173' } });
    expect(feed.headers()['access-control-allow-origin'], `attempt ${attempt}`).toBe('http://127.0.0.1:4173');
    expect(feed.headers()['cache-control']).toContain('max-age=10');
  }
  const data = await page.evaluate(async () => {
    const http = await fetch('http://127.0.0.1:8787/presence');
    const cache = http.headers.get('cache-control');
    const id = crypto.randomUUID();
    const socket = new WebSocket(`ws://127.0.0.1:8787/presence?id=${id}&game=test-grid`);
    socket.binaryType = 'arraybuffer';
    socket.onopen = () => socket.send('ping');
    const packets = await new Promise<number[][]>((resolve, reject) => {
      const updates: number[][] = [];
      let pong = false;
      const timer = setTimeout(() => reject(new Error('Missing presence frame')), 15000);
      socket.onerror = () => reject(new Error('Presence connection failed'));
      socket.onmessage = ({ data }) => {
        if (data === 'pong') pong = true;
        else updates.push(Array.from(new Uint8Array(data)));
        if (pong && updates.length) {
          clearTimeout(timer);
          resolve(updates);
        }
      };
    });
    socket.close();
    return { cache, packets };
  });
  expect(data.cache).toContain('max-age=10');
  const counts = decodePresence(Uint8Array.from(data.packets.at(-1)!));
  expect(counts.games['test-grid']).toBeGreaterThan(0);
  expect(counts.total).toBeGreaterThanOrEqual(counts.games['test-grid']);
});

test('an unreturned disconnect pauses play for the 15 second grace window', async ({ page }) => {
  await page.goto('./');
  const elapsed = await page.evaluate(async () => {
    const root = 'ws://127.0.0.1:8787';
    const lobby = `${root}/party/test-rally`;
    function next(ws: WebSocket) {
      ws.binaryType = 'arraybuffer';
      return new Promise<Uint8Array>((resolve, reject) => {
        ws.onmessage = event => resolve(new Uint8Array(event.data));
        ws.onerror = () => reject(new Error('Socket failed'));
      });
    }
    const text = (packet: Uint8Array) => new TextDecoder().decode(packet.subarray(1));
    const host = new WebSocket(lobby);
    const code = text(await next(host));
    const guest = new WebSocket(`${lobby}/${code}`);
    const sockets = await Promise.all([host, guest].map(async ws => {
      const ticket = text(await next(ws));
      const [region, index] = ticket.split('.');
      const match = new WebSocket(`${root}/match/${region}/${index}`, ticket);
      await next(match);
      return match;
    }));
    const start = performance.now();
    sockets[1].close();
    const ops = [];
    while (true) {
      const [op] = await next(sockets[0]);
      ops.push(op);
      if (op === 16) break;
    }
    return { ops, ms: performance.now() - start };
  });
  expect(elapsed.ops).toContain(15);
  expect(elapsed.ms).toBeGreaterThanOrEqual(14900);
  expect(elapsed.ms).toBeLessThan(20000);
});
