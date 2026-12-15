import { expect, test, type Page } from '@playwright/test';
import { decodePresence, type Counts } from '../net/protocol/presence.ts';

const settle = 15_000;
const root = 'ws://127.0.0.1:8787';

declare global {
  interface Window {
    arcade: {
      open(name: string, path: string, protocol?: string): Promise<void>;
      close(name: string): void;
      frames(name: string): number[][];
      ready(name: string): number;
      send(name: string, bytes: number[]): void;
      attempt(path: string): Promise<number>;
    };
  }
}

async function harness(page: Page) {
  await page.goto('./favicon.svg');
  await page.evaluate(() => {
    const sockets = new Map<string, WebSocket>();
    const frames = new Map<string, number[][]>();
    window.arcade = {
      open(name, path, protocol) {
        const url = path.startsWith('ws') ? path : `ws://127.0.0.1:8787${path}`;
        const socket = protocol === undefined ? new WebSocket(url) : new WebSocket(url, protocol);
        socket.binaryType = 'arraybuffer';
        frames.set(name, []);
        socket.onmessage = ({ data }) => {
          if (typeof data === 'string') return;
          frames.get(name)!.push(Array.from(new Uint8Array(data as ArrayBuffer)));
        };
        sockets.set(name, socket);
        return new Promise((resolve, reject) => {
          socket.onopen = () => resolve();
          socket.onerror = () => reject(new Error(`socket failed: ${url}`));
        });
      },
      close(name) {
        sockets.get(name)?.close();
      },
      frames(name) {
        return frames.get(name) ?? [];
      },
      ready(name) {
        return sockets.get(name)?.readyState ?? 3;
      },
      send(name, bytes) {
        sockets.get(name)?.send(Uint8Array.from(bytes));
      },
      attempt(path) {
        return new Promise(resolve => {
          const socket = new WebSocket(path.startsWith('ws') ? path : `ws://127.0.0.1:8787${path}`);
          socket.onclose = event => resolve(event.code);
          socket.onerror = () => setTimeout(() => resolve(1006), 100);
          setTimeout(() => resolve(101), 5000);
        });
      },
    };
  });
  return {
    open: (name: string, path: string, protocol?: string) =>
      page.evaluate(([name, path, protocol]) => window.arcade.open(name, path, protocol), [name, path, protocol] as const),
    close: (name: string) => page.evaluate(name => window.arcade.close(name), name),
    ready: (name: string) => page.evaluate(name => window.arcade.ready(name), name),
    send: (name: string, bytes: number[]) => page.evaluate(([name, bytes]) => window.arcade.send(name, bytes), [name, bytes] as const),
    ops: async (name: string) => (await page.evaluate(name => window.arcade.frames(name), name)).map(frame => frame[0]),
    latest: async (name: string): Promise<Counts | undefined> => {
      const frames = await page.evaluate(name => window.arcade.frames(name), name);
      return frames.length ? decodePresence(Uint8Array.from(frames.at(-1)!)) : undefined;
    },
  };
}

async function until(latest: (name: string) => Promise<Counts | undefined>, name: string,
  predicate: (counts: Counts) => boolean, label: string) {
  await expect.poll(async () => {
    const counts = await latest(name);
    return counts && predicate(counts) ? 'ok' : JSON.stringify(counts);
  }, { timeout: settle, message: label }).toBe('ok');
}

