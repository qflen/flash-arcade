import { expect, test, type Page } from '@playwright/test';
import type { Phase, Status } from '../net/client/types.ts';
import type { State } from '../games/volt-and-moss/sim/index.ts';
import { multiplayer } from './multiplayer.ts';

declare global {
  interface Window {
    volt: { status: Status; phases: Phase[]; frames: number; state: State; screen: string; active: number };
  }
}

const read = (page: Page) => page.evaluate(() => window.volt);
const screen = (page: Page, name: string) => page.waitForFunction(n => window.volt?.screen === n, name);

async function firstLevel(page: Page) {
  await screen(page, 'levels');
  await page.keyboard.press('Enter');
}

async function runLane(page: Page, seat: 0 | 1, move: string, jump: string) {
  await page.keyboard.down(move);
  await page.waitForFunction(i => window.volt.state.heroes[i].x >= 510, seat);
  await page.keyboard.down(jump);
  await page.waitForFunction(i => window.volt.state.heroes[i].x >= 846, seat);
  await page.keyboard.up(move);
  await page.keyboard.up(jump);
}

test('solo swaps, clears, records ranks and unlocks the next breaker after reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('games/volt-and-moss/?mode=solo');
  await screen(page, 'play');
  await runLane(page, 0, 'KeyD', 'KeyW');
  await page.keyboard.press('Space');
  await runLane(page, 1, 'ArrowRight', 'ArrowUp');
  await screen(page, 'results');
  expect((await read(page)).state.heroes.map(h => h.gems)).toEqual([7, 7]);
  await page.reload();
  await screen(page, 'play');
  expect((await read(page)).state.level).toBe(1);
  expect(errors).toEqual([]);
});

test('title, instructions, and independent shared-keyboard controls', async ({ page }) => {
  await page.goto('games/volt-and-moss/');
  await screen(page, 'title');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await screen(page, 'help');
  await page.keyboard.press('Escape');
  await screen(page, 'title');
  await page.keyboard.press('Enter');
  await screen(page, 'mode');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await firstLevel(page);
  await screen(page, 'play');
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => window.volt.state.heroes[0].x > 102 && window.volt.state.heroes[1].y < 490);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('Escape');
  await screen(page, 'menu');
  await page.keyboard.press('Enter');
  await screen(page, 'play');
});

multiplayer({
  slug: 'volt-and-moss',
  read,
  async play(volt, moss) {
    const pages = [volt, moss];
    if (new URL(volt.url()).searchParams.get('mode') === 'party') await firstLevel(volt);
    await Promise.all(pages.map(async page => {
      await screen(page, 'play');
      await page.keyboard.down('ArrowRight');
      await page.waitForFunction(() => window.volt.state.heroes.every(h => h.x > 150));
      await page.keyboard.up('ArrowRight');
    }));
    return 'won';
  },
  async finish(p1, p2) {
    await Promise.all([p1, p2].map(async (page, i) => {
      await runLane(page, i ? 1 : 0, 'ArrowRight', 'ArrowUp');
      await screen(page, 'results');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
    }));
  },
  async action(page, name) {
    if (name === 'leave') {
      await page.keyboard.press('Escape');
      await screen(page, 'menu');
      for (let j = 0; j < 3; j++) await page.keyboard.press('ArrowDown');
    } else if (name === 'forfeit') {
      await firstLevel(page);
      await screen(page, 'play');
      await page.keyboard.press('Escape');
      await screen(page, 'menu');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
    } else await screen(page, 'lobby');
    await page.keyboard.press('Enter');
  },
});
