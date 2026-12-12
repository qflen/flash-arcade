import { expect, test } from '@playwright/test';
import { openGame } from './helpers';

test('kettle rattle: title, ride, distance score, crash and retry, best saved', async ({ page }) => {
  test.setTimeout(60_000);
  const game = await openGame(page, 'kettle-rattle');
  expect((await game.state()).state).toBe('title');

  await game.press('Space');
  await game.waitForState((s) => s.state === 'playing');

  // Full steam ahead: the start straight is flat, so distance must climb.
  await page.keyboard.down('ArrowUp');
  const riding = await game.waitForState((s) => s.state !== 'playing' || (s.score ?? 0) >= 30, 20_000);
  expect(riding.score ?? 0).toBeGreaterThan(10);
  await game.screenshot('kettle-rattle');

  // Keep riding (lean + hop now and then) until Stickley crashes or 30 s pass.
  const started = Date.now();
  let s = await game.state();
  while (s.state === 'playing' && Date.now() - started < 30_000) {
    const lean = (s.angle as number) < -0.35 ? 'ArrowRight' : (s.angle as number) > 0.45 ? 'ArrowLeft' : null;
    if (lean) await game.hold(lean, 120);
    else await page.waitForTimeout(120);
    s = await game.state();
  }
  await page.keyboard.up('ArrowUp');
  expect(s.score ?? 0).toBeGreaterThan(10);

  if (s.state === 'playing') {
    await game.press('KeyR');
    await game.waitForState((st) => st.state === 'playing' && st.score === 0);
  } else {
    expect(s.state).toBe('lost');
    const saved = await page.evaluate(() => localStorage.getItem('flash-arcade:kettle-rattle'));
    expect(JSON.parse(saved!).data.best[0]).toBeGreaterThan(10);
    await game.waitForState((st) => st.canRetry === true);
    await game.press('Space');
    await game.waitForState((st) => st.state === 'playing' && st.score === 0);
  }

  game.expectNoErrors();
});