test.describe('presence counts', () => {
  test('each player counts once per game and the portal is counted separately', { tag: '@presence' }, async ({ page }) => {
    const { open, close, latest } = await harness(page);
    await open('observer', `/presence?id=${crypto.randomUUID()}`);
    const probe = open('probe', `/presence?id=${crypto.randomUUID()}&game=test-grid`);
    await probe;
    await until(latest, 'observer', counts => counts.games['test-grid'] === 1, 'a second visitor is counted');
    await close('probe');
    await until(latest, 'observer', counts => counts.total === 1 && counts.games['test-grid'] === 0,
      'the site holds only this observer');

    await open('first', `/presence?id=${crypto.randomUUID()}&game=test-grid`);
    await until(latest, 'observer', counts => counts.games['test-grid'] === 1, 'the first player is counted');
    await open('second', `/presence?id=${crypto.randomUUID()}&game=test-grid`);
    await until(latest, 'observer', counts => counts.games['test-grid'] === 2 && counts.total === 3,
      'two players on one game plus the observer');

    await close('first');
    await until(latest, 'observer', counts => counts.games['test-grid'] === 1 && counts.total === 2,
      'the closed player is dropped from the game count');
    await close('second');
    await until(latest, 'observer', counts => counts.total === 1 && counts.games['test-grid'] === 0, 'the game empties');
  });

  test('a repeated client id replaces its socket instead of counting twice', { tag: '@presence' }, async ({ page }) => {
    const { open, close, latest } = await harness(page);
    await open('observer', `/presence?id=${crypto.randomUUID()}`);
    const probe = open('probe', `/presence?id=${crypto.randomUUID()}&game=test-grid`);
    await probe;
    await until(latest, 'observer', counts => counts.games['test-grid'] === 1, 'a second visitor is counted');
    await close('probe');
    await until(latest, 'observer', counts => counts.total === 1 && counts.games['test-grid'] === 0,
      'the site holds only this observer');

    const id = crypto.randomUUID();
    await open('first', `/presence?id=${id}&game=test-grid`);
    await until(latest, 'observer', counts => counts.games['test-grid'] === 1, 'the first socket is counted');
    await open('replacement', `/presence?id=${id}&game=test-grid`);
    await until(latest, 'observer', counts => counts.games['test-grid'] === 1 && counts.total === 2,
      'one player per client id, the observer makes two');
    await close('replacement');
    await until(latest, 'observer', counts => counts.total === 1 && counts.games['test-grid'] === 0, 'the game empties');
  });

  test('players in a match are counted through the match shard, not a portal socket', { tag: '@presence' }, async ({ page }) => {
    const { open, close, latest } = await harness(page);
    await open('observer', `/presence?id=${crypto.randomUUID()}`);
    const probe = open('probe', `/presence?id=${crypto.randomUUID()}&game=test-grid`);
    await probe;
    await until(latest, 'observer', counts => counts.games['test-grid'] === 1, 'a second visitor is counted');
    await close('probe');
    await until(latest, 'observer', counts => counts.total === 1 && counts.games['test-grid'] === 0,
      'the site holds only this observer');

    await open('host', '/party/test-rally');
    const code = await page.evaluate(async () => {
      const frames = window.arcade.frames('host');
      const deadline = Date.now() + 5000;
      while (!frames.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 25));
      return new TextDecoder().decode(Uint8Array.from(frames[0].slice(1)));
    });
    await open('guest', `/party/test-rally/${code}`);
    await page.evaluate(async () => {
      const start = async (name: string) => {
        const frames = window.arcade.frames(name);
        const deadline = Date.now() + 5000;
        while (!frames.some(frame => frame[0] === 2) && Date.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        const ticket = new TextDecoder().decode(Uint8Array.from(frames.find(frame => frame[0] === 2)!.slice(1)));
        window.arcade.close(name);
        const [region, index] = ticket.split('.');
        await window.arcade.open(`match-${name}`, `ws://127.0.0.1:8787/match/${region}/${index}`, ticket);
      };
      await start('host');
      await start('guest');
    });
    await until(latest, 'observer', counts => counts.total === 3 && counts.games['test-rally'] === 2,
      'two players in a match are counted once each');

    await close('match-guest');
    await until(latest, 'observer', counts => counts.total === 2 && counts.games['test-rally'] === 1,
      'a player who dropped is not counted');
    await close('match-host');
    await until(latest, 'observer', counts => counts.total === 1 && counts.games['test-rally'] === 0, 'the match empties');
  });

  test('a client that floods its match loses its socket, not the match', { tag: '@presence' }, async ({ page }) => {
    const { open, ready, send, ops } = await harness(page);
    await open('host', '/party/test-rally');
    const code = await page.evaluate(async () => {
      const frames = window.arcade.frames('host');
      const deadline = Date.now() + 5000;
      while (!frames.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 25));
      return new TextDecoder().decode(Uint8Array.from(frames[0].slice(1)));
    });
    await open('guest', `/party/test-rally/${code}`);
    await page.evaluate(async () => {
      const start = async (name: string) => {
        const frames = window.arcade.frames(name);
        const deadline = Date.now() + 5000;
        while (!frames.some(frame => frame[0] === 2) && Date.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        const ticket = new TextDecoder().decode(Uint8Array.from(frames.find(frame => frame[0] === 2)!.slice(1)));
        const [region, index] = ticket.split('.');
        await window.arcade.open(`match-${name}`, `ws://127.0.0.1:8787/match/${region}/${index}`, ticket);
      };
      await start('host');
      await start('guest');
    });
    await expect.poll(() => ops('match-guest')).toContain(4);
    // Op.Sync for round one is a valid, cheap frame; 200 of them overshoot the
    // per-player message budget by an order of magnitude.
    for (let burst = 0; burst < 20; burst++) {
      for (let i = 0; i < 10; i++) await send('match-host', [11, 1]);
    }
    await expect.poll(() => ready('match-host'), { timeout: 5000 }).toBe(3);
    await expect.poll(() => ops('match-guest'), { timeout: 5000 }).toContain(15);
    expect(await ops('match-guest')).not.toContain(16);
  });

  test('the presence socket refuses malformed ids, unknown games and extra parameters', { tag: '@presence' }, async ({ page }) => {
    const { open } = await harness(page);
    await open('observer', `/presence?id=${crypto.randomUUID()}`);
    const id = crypto.randomUUID();
    for (const url of [
      `${root}/presence?id=not-a-uuid`,
      `${root}/presence?id=${id}&game=no-such-game`,
      `${root}/presence?id=${id}&game=test-grid&extra=1`,
      `${root}/presence?game=test-grid`,
    ]) {
      const code = await page.evaluate(url => window.arcade.attempt(url), url);
      expect(code, url).not.toBe(101);
    }
  });
});
