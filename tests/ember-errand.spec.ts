import { expect, test, type Page } from '@playwright/test';
import { openGame, type GameHandle } from './helpers';
import { LEVELS } from '../games/ember-errand/levels';
import { simulate, type Move } from '../games/ember-errand/physics';

const SLUG = 'ember-errand';

test('every level has a replayable winning solution', () => {
  expect(LEVELS).toHaveLength(25);
  for (const [i, level] of LEVELS.entries()) {
    const world = simulate(level, level.solution);
    expect(world.outcome, `level ${i + 1} "${level.name}" (${world.loseReason ?? 'timeout'})`).toBe('won');
  }
});

/**
 * Selects the target for `move` with the arrow keys, waits for its tick (shifted by `drift`, how
 * late the previous move actually landed, so the spacing between moves is kept), presses Space
 * and returns this move's drift.
 */
async function playMove(page: Page, game: GameHandle, move: Move, drift: number): Promise<number> {
  const key = `${move[1] === 'cut' ? 'rope' : 'ice'}${move[2]}`;
  // After a cut or shatter the game moves the selection off the removed target on its next
  // update; wait for that so each arrow press below is the only thing changing the selection.
  await game.waitForState((st) => (st.targets as string[]).includes(st.selected as string) || st.state !== 'playing');
  for (let i = 0; i < 12; i++) {
    const s = await game.state();
    if (s.selected === key) break;
    const before = s.selected;
    await game.press('ArrowRight');
    await game.waitForState((st) => st.selected !== before || st.state !== 'playing');
  }
  expect((await game.state()).selected).toBe(key);
  const due = move[0] + drift;
  await page.waitForFunction((t) => (window.__arcade!.getState().levelTick as number) >= t - 1, due, { polling: 'raf' });
  const used = ((await game.state()).targets as string[]).length;
  await game.press('Space');
  const after = await game.waitForState((st) => (st.targets as string[]).length < used || st.state !== 'playing');
  return (after.lastActionTick as number) - move[0];
}

/** openGame() clicks the canvas to focus it, and a click on the title opens the hearth list. */
async function toSelect(game: GameHandle): Promise<void> {
  const s = await game.waitForState((st) => st.state === 'title' || st.state === 'select');
  if (s.state === 'title') await game.press('Space');
  await game.waitForState((st) => st.state === 'select');
}

async function playLevel(page: Page, game: GameHandle, index: number): Promise<void> {
  await game.waitForState((s) => s.state === 'playing' && s.level === index + 1);
  let drift = 0;
  for (const move of [...LEVELS[index].solution].sort((a, b) => a[0] - b[0])) drift = await playMove(page, game, move, drift);
  await game.waitForState((s) => s.state !== 'playing', 20_000);
  expect((await game.state()).state, `level ${index + 1}`).toBe('won');
}

test('loads on the title screen with no input', async ({ page }) => {
  await page.goto(`${SLUG}/`);
  await page.waitForFunction(() => window.__arcade?.getState().state === 'title');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__arcade!.getState().state)).toBe('title');
  await page.screenshot({ path: 'screenshots/ember-errand-title.png' });
});

test('level 1 is won with real keyboard input and progress is saved', async ({ page }) => {
  const game = await openGame(page, SLUG);
  await toSelect(game);
  await game.press('Space');
  const start = await game.waitForState((s) => s.state === 'playing' && s.level === 1);
  expect(start.score).toBe(0);

  await playLevel(page, game, 0);
  const won = await game.state();
  expect(won.score).toBeGreaterThan(0);
  const saved = await page.evaluate(() => localStorage.getItem('flash-arcade:ember-errand'));
  expect(JSON.parse(saved!).data.unlocked).toBe(2);

  await page.waitForTimeout(600);
  await game.press('Space');
  await game.waitForState((s) => s.state === 'playing' && s.level === 2);
  await page.waitForTimeout(400);
  await game.screenshot(SLUG);

  game.expectNoErrors();
});

test('all 25 hearths can be lit in the browser', async ({ page }) => {
  test.setTimeout(240_000);
  const game = await openGame(page, SLUG);
  await toSelect(game);
  await game.press('Space');
  for (let i = 0; i < LEVELS.length; i++) {
    await playLevel(page, game, i);
    await page.waitForTimeout(600);
    await game.press('Space');
  }
  await game.waitForState((s) => s.state === 'complete');
  expect((await game.state()).unlocked).toBe(25);
  await game.screenshot(`${SLUG}-complete`);
  game.expectNoErrors();
});

test('the rail solution tag replays the level without unlocking anything', async ({ page }) => {
  const game = await openGame(page, SLUG);
  await toSelect(game);
  await game.press('Space');
  await game.waitForState((s) => s.state === 'playing' && s.level === 1);
  const box = (await page.locator('canvas').first().boundingBox())!;
  const k = box.width / 960;
  await page.mouse.click(box.x + 32 * k, box.y + 228 * k);
  await game.waitForState((s) => (s.levelTick as number) > 150, 15_000);
  const s = await game.state();
  expect(s.state).toBe('playing');
  expect(s.unlocked).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('flash-arcade:ember-errand'))).toBeNull();
  game.expectNoErrors();
});
