import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';
import type { Phase, Status } from '../net/client/types.ts';
import type { Result } from '../net/protocol/game.ts';
import { Op } from '../net/protocol/wire.ts';

interface Driver {
  slug: string;
  roundTimeout?: number;
  acceptInvite?(guest: Page): Promise<void>;
  finish?(p1: Page, p2: Page): Promise<void>;
  read(page: Page): Promise<{ status: Status; phases: Phase[]; frames: number }>;
  play(p1: Page, p2: Page): Promise<Result>;
  action(page: Page, action: 'rematch' | 'forfeit' | 'leave'): Promise<void>;
}

async function impair(page: Page, pair: { ended: boolean }) {
  const stats = { connections: 0, upstream: 0, downstream: 0, retransmits: 0 };
  let disconnect: () => Promise<void>;
  let sequence = 0;
  await page.routeWebSocket(url => url.port === '8787' && /^\/(party|quickplay|match)\//.test(url.pathname), ws => {
    const server = ws.connectToServer();
    const match = new URL(ws.url()).pathname.startsWith('/match/');
    const closed = new Set<WebSocketRoute>();
    if (match) {
      stats.connections++;
      disconnect = async () => {
        closed.add(ws);
        closed.add(server);
        await Promise.all([ws.close({ code: 1000 }), server.close({ code: 1000 })]);
      };
    }
    function pipe(from: WebSocketRoute, to: WebSocketRoute, direction: 'upstream' | 'downstream') {
      let queue = Promise.resolve();
      from.onMessage(data => {
        const lost = match && ++sequence % 50 === 9;
        const deadline = performance.now() + 45 + Math.random() * 30 + (lost ? 120 : 0);
        queue = queue.then(async () => {
          const wait = deadline - performance.now();
          if (wait > 0) await delay(wait);
          if (closed.has(to)) return;
          const upstream = match && direction === 'upstream';
          if (upstream && pair.ended) return;
          to.send(data);
          if (upstream && typeof data !== 'string' && data[0] === Op.Leave) pair.ended = true;
          if (match) stats[direction]++;
          if (lost) stats.retransmits++;
        });
      });
      from.onClose(async (code, reason) => {
        closed.add(from);
        await queue;
        if (!closed.has(to)) await to.close({ code, reason });
      });
    }
    pipe(ws, server, 'upstream');
    pipe(server, ws, 'downstream');
  });
  return { stats, disconnect: () => disconnect() };
}


declare global {
  interface Window {
    __fps?: { at: number[]; running: boolean };
  }
}

const fpsWindow = 3000;
const worstSlice = 250;

