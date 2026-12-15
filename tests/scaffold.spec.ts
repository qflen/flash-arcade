import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import { slugs } from '../tools/catalog';

test('Pages entry renders without browser errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('./');
  await expect(page.locator('canvas').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('local Durable Object knows every published game', async ({ request }) => {
  const response = await request.get('http://127.0.0.1:8787/presence');
  expect(response.ok()).toBe(true);
  const counts = await response.json();
  expect(Object.keys(counts.games).sort()).toEqual([...slugs(), 'test-grid', 'test-rally'].sort());
  expect(existsSync('dist/games/test-grid')).toBe(false);
  expect(existsSync('dist/games/test-rally')).toBe(false);
  for (const slug of slugs()) {
    expect(existsSync(`dist/games/${slug}/index.html`)).toBe(true);
  }
});
