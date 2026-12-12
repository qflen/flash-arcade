import { expect, test } from '@playwright/test';
import { openGame } from './helpers';

test('template game mounts at /_template/, advances score, saves progress', async ({ page }) => {
  const game = await openGame(page, '_template');
  expect((await game.state()).state).toBe('title');

  await game.press('Space');
  await game.waitForState((s) => s.state === 'playing');
  await game.hold('ArrowRight', 300);
  for (let i = 1; i <= 3; i++) {
    await game.press('Space');
    await game.waitForState((st) => st.score === i);
  }

  const saved = await page.evaluate(() => localStorage.getItem('flash-arcade:_template'));
  expect(JSON.parse(saved!).data.best).toBe(3);

  await game.screenshot('_template');

  game.expectNoErrors();
});
