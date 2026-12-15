import { expect, test } from '@playwright/test';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';

let root: string;
let errors: string[];

test.beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'arcade-'));
  cpSync('index.html', join(root, 'index.html'));
  cpSync('portal', join(root, 'portal'), { recursive: true });
  mkdirSync(join(root, 'net/client'), { recursive: true });
  cpSync('net/client/game.ts', join(root, 'net/client/game.ts'));
  writeFileSync(join(root, 'net/client/index.ts'), `
    export function watchPresence(slug, update) {
      document.body.dataset.watching = slug ?? 'wall';
      update({total: 42, games: {amber: 12}});
      const change = () => update({total: 61, games: {amber: 17}});
      window.addEventListener('counts', change);
      return () => window.removeEventListener('counts', change);
    }
  `);
  for (const [title, length] of [['Amber', 20], ['Blue', 5], ['Coral', 8], ['Dune', 0]] as const) {
    const dir = join(root, 'games', title.toLowerCase());
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'manifest.ts'), `export default {title:'${title}',width:960,height:616}`);
    writeFileSync(join(dir, 'client.ts'), `
      export function mount(canvas, game, launch) { canvas.dataset.mode = launch.mode; }
    `);
    if (length) writeFileSync(join(dir, 'tiles.ts'), `
      export const tiles = Array.from({length:${length}}, (_, i) => ({
        id:'level-' + i, label:'Level ' + i, params:{level:String(i)}
      }));
      export const controls = { players:['One','Two'], up:'Jump', down:'Use', move:'Run' };
      export function drawTile(ctx, id, size) {
        ctx.fillStyle = id === 'main' ? '#00a86d' : '#0870aa';
        ctx.fillRect(0, 0, size, size);
      }
    `);
  }
  await build({ root, base: '/flash-arcade/', configFile: false, logLevel: 'silent' });
});

test.afterAll(() => rmSync(root, { force: true, recursive: true }));

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.route('**/flash-arcade/**', route => {
    const path = new URL(route.request().url()).pathname.slice('/flash-arcade/'.length);
    return route.fulfill({ path: join(root, 'dist', path.startsWith('assets/') ? path : 'index.html') });
  });
});

test.afterEach(() => expect(errors).toEqual([]));

test('the real wall receives Worker counts and never publishes the multiplayer fixtures', async ({ page }, info) => {
  await page.unrouteAll();
  await page.goto('./');
  await expect(page.locator('.hub .counter')).toHaveAttribute('aria-label', /^\d+ players online$/);
  await expect(page.locator('a[href*="/test-grid/"], a[href*="/test-rally/"]')).toHaveCount(0);
  await info.attach('wall', { body: await page.screenshot(), contentType: 'image/png' });
});

test('only real destinations, game art and live counters, with no client bundle on the wall', async ({ page }) => {
  const clients: string[] = [];
  page.on('request', request => {
    if (/\/client[-.]/.test(request.url())) clients.push(request.url());
  });
  await page.goto('./');
  await expect(page.locator('.tile')).toHaveCount(37);
  await expect(page.locator('.key')).toHaveCount(4);
  await expect(page.getByRole('link', { name: 'Dune' })).toHaveText('Dune');
  expect(clients).toEqual([]);
  await expect(page.locator('body')).toHaveAttribute('data-watching', 'wall');
  await expect(page.locator('.hub canvas')).toHaveAttribute('aria-label', '42 players online');
  const level = page.getByRole('link', { name: 'Amber: Level 4', exact: true });
  await level.focus();
  const tooltip = page.locator('.tip.visible');
  await expect(tooltip).toHaveText('Amber: Level 4');
  await page.evaluate(() => dispatchEvent(new Event('counts')));
  await expect(tooltip.locator('canvas')).toHaveAttribute('aria-label', '17 players online');
  await level.press('Enter');
  await expect(page).toHaveURL(/games\/amber\/\?level=4$/);
  await expect(page.locator('.stage canvas')).toHaveAttribute('data-mode', 'title');
  expect(clients.length).toBeGreaterThan(0);
  await expect(page.locator('body')).toHaveAttribute('data-watching', 'amber');
  await expect(page.locator('.rail canvas')).toHaveAttribute('aria-label', '12 players online');
  await expect(page.locator('kbd')).toHaveCount(8);
  for (const mode of ['party', 'quickplay', 'solo']) {
    await page.getByRole('link', { name: new RegExp(`^${mode}`, 'i') }).click();
    await expect(page).toHaveURL(new RegExp(`level=4&mode=${mode}$`));
    await expect(page.locator('.stage canvas')).toHaveAttribute('data-mode', mode);
  }
  await page.getByRole('link', { name: 'All games' }).click();
  await expect(page.locator('.hub')).toBeVisible();
});

