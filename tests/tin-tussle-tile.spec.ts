import { expect, test } from '@playwright/test';

test('the anchor tile keeps each toy in its own paint', async ({ page }) => {
  await page.goto('./');
  // Scope to Tin Tussle's own anchor: every game's anchor shares `.tile.key`, and
  // the wall draws groups in glob order, so `.first()` was another game's art.
  const tile = page.getByRole('link', { name: 'Tin Tussle', exact: true }).locator('canvas.art');
  await expect(tile).toBeVisible();
  const probe = () => tile.evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!;
    const box = (x0: number, y0: number, x1: number, y1: number) => {
      const d = ctx.getImageData(Math.round(x0 * canvas.width), Math.round(y0 * canvas.height), Math.round((x1 - x0) * canvas.width), Math.round((y1 - y0) * canvas.height)).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i], G = d[i + 1], B = d[i + 2];
        if (R + G + B < 120 || R + G + B > 720) continue;
        r += R;
        g += G;
        b += B;
        n++;
      }
      return n ? { warmth: r / n - (g / n + b / n) / 2, n } : { warmth: 0, n: 0 };
    };
    return { left: box(0.145, 0.52, 0.313, 0.7), right: box(0.677, 0.52, 0.833, 0.7) };
  });
  let sides = await probe();
  for (let i = 0; i < 40 && (sides.left.n < 150 || sides.right.n < 150); i++) {
    await page.waitForTimeout(50);
    sides = await probe();
  }
  expect(sides.left.n).toBeGreaterThan(150);
  expect(sides.right.n).toBeGreaterThan(150);
  const shift = sides.left.warmth - sides.right.warmth;
  expect(shift, `left should be warmer than right: ${Math.round(sides.left.warmth)} vs ${Math.round(sides.right.warmth)}`).toBeGreaterThan(28);
});