// Frame cadence is sampled by the page itself: one call installs the collector and
// one reads it back, so a slow evaluate cannot stretch or shorten the window.
function startFrames(page: Page) {
  return page.evaluate(() => {
    const probe = { at: [] as number[], running: true };
    window.__fps = probe;
    const step = (now: number) => {
      if (!probe.running) return;
      probe.at.push(now);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

async function readFrames(page: Page) {
  const sample = await page.evaluate(() => {
    const probe = window.__fps;
    if (probe) probe.running = false;
    return probe?.at ?? [];
  });
  const span = sample.length > 1 ? sample.at(-1)! - sample[0] : 0;
  let worst = Infinity;
  for (let i = 0; i < sample.length; i++) {
    let j = i;
    while (j + 1 < sample.length && sample[j + 1] - sample[i] <= worstSlice) j++;
    if (j > i && sample[j] - sample[i] > 0) worst = Math.min(worst, (j - i) * 1000 / (sample[j] - sample[i]));
  }
  return {
    frames: sample.length,
    span,
    fps: span > 0 ? (sample.length - 1) * 1000 / span : 0,
    worstFps: Number.isFinite(worst) ? worst : null,
  };
}

export function multiplayer({ slug, read, play, action, acceptInvite, finish, roundTimeout = 20_000 }: Driver) {
  async function status(page: Page, expected: Status, timeout = 5000) {
    await expect.poll(async () => (await read(page))?.status, { timeout }).toMatchObject({ ...expected });
  }

  for (const mode of ['party', 'quickplay'] as const) {
    // Both modes run in the serial project: two quickplay clients for one game
    // pair in the shared matchmaker, which would otherwise break the queued
    // warm-up tests the game suites run in the parallel phase.
    const tag = mode === 'party' ? '@perf' : '@alone';
    test(`${slug}: ${mode} under jitter and loss`, { tag }, async ({ browser, baseURL }, info) => {
      test.setTimeout(roundTimeout + 30_000);
      const pages = await Promise.all([browser.newPage({ baseURL }), browser.newPage({ baseURL })]);
      const [host, guest] = pages;
      const errors: string[] = [];
      try {
        const pair = { ended: false };
        const links = await Promise.all(pages.map(async page => {
          page.on('pageerror', error => errors.push(error.message));
          page.on('console', message => {
            if (message.type() === 'error') errors.push(message.text());
          });
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
          return impair(page, pair);
        }));
        const url = `games/${slug}/?mode=${mode}`;
        await host.goto(url);
        if (mode === 'party') {
          await status(host, { phase: 'hosting' });
          const invite = new URL((await read(host)).status.link!);
          expect(invite.origin + invite.pathname).toBe(new URL(`games/${slug}/`, baseURL).href);
          expect(invite.searchParams.get('room')).toMatch(/^[A-Z0-9]{6}$/);
          await guest.goto(invite.href);
          await acceptInvite?.(guest);
        } else {
          await status(host, { phase: 'searching' });
          await guest.goto(url);
        }
        await Promise.all(pages.map(page => status(page, { phase: 'playing' })));
        const seats = await Promise.all(pages.map(async page => (await read(page)).status.seat));
        expect([...seats].sort()).toEqual([0, 1]);
        const [p1, p2] = seats[0] === 0 ? pages : [guest, host];

        if (mode === 'party') {
          const result = await play(p1, p2);
          const drawn = await Promise.all(pages.map(async page => (await read(page)).frames));
          await Promise.all(pages.map(startFrames));
          await delay(fpsWindow);
          const sample = await Promise.all(pages.map(readFrames));
          const painted = await Promise.all(pages.map(async page => (await read(page)).frames));
          const fps = sample.map(s => Math.round(s.fps * 10) / 10);
          const worst = sample.map(s => s.worstFps && Math.round(s.worstFps * 10) / 10);
          const renders = painted.map((frames, i) => frames - drawn[i]);
          console.log(`fps ${slug} ${JSON.stringify({ fps, worst250: worst, frames: sample.map(s => s.frames), renders })}`);
          await info.attach('fps-4x', { body: JSON.stringify(sample), contentType: 'application/json' });
          expect(Math.min(...fps)).toBeGreaterThan(55);
          // The cadence above is the browser's, so it survives a game that stops
          // drawing: require a gameplay render behind close to every presented frame.
          expect(Math.min(...renders.map((renders, i) => renders / sample[i].frames))).toBeGreaterThan(0.8);
          await info.attach('gameplay', { body: await p1.screenshot(), contentType: 'image/png' });
          await finish?.(p1, p2);
          await Promise.all(pages.map(page => status(page, { phase: 'finished', result }, roundTimeout)));
          for (const { stats } of links) expect(stats.retransmits).toBeGreaterThan(0);
          await action(p1, 'rematch');
          await status(p1, { phase: 'finished', voted: true });
          await status(p2, { phase: 'finished', opponentVoted: true });
          await action(p2, 'rematch');
          await status(p1, { phase: 'playing', seat: 1 });
          await status(p2, { phase: 'playing', seat: 0 });
          await delay(300);
          await action(p1, 'forfeit');
          await Promise.all(pages.map(page => status(page, { phase: 'finished', result: 'forfeit', forfeitedBy: 1 })));
        } else {
          await links[0].disconnect();
          await expect.poll(async () => (await read(host)).phases).toContain('reconnecting');
          await expect.poll(async () => (await read(guest)).phases).toContain('opponent-disconnected');
          await status(p1, { phase: 'playing', seat: 0 });
          await status(p2, { phase: 'playing', seat: 1 });
          expect(links[0].stats.connections).toBeGreaterThan(1);
          await play(p1, p2);
          await action(guest, 'leave');
          await status(host, { phase: 'opponent-left' });
        }
        for (const { stats } of links) {
          expect(stats.upstream).toBeGreaterThan(0);
          expect(stats.downstream).toBeGreaterThan(0);
        }
        await info.attach('traffic', { body: JSON.stringify(links.map(link => link.stats)), contentType: 'application/json' });
      } finally {
        // Best effort: a page whose context Playwright already disposed during
        // teardown throws Target.disposeBrowserContext, and that error would
        // replace the real failure in the report.
        await Promise.allSettled(pages.map(page => page.close().catch(() => undefined)));
      }
      expect(errors).toEqual([]);
    });
  }
}
