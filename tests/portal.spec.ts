import { expect, test } from '@playwright/test';
import { watchPage } from './helpers';

test('portal loads without errors', async ({ page }) => {
  const watch = watchPage(page);
  await page.goto('./');
  await expect(page).toHaveTitle(/Flash Arcade/);
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await watch.screenshot('portal');
  watch.expectNoErrors();
});
