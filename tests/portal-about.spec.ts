import { expect, test } from '@playwright/test';
import { watchPage } from './helpers';
import { FIXTURE_GAMES, FIXTURE_LOG, useFixture } from './portal-fixtures';

test('About renders gracefully with zero build-log entries', async ({ page }) => {
  await useFixture(page, { games: [], buildLog: [], thumbs: '' });
  const watch = watchPage(page);
  await page.goto('./#/about');
  await expect(page).toHaveTitle(/About/);
  await expect(page.locator('[data-empty="log"]')).toBeVisible();
  await expect(page.locator('[data-stat="entries"]')).toHaveText('0');
  await expect(page.locator('[data-stat="minutes"]')).toHaveText('0 min');
  await expect(page.locator('[data-stat="interventions"]')).toHaveText('0');
  await expect(page.locator('.log-entry')).toHaveCount(0);
  await expect(page.locator('[data-pending]')).toHaveCount(0);
  watch.expectNoErrors();
});

test('About lists prompt, wall-clock, interventions, model and PR for every entry', async ({ page }) => {
  await useFixture(page, { games: FIXTURE_GAMES, buildLog: FIXTURE_LOG, thumbs: '' });
  const watch = watchPage(page);
  await page.goto('./');
  await page.locator('.topnav a', { hasText: 'About' }).click();
  await expect(page.getByRole('heading', { name: 'About Flash Arcade' })).toBeVisible();
  await expect(page.locator('.log-entry')).toHaveCount(FIXTURE_LOG.length);

  await expect(page.locator('[data-stat="entries"]')).toHaveText('3');
  await expect(page.locator('[data-stat="minutes"]')).toHaveText('4 h 27 min');
  await expect(page.locator('[data-stat="interventions"]')).toHaveText('1');
  await expect(page.locator('[data-stat="models"]')).toHaveText('2');

  const duel = page.locator('.log-entry[data-slug="sample-duel"]');
  await expect(duel.locator('h3 a')).toHaveAttribute('href', './sample-duel/');
  await expect(duel.locator('[data-field="wallClock"]')).toHaveText('1 h 35 min');
  await expect(duel.locator('[data-field="interventions"]')).toHaveText('1');
  await expect(duel.locator('[data-field="model"]')).toHaveText('anthropic/claude-opus-5-5');
  await expect(duel.locator('[data-field="pr"] a')).toHaveAttribute('href', 'https://github.com/qflen/flash-arcade/pull/12');
  await expect(duel.locator('[data-field="pr"] a')).toHaveText('flash-arcade#12');
  await expect(duel.locator('[data-field="prompt"]')).toBeHidden();
  await duel.locator('summary').click();
  await expect(duel.locator('[data-field="prompt"]')).toHaveText(FIXTURE_LOG[0].prompt);
  expect(await duel.locator('[data-field="prompt"] b').count(), 'prompt is escaped').toBe(0);

  await expect(page.locator('.log-entry[data-slug="sample-blocks"] [data-field="wallClock"]')).toHaveText('42 min');
  await expect(page.locator('.log-entry[data-slug="portal"] h3')).toHaveText('Flash Arcade portal');
  await expect(page.locator('.log-entry[data-slug="portal"] h3 a')).toHaveCount(0);

  const pending = page.locator('[data-pending]');
  for (const g of FIXTURE_GAMES.filter((g) => !FIXTURE_LOG.some((e) => e.slug === g.slug))) {
    await expect(pending.locator(`a[href="./${g.slug}/"]`)).toHaveText(g.title);
  }

  await page.locator('.topnav a', { hasText: 'Games' }).click();
  await expect(page.locator('a.card')).toHaveCount(FIXTURE_GAMES.length);
  watch.expectNoErrors();
});

test('About tolerates malformed entries without throwing', async ({ page }) => {
  await useFixture(page, {
    games: [],
    buildLog: [
      { slug: 'odd', title: '', prompt: '', wallClockMinutes: -1, humanInterventions: 1.5, model: '', prUrl: 'javascript:alert(1)' },
    ],
    thumbs: '',
  });
  const watch = watchPage(page);
  await page.goto('./#/about');
  const entry = page.locator('.log-entry[data-slug="odd"]');
  await expect(entry.locator('h3')).toHaveText('odd');
  await expect(entry.locator('[data-field="wallClock"]')).toHaveText('n/a');
  await expect(entry.locator('[data-field="pr"]')).toHaveText('not opened yet');
  watch.expectNoErrors();
});
