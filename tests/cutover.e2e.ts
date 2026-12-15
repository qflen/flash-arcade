import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Status } from '../net/client/types.ts';
import { Op } from '../net/protocol/wire.ts';

const worker = 'http://127.0.0.1:8792';
const token = readFileSync('server/.wrangler/cutover/.dev.vars', 'utf8').trim().split('=')[1];

function control(action: string) {
  return fetch(`${worker}/_rollout/${action}`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` },
  });
}

declare global {
  interface Window {
    liveMatch?: WebSocket;
    assignments: string[];
  }
}

function status(page: Page) {
  return page.evaluate(() => window.volt?.status ??
    document.querySelector<HTMLCanvasElement & { pitch?: { status: Status } }>('.stage canvas')?.pitch?.status);
}

test('cutover keeps both games live, routes pending parties and fences old rematches', async ({ browser, baseURL }, info) => {
  const errors: string[] = [];
  const pages = await Promise.all(Array.from({ length: 6 }, () => browser.newPage({ baseURL })));
  const [a, b, c, d, host, guest] = pages;
  try {
    await Promise.all(pages.map(async page => {
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      await page.addInitScript(() => {
        window.assignments = [];
        window.WebSocket = class extends WebSocket {
          constructor(url: URL | string, protocols?: string | string[]) {
            super(url, protocols);
            if (!new URL(url).pathname.startsWith('/match/')) return;
            window.liveMatch = this;
            this.addEventListener('open', () => window.assignments.push(this.protocol.split('.')[4]));
          }
        };
      });
    }));
    expect((await fetch(`${worker}/_rollout/green`, { method: 'POST' })).status).toBe(403);
    expect(await (await control('status')).json()).toMatchObject({ active: 'blue' });
    await Promise.all([a, b, c, d].map((page, i) =>
      page.goto(`games/${i < 2 ? 'volt-and-moss' : 'puffball-pitch'}/?mode=quickplay`)));
    for (const page of [a, b, c, d]) {
      await expect.poll(() => status(page)).toMatchObject({ phase: 'playing' });
      expect(await page.evaluate(() => window.assignments)).toEqual(['blue']);
    }
    await host.goto('games/puffball-pitch/?mode=party');
    await expect.poll(() => status(host)).toMatchObject({ phase: 'hosting' });
    const link = (await status(host))!.link!;
    expect(await (await control('green')).json()).toMatchObject({ active: 'green' });
    expect((await control('blue')).status).toBe(409);
    await guest.goto(link);
    await guest.getByRole('button', { name: 'Join party' }).click();
    for (const page of [host, guest]) {
      await expect.poll(() => status(page)).toMatchObject({ phase: 'playing' });
      expect(await page.evaluate(() => window.assignments)).toEqual(['green']);
    }
    for (const page of [a, b, c, d]) {
      await expect(page.locator('.restart')).toContainText('Server restarting in', { timeout: 12_000 });
    }
    await info.attach('drain', { body: await c.screenshot(), contentType: 'image/png' });
    const seat = (await status(a))!.seat;
    await a.evaluate(() => window.liveMatch!.close());
    await expect.poll(() => a.evaluate(() => window.assignments)).toEqual(['blue', 'blue']);
    await expect.poll(() => status(a)).toMatchObject({ phase: 'playing', seat });
    await b.evaluate(op => window.liveMatch!.send(Uint8Array.of(op, 1)), Op.Leave);
    await expect.poll(() => status(a)).toMatchObject({ phase: 'opponent-left' });
    const departed = (await status(a))!;
    expect(departed.restartAt).toBeGreaterThan(Date.now());
    expect(departed.restarted).toBeUndefined();
    await c.evaluate(op => window.liveMatch!.send(Uint8Array.of(op, 1)), Op.Forfeit);
    for (const page of [c, d]) {
      await expect.poll(() => status(page)).toMatchObject({ phase: 'finished', result: 'forfeit' });
      await page.evaluate(op => window.liveMatch!.send(Uint8Array.of(op, 1)), Op.Vote);
    }
    const deadline = (await status(a))!.restartAt!;
    await expect(a.locator('.restart strong'))
      .toHaveText('Server restarted', { timeout: deadline - Date.now() + 15_000 });
    for (const page of [c, d]) {
      await expect.poll(() => status(page)).toMatchObject({ phase: 'error', reason: 'Server restarted. Start a new match.' });
    }
    expect(await c.evaluate(() =>
      document.querySelector<HTMLCanvasElement & { pitch: { phases: string[] } }>('.stage canvas')!
        .pitch.phases.filter(phase => phase === 'playing').length)).toBe(1);
    for (const page of [host, guest]) {
      expect(await status(page)).toMatchObject({ phase: 'playing' });
      await expect(page.locator('.restart')).toHaveCount(0);
    }
    await a.getByRole('link', { name: 'Back to game menu' }).click();
    await expect(a).toHaveURL(`${baseURL}games/volt-and-moss/`);
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(pages.map(page => page.close()));
  }
});