test('party links wait for consent before mounting; invalid rooms cannot join', async ({ page }) => {
  await page.goto('games/amber/index.html?room=k7x4bm&mode=solo');
  await expect(page.getByText('K7X4BM')).toBeVisible();
  await expect(page.locator('[data-mode]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Join party' }).click();
  await expect(page.locator('.stage canvas')).toHaveAttribute('data-mode', 'join');
  await page.goto('games/amber/?room=bad');
  await expect(page.getByText('Invalid party link.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Join party' })).toHaveCount(0);
  await page.getByText('No thanks').click();
  await expect(page.locator('.stage canvas')).toHaveAttribute('data-mode', 'title');
});

test('wall packs the viewport without obscuring any links; small screens explain keyboard input', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.tile')).toHaveCount(37);
  for (const [width, height, pitch] of [[1280, 800, 64], [1920, 1080, 64], [2560, 1440, 80], [390, 844, 64]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(pitch => {
      const boxes = Array.from(document.querySelectorAll('.tile, .hub'), e => e.getBoundingClientRect());
      const wall = document.querySelector('.wall')!.getBoundingClientRect();
      const key = document.querySelector('.key')!.getBoundingClientRect();
      const mobile = innerWidth < 640;
      return document.body.scrollWidth <= innerWidth && wall.width === pitch * (mobile ? 6 : 16) &&
        wall.left === (innerWidth - wall.width) / 2 && wall.top === Math.max(0, (innerHeight - wall.height) / 2) &&
        key.width === pitch * (mobile ? 2 : 5) - 3 && key.height === pitch * (mobile ? 2 : 4) - 3 &&
        Math.min(...boxes.map(b => b.left)) < wall.left + 8 && Math.max(...boxes.map(b => b.right)) > wall.right - 8 &&
        boxes.every((a, i) =>
          a.width >= 44 && a.height >= 44 && boxes.slice(i + 1).every(b =>
            a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom));
    }, pitch)).toBe(true);
  }
  await page.getByRole('link', { name: 'Blue', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('This game needs a keyboard.');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('games/amber/?room=K7X4BM');
  await expect(page.getByText('This game needs a keyboard.')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-watching', 'amber');
  await expect(page.locator('[data-mode]')).toHaveCount(0);
});

test.describe('high density art', () => {
  test.use({ deviceScaleFactor: 2 });
  test('draws each square at the physical size of its longest displayed edge', async ({ page }) => {
    await page.goto('./');
    for (const [width, height] of [[1280, 800], [2560, 1440], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => page.locator('canvas.art').evaluateAll(nodes => nodes.length > 0 && nodes.every(node => {
        const canvas = node as HTMLCanvasElement;
        const { width, height } = canvas.getBoundingClientRect();
        return canvas.width === canvas.height && canvas.width === Math.ceil(Math.max(width, height) * 2);
      }))).toBe(true);
    }
  });
});

test('hover animation at 4x CPU slowdown', { tag: '@perf' }, async ({ page }, info) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('./');
  await expect(page.locator('.tile')).toHaveCount(37);
  const points = await page.locator('.tile:not(.key)').evaluateAll(tiles => tiles.map(node => {
    const r = node.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }));
  await page.mouse.move(points[0][0], points[0][1]);
  await expect(page.locator('.tip.visible')).toBeVisible();
  const sample = page.evaluate(() => new Promise<number>(resolve => {
    requestAnimationFrame(start => {
      let frames = 0;
      function tick(now: number) {
        frames++;
        if (now - start >= 2000) resolve(frames * 1000 / (now - start));
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }));
  for (const [x, y] of points) {
    await page.mouse.move(x, y);
    await page.waitForTimeout(65);
  }
  const fps = await sample;
  await info.attach('wall-fps-4x', { body: String(fps), contentType: 'text/plain' });
  expect(fps).toBeGreaterThan(55);
});
