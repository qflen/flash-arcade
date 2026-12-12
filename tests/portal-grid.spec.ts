import { expect, test } from '@playwright/test';
import { watchPage } from './helpers';
import { FIXTURE_GAMES, setPlays, stubGames, useFixture } from './portal-fixtures';

const titles = (page: import('@playwright/test').Page) => page.locator('a.card .card-title').allTextContents();

test.beforeEach(async ({ page }) => {
  await useFixture(page, { games: FIXTURE_GAMES, thumbs: '' });
  await stubGames(page);
});

test('grid shows every game with a relative link and a generated fallback tile', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  const cards = page.locator('a.card');
  await expect(cards).toHaveCount(FIXTURE_GAMES.length);
  expect(await titles(page)).toEqual(FIXTURE_GAMES.map((g) => g.title));
  for (const g of FIXTURE_GAMES) {
    const card = page.locator(`a.card[data-slug="${g.slug}"]`);
    await expect(card).toHaveAttribute('href', `./${g.slug}/`);
    await expect(card.locator('svg.thumb.fallback')).toBeVisible();
    await expect(card.locator('.cat-chip')).toHaveText(g.category);
  }
  expect(await page.locator('img.thumb').count(), 'no thumbnail requested without a manifest entry').toBe(0);
  const hrefs = await cards.evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
  for (const href of hrefs) expect(href).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/flash-arcade\/[a-z_-]+\/$/);
  watch.expectNoErrors();
});

test('category tabs filter the grid and are linkable', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  const expected: Record<string, string[]> = {
    '2 Player': ['Sample Duel', 'Sample Co-op Adventure'],
    Puzzle: ['Sample Blocks'],
    Strategy: ['Sample Towers'],
    Action: ['Template Game', 'Sample Runner'],
  };
  for (const [category, names] of Object.entries(expected)) {
    const tab = page.locator('.tabs a.tab', { hasText: category });
    await expect(tab.locator('.count')).toHaveText(String(names.length));
    await tab.click();
    await expect(page.locator('.hero h1')).toHaveText(`${category} games`);
    await expect(tab).toHaveAttribute('aria-current', 'page');
    expect(await titles(page)).toEqual(names);
  }
  await page.goto('./#/category/puzzle');
  expect(await titles(page)).toEqual(['Sample Blocks']);
  await page.locator('.tabs a.tab', { hasText: 'All games' }).click();
  await expect(page.locator('a.card')).toHaveCount(FIXTURE_GAMES.length);
  await page.goto('./#/category/nope');
  await expect(page.locator('a.card')).toHaveCount(FIXTURE_GAMES.length);
  watch.expectNoErrors();
});

test('an empty category shows a friendly message', async ({ page }) => {
  await useFixture(page, { games: FIXTURE_GAMES.filter((g) => g.category !== 'Strategy'), thumbs: '' });
  const watch = watchPage(page);
  await page.goto('./#/category/strategy');
  await expect(page.locator('[data-empty="category"]')).toContainText('No Strategy games yet');
  watch.expectNoErrors();
});

test('zero games renders the waiting state', async ({ page }) => {
  await useFixture(page, { games: [], buildLog: [], thumbs: '' });
  const watch = watchPage(page);
  await page.goto('./');
  await expect(page.locator('[data-empty="all"]')).toBeVisible();
  await expect(page.locator('a.card')).toHaveCount(0);
  watch.expectNoErrors();
});

test('launching a game counts a play and "Most played" sorts by plays', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  await setPlays(page, { 'sample-towers': 5, 'sample-blocks': 2 });
  await page.reload();

  await page.locator('#sort').selectOption('most-played');
  expect((await titles(page)).slice(0, 2)).toEqual(['Sample Towers', 'Sample Blocks']);
  await expect(page.locator('a.card[data-slug="sample-towers"] .rank')).toHaveText('#1');

  for (let i = 0; i < 6; i++) {
    await page.locator('a.card[data-slug="_template"]').click();
    await page.waitForFunction(() => window.__arcade?.slug === '_template');
    await page.goBack();
    await expect(page.locator('a.card').first()).toBeVisible();
  }
  await expect(page.locator('a.card[data-slug="_template"] .plays')).toHaveText('6 plays');
  expect((await titles(page)).slice(0, 3)).toEqual(['Template Game', 'Sample Towers', 'Sample Blocks']);

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('flash-arcade:portal')!).data);
  expect(saved.plays).toEqual({ 'sample-towers': 5, 'sample-blocks': 2, _template: 6 });
  expect(saved.sort).toBe('most-played');

  await page.reload();
  await expect(page.locator('#sort')).toHaveValue('most-played');
  await page.locator('#sort').selectOption('a-z');
  expect(await titles(page)).toEqual([...FIXTURE_GAMES.map((g) => g.title)].sort((a, b) => a.localeCompare(b)));
  await page.locator('#sort').selectOption('featured');
  expect(await titles(page)).toEqual(FIXTURE_GAMES.map((g) => g.title));
  watch.expectNoErrors();
});

test('middle-click also counts a play', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  const popup = page.context().waitForEvent('page');
  await page.locator('a.card[data-slug="sample-duel"]').click({ button: 'middle' });
  await (await popup).close();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('flash-arcade:portal') ?? '{}').data?.plays?.['sample-duel'])).toBe(1);
  watch.expectNoErrors();
});
