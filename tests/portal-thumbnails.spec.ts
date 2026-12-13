import { copyFileSync, mkdtempSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { THUMB_HEIGHT, THUMB_WIDTH, cropRect, injectManifest, renderThumbnails } from '../portal/thumbnails';
import { watchPage } from './helpers';
import { FIXTURE_GAMES, FIXTURE_LOG, setPlays, stubGames, useFixture } from './portal-fixtures';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Width and height from a PNG's IHDR chunk. */
function pngSize(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('injectManifest writes slug@hash pairs and refuses a page without the tag', () => {
  const html = '<head><meta name="arcade-thumbs" content="" /></head>';
  expect(injectManifest(html, [
    { slug: 'a', ok: true, hash: '111' },
    { slug: 'b', ok: false, reason: 'x' },
    { slug: 'c-d', ok: true, hash: '222' },
  ])).toBe('<head><meta name="arcade-thumbs" content="a@111,c-d@222" /></head>');
  expect(() => injectManifest('<head></head>', [])).toThrow(/arcade-thumbs/);
});

test('icons are square, cropped from the centre square or a games.json thumbCrop', () => {
  expect(THUMB_WIDTH).toBe(THUMB_HEIGHT);
  expect(cropRect(960, 640)).toEqual({ x: 160, y: 0, size: 640 });
  expect(cropRect(800, 450)).toEqual({ x: 175, y: 0, size: 450 });
  expect(cropRect(480, 640)).toEqual({ x: 0, y: 80, size: 480 });
  expect(cropRect(960, 640, { x: 0.05, y: 0.25, size: 0.5 })).toEqual({ x: 48, y: 160, size: 320 });
  expect(cropRect(960, 640, { x: 0.9, y: 0.9, size: 1 }), 'clamped inside the canvas').toEqual({ x: 320, y: 0, size: 640 });
  expect(cropRect(960, 640, { x: Number.NaN, y: 0, size: 1 }), 'invalid crop falls back').toEqual({ x: 160, y: 0, size: 640 });
});

test('a slug that fails to render is reported and left to the fallback tile', async ({ browser }) => {
  const dist = mkdtempSync(join(tmpdir(), 'arcade-thumbs-'));
  try {
    copyFileSync(resolve(ROOT, 'dist/index.html'), join(dist, 'index.html'));
    const results = await renderThumbnails({ distDir: dist, slugs: ['not-built'], browser });
    expect(results).toEqual([{ slug: 'not-built', ok: false, reason: 'HTTP 404' }]);
    expect(readFileSync(join(dist, 'index.html'), 'utf8')).toContain('<meta name="arcade-thumbs" content="" />');
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});

test.describe('thumbnail pipeline on games/_template', () => {
  let dist: string;
  test.beforeAll(() => {
    dist = mkdtempSync(join(tmpdir(), 'arcade-thumbs-'));
    copyFileSync(resolve(ROOT, 'dist/index.html'), join(dist, 'index.html'));
  });
  test.afterAll(() => rmSync(dist, { recursive: true, force: true }));

  test('renders the title screen to a PNG, and the portal shows it', async ({ page, browser, baseURL }) => {
    test.setTimeout(60_000);
    const results = await renderThumbnails({ distDir: dist, slugs: ['_template'], baseUrl: baseURL!, browser });
    expect(results[0], JSON.stringify(results[0])).toMatchObject({ slug: '_template', ok: true });

    const png = readFileSync(join(dist, 'assets/thumbs/_template.png'));
    expect(pngSize(png)).toEqual({ width: THUMB_WIDTH, height: THUMB_HEIGHT });
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    expect(html).toContain(`<meta name="arcade-thumbs" content="_template@${results[0].hash}" />`);
    mkdirSync(resolve(ROOT, 'screenshots'), { recursive: true });
    copyFileSync(join(dist, 'assets/thumbs/_template.png'), resolve(ROOT, 'screenshots/thumb-_template.png'));

    await useFixture(page, { games: FIXTURE_GAMES, buildLog: FIXTURE_LOG });
    await stubGames(page);
    await page.route(/\/flash-arcade\/(\?.*)?$/, (route) => route.fulfill({ contentType: 'text/html', body: html }));
    await page.route(/\/flash-arcade\/assets\/thumbs\/_template\.png\?v=/, (route) => route.fulfill({ contentType: 'image/png', body: png }));
    const watch = watchPage(page);
    await page.goto('./');
    await setPlays(page, { 'sample-duel': 7, _template: 4, 'sample-blocks': 2 });
    await page.reload();

    const img = page.locator('a.card[data-slug="_template"] img.thumb');
    await expect(img).toHaveAttribute('src', `./assets/thumbs/_template.png?v=${results[0].hash}`);
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(THUMB_WIDTH);
    await expect(page.locator('a.card[data-slug="sample-duel"] svg.fallback')).toBeVisible();

    await page.locator('#sort').selectOption('most-played');
    await page.locator('a.card[data-slug="sample-blocks"]').hover();
    await watch.screenshot('portal-front');

    await page.locator('.topnav a', { hasText: 'About' }).click();
    await page.locator('.log-entry[data-slug="sample-duel"] summary').click();
    await page.mouse.move(0, 0);
    await watch.screenshot('portal-about-fixture');
    watch.expectNoErrors();
  });
});

