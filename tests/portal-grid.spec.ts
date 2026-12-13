import { expect, test } from '@playwright/test';
import { watchPage } from './helpers';
import { FIXTURE_GAMES, setPlays, stubGames, useFixture } from './portal-fixtures';

const titles = (page: import('@playwright/test').Page) => page.locator('a.card .card-title').allTextContents();

test.beforeEach(async ({ page }) => {
  await useFixture(page, { games: FIXTURE_GAMES, thumbs: '' });
  await stubGames(page);
});

test('grid shows every game as a square, thumbnail-only icon with a relative link and a generated fallback', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  const cards = page.locator('a.card');
  await expect(cards).toHaveCount(FIXTURE_GAMES.length);
  expect(await titles(page)).toEqual(FIXTURE_GAMES.map((g) => g.title));
  for (const g of FIXTURE_GAMES) {
    const card = page.locator(`a.card[data-slug="${g.slug}"]`);
    await expect(card).toHaveAttribute('href', `./${g.slug}/`);
    await expect(card.locator('svg.thumb.fallback')).toBeVisible();
    await expect(card).toHaveAccessibleName(g.title);
  }
  await expect(page.locator('a.card .card-desc, a.card .cat-chip, a.card .plays')).toHaveCount(0);
  const boxes = await cards.evaluateAll((as) => as.map((a) => a.getBoundingClientRect().toJSON() as DOMRect));
  for (const b of boxes) {
    expect(Math.abs(b.width / b.height - 1), 'icons are square').toBeLessThan(0.02);
    expect(Math.abs(b.width - boxes[0].width), 'tiles share one size').toBeLessThan(1);
  }
  const rows = [...new Set(boxes.map((b) => Math.round(b.top)))];
  expect(rows, 'six games at 1280 sit in a block of two rows of up to four').toHaveLength(2);
  const cols = (top: number) => boxes.filter((b) => Math.round(b.top) === top).map((b) => Math.round(b.left));
  expect(cols(rows[0])).toHaveLength(4);
  expect(cols(rows[1]), 'second row lines up with the first').toEqual(cols(rows[0]).slice(0, 2));
  expect(boxes[0].width, 'with few games the icons are big').toBeGreaterThan(100);
  const sign = (await page.locator('.stage .sign').boundingBox())!;
  const blockMid = (boxes[0].left + sign.x + sign.width) / 2;
  expect(Math.abs(blockMid - 640), 'the wall and the sign beside it are centred together').toBeLessThan(2);
  expect(sign.x, 'the sign sits to the right of the wall').toBeGreaterThan(Math.max(...boxes.map((b) => b.right)));
  await expect(page.locator('a.card img.thumb-bg')).toHaveCount(0);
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
  await expect(page.locator('a.card[data-slug="_template"]')).toHaveAttribute('data-plays', '6');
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

test('a tile shows its title on hover and on keyboard focus, and Enter opens the game', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  const tile = page.locator('a.card[data-slug="sample-blocks"]');
  const caption = tile.locator('.caption');
  await expect(caption).toHaveText('Sample Blocks');
  await expect(caption).toHaveCSS('opacity', '0');
  await tile.hover();
  await expect(caption).toHaveCSS('opacity', '1');
  await page.mouse.move(0, 0);
  await expect(caption).toHaveCSS('opacity', '0');

  await page.locator('#sort').focus();
  await page.keyboard.press('Tab');
  const first = page.locator('a.card').first();
  await expect(first).toBeFocused();
  await expect(first.locator('.caption')).toHaveCSS('opacity', '1');
  expect(await first.evaluate((a) => getComputedStyle(a).outlineStyle)).toBe('solid');
  await page.keyboard.press('Tab');
  await expect(page.locator('a.card').nth(1)).toBeFocused();
  await expect(first.locator('.caption')).toHaveCSS('opacity', '0');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/sample-duel\/$/);
  watch.expectNoErrors();
});

test('a few games make a block of big icons beside the sign, and the wall gets denser as games are added', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const watch = watchPage(page);
  await page.goto('./');
  const boxes = await page.locator('a.card').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().toJSON() as DOMRect));
  const firstRow = boxes.filter((b) => Math.round(b.top) === Math.round(boxes[0].top));
  expect(firstRow, 'four columns for up to 8 games').toHaveLength(4);
  const sign = (await page.locator('.stage .sign').boundingBox())!;
  expect(Math.abs((firstRow[0].left + sign.x + sign.width) / 2 - 960), 'wall and sign are centred').toBeLessThan(2);
  const big = boxes[0].width;
  expect(big).toBeGreaterThan(150);

  await page.goto('./#/category/puzzle');
  const one = (await page.locator('a.card').boundingBox())!;
  expect(Math.abs(one.width - big), 'a filtered icon keeps the same size').toBeLessThan(1);

  for (const [count, minPerRow] of [[20, 6], [60, 12]] as const) {
    const many = Array.from({ length: count }, (_, i) => ({ ...FIXTURE_GAMES[i % FIXTURE_GAMES.length], slug: `sample-many-${i}`, title: `Game ${i}` }));
    await useFixture(page, { games: many, thumbs: '' });
    await page.goto('./');
    const dense = await page.locator('a.card').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().toJSON() as DOMRect));
    const perRow = dense.filter((b) => Math.round(b.top) === Math.round(dense[0].top)).length;
    expect(perRow, `${count} games get more columns`).toBeGreaterThanOrEqual(minPerRow);
    expect(dense[0].width, `${count} games get smaller icons`).toBeLessThan(big);
    for (const b of dense) expect(Math.abs(b.width / b.height - 1)).toBeLessThan(0.02);
  }
  watch.expectNoErrors();
});

