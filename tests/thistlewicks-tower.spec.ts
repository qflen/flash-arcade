import { expect, test, type Page } from '@playwright/test';
import { openGame, type GameHandle } from './helpers';

const SLUG = 'thistlewicks-tower';

interface Spot {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Clicks the visible part of hotspot `id` (skipping areas covered by hotspots drawn on top). */
async function click(page: Page, game: GameHandle, id: string): Promise<void> {
  const before = await game.state();
  const spots = before.hotspots as Spot[];
  const index = spots.findIndex((s) => s.id === id);
  expect(index, `hotspot ${id} in ${before.state}/${String(before.view)}`).toBeGreaterThanOrEqual(0);
  const target = spots[index];
  const topmost = (x: number, y: number) => {
    for (let i = spots.length - 1; i >= 0; i--) {
      const s = spots[i];
      if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return s.id;
    }
    return null;
  };
  const candidates: Array<[number, number]> = [[0.5, 0.5]];
  for (let fy = 0.1; fy < 1; fy += 0.2) for (let fx = 0.1; fx < 1; fx += 0.2) candidates.push([fx, fy]);
  const pick = candidates.map(([fx, fy]) => [target.x + target.w * fx, target.y + target.h * fy]).find(([x, y]) => topmost(x, y) === id);
  expect(pick, `a visible point on ${id}`).toBeTruthy();
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + (pick![0] * box.width) / 960, box.y + (pick![1] * box.height) / 600);
  await game.waitForState((s) => (s.actions as number) > (before.actions as number));
}

async function clicks(page: Page, game: GameHandle, ids: string[]): Promise<void> {
  for (const id of ids) await click(page, game, id);
}

const times = (id: string, n: number) => Array<string>(n).fill(id);

test('title screen shows on load and Enter starts the first room', async ({ page }) => {
  const game = await openGame(page, SLUG);
  expect((await game.state()).state).toBe('title');
  await page.waitForTimeout(600);
  await game.screenshot(`${SLUG}-title`);
  await game.press('Enter');
  await game.waitForState((s) => s.state === 'story' && s.level === 1);
  await game.press('Enter');
  await game.waitForState((s) => s.state === 'playing');
  // keyboard: focus the first hotspot (the window) and inspect it
  await game.press('ArrowRight');
  await game.press('Enter');
  await game.waitForState((s) => typeof s.message === 'string' && s.message.includes('bars'));
  game.expectNoErrors();
});

test('full solve: all three rooms, combining items, progress saved per room', async ({ page }) => {
  test.setTimeout(120_000);
  const game = await openGame(page, SLUG);
  await click(page, game, 'new');
  await click(page, game, 'begin');
  await game.waitForState((s) => s.state === 'playing' && s.level === 1);

  // Room 1: The Workshop
  await clicks(page, game, ['note', 'board', 'clock']);
  expect((await game.state()).view).toBe('clockface');
  await clicks(page, game, times('hour-down', 6));
  await game.waitForState((s) => (s.inventory as string[]).includes('magnet'));
  await clicks(page, game, ['back', 'spool', 'inv:magnet', 'inv:spool']);
  await game.waitForState((s) => (s.inventory as string[]).includes('magnet-string'));
  await clicks(page, game, ['inv:magnet-string', 'grate']);
  await game.waitForState((s) => (s.inventory as string[]).includes('iron-key'));
  const mid = await game.state();
  expect(mid.score).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await game.screenshot(SLUG);
  await clicks(page, game, ['inv:iron-key', 'door']);
  await game.waitForState((s) => s.state === 'roomDone');
  const saved1 = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), `flash-arcade:${SLUG}`))!);
  expect(saved1.data.unlocked).toBe(2);

  // Room 2: The Parlour
  await click(page, game, 'next');
  await game.waitForState((s) => s.state === 'story' && s.level === 2);
  await click(page, game, 'begin');
  await clicks(page, game, ['alcove', 'coat', 'candle', 'inv:candle', 'inv:matches']);
  await game.waitForState((s) => (s.inventory as string[]).includes('lit-candle'));
  await clicks(page, game, ['inv:lit-candle', 'alcove']);
  await game.waitForState((s) => s.view === 'mural');
  await page.waitForTimeout(500);
  await game.screenshot(`${SLUG}-mural`);
  await clicks(page, game, ['back', 'doorlock', 'dial0', 'dial1', 'dial1']);
  await game.waitForState((s) => (s.flags as Record<string, boolean>).dials === true);
  await clicks(page, game, ['back', 'door', 'poker', 'inv:poker', 'ashes', 'inv:handle', 'door']);
  await game.waitForState((s) => s.state === 'roomDone');

  // Room 3: The Star Room
  await click(page, game, 'next');
  await game.waitForState((s) => s.state === 'story' && s.level === 3);
  await click(page, game, 'begin');
  await clicks(page, game, ['clocks', 'back', 'box', ...times('wheel0', 2), ...times('wheel1', 7), ...times('wheel2', 4), ...times('wheel3', 9)]);
  await game.waitForState((s) => (s.inventory as string[]).includes('sooty-lens'));
  await clicks(page, game, ['back', 'inv:sooty-lens', 'telescope', 'drawers', 'inv:sooty-lens', 'inv:cloth']);
  await game.waitForState((s) => (s.inventory as string[]).includes('clear-lens'));
  await clicks(page, game, ['inv:clear-lens', 'telescope', 'telescope']);
  await game.waitForState((s) => s.view === 'scope');
  await page.waitForTimeout(500);
  await game.screenshot(`${SLUG}-telescope`);
  await clicks(page, game, ['back', 'rope-red', 'rope-green']);
  const won = await game.waitForState((s) => s.state === 'won');
  expect(won.level).toBe(3);
  expect(won.score).toBeGreaterThanOrEqual(2000);
  await page.waitForTimeout(400);
  await game.screenshot(`${SLUG}-won`);
  const saved = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), `flash-arcade:${SLUG}`))!);
  expect(saved.data).toMatchObject({ unlocked: 3, cleared: true, best: won.score });

  // back on the title, progress offers every room
  await click(page, game, 'again');
  const title = await game.waitForState((s) => s.state === 'title');
  expect((title.hotspots as Spot[]).map((s) => s.id)).toEqual(['new', 'continue', 'room-1', 'room-2', 'room-3']);
  game.expectNoErrors();
});

test('a saved room can be resumed after a reload, and hints point the way', async ({ page }) => {
  const game = await openGame(page, SLUG);
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 1, data: { unlocked: 2, roomScore: [0, 950, 0], cleared: false, best: 0 } })), `flash-arcade:${SLUG}`);
  await page.reload();
  await page.waitForFunction((s) => window.__arcade?.slug === s, SLUG);
  await click(page, game, 'continue');
  const story = await game.waitForState((s) => s.state === 'story');
  expect(story).toMatchObject({ level: 2, score: 950 });
  await click(page, game, 'begin');
  await click(page, game, 'hint');
  const hinted = await game.state();
  expect(hinted.message).toContain('candle');
  expect(hinted.hintsUsed).toBe(1);
  game.expectNoErrors();
});
