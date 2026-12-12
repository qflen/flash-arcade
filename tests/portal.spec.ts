import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import type { GameEntry } from '../shared/types';
import { watchPage } from './helpers';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const games = JSON.parse(readFileSync(resolve(ROOT, 'portal/games.json'), 'utf8')) as GameEntry[];

test('portal loads the real games.json without errors and every card opens its game', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  await expect(page).toHaveTitle(/Flash Arcade/);
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForLoadState('networkidle');

  const cards = page.locator('a.card');
  await expect(cards).toHaveCount(games.length);
  if (games.length === 0) await expect(page.locator('[data-empty="all"]')).toBeVisible();

  for (const game of games) {
    const card = page.locator(`a.card[data-slug="${game.slug}"]`);
    await expect(card).toHaveAttribute('href', `./${game.slug}/`);
    const res = await page.request.get(`${game.slug}/`);
    expect(res.status(), `${game.slug}/ is served`).toBe(200);
  }

  await watch.screenshot('portal');
  watch.expectNoErrors();
});

test('real build-log.json renders on the About page without errors', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./#/about');
  await expect(page.getByRole('heading', { name: 'About Flash Arcade' })).toBeVisible();
  await expect(page.locator('.build-log')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await watch.screenshot('portal-about');
  watch.expectNoErrors();
});

test('built thumbnails, when present, are only the ones listed in the manifest', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  await page.waitForLoadState('networkidle');
  for (const src of await page.locator('img.thumb').evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).getAttribute('src')!))) {
    const file = resolve(ROOT, 'dist', src.replace(/^\.\//, '').split('?')[0]);
    expect(existsSync(file), file).toBe(true);
  }
  watch.expectNoErrors();
});
