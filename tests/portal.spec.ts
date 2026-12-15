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
  cpSync('public', join(root, 'public'), { recursive: true });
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
    const asset = path.startsWith('assets/') || path.endsWith('.svg');
    return route.fulfill({ path: join(root, 'dist', asset ? path : 'index.html') });
  });
});

test.afterEach(() => expect(errors).toEqual([]));

test('player-facing titles, favicon and a static 404 with a working route home', async ({ page, request }) => {
  await page.unrouteAll();
  const missing = await request.get('games/no-such-game/', { headers: { Accept: 'text/html' } });
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('Back to all games');
  const staging = await request.get('http://127.0.0.1:8787/unknown', { headers: { Accept: 'text/html' } });
  expect(staging.status()).toBe(404);
  expect(await staging.text()).toContain('href="/"');
  await page.goto('404.html');
  await expect(page).toHaveTitle('Page not found · Flash Arcade');
  await page.getByRole('link', { name: 'Back to all games' }).click();
  await expect(page).toHaveTitle('Flash Arcade · Two-player games');
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', '/flash-arcade/favicon.svg');
  expect((await request.get('favicon.svg')).headers()['content-type']).toContain('image/svg+xml');
  await page.goto('games/puffball-pitch/');
  await expect(page).toHaveTitle('Puffball Pitch · Flash Arcade');
  await expect(page.locator('.stage canvas')).toBeVisible();
  await expect(page.locator('.present')).toHaveCount(0);
});

test('the production intro times out, skips by click or key and remembers only the mounted title', async ({ page }) => {
  await page.goto('games/amber/');
  await expect(page.locator('.present')).toBeVisible();
  await expect(page.locator('.stage canvas')).toHaveCount(0);
  await page.keyboard.press('x');
  await expect(page.locator('.stage canvas')).toBeVisible({ timeout: 1000 });
  await page.goto('games/blue/');
  await page.getByRole('button', { name: /Skip introduction/ }).click();
  await expect(page.locator('.stage canvas')).toBeVisible({ timeout: 1000 });
  await page.goto('games/amber/?room=K7X4BM');
  await expect(page).toHaveTitle('Party invitation · Amber · Flash Arcade');
  await page.getByRole('link', { name: 'All games' }).click();
  await expect(page.locator('.recent')).toHaveAccessibleName('Blue');
  await expect(page.locator('.recent')).toHaveAccessibleDescription('Last played');
  await page.goto('games/amber/');
  await expect(page.locator('.present')).toBeVisible();
  await expect(page.locator('.stage canvas')).toBeVisible({ timeout: 3000 });
  await page.getByRole('link', { name: 'All games' }).click();
  await expect(page.locator('.recent')).toHaveAccessibleName('Amber');
});

test('keyboard users can reach the tiles, dismiss help and leave the game for the rail', async ({ page }) => {
  await page.goto('./');
  await expect.poll(() => page.locator('a.tile[hidden]').count()).toBeGreaterThan(0);
  const tiles = page.locator('.tile:not([hidden])');
  const parked = page.locator('a.tile[hidden]');
  await tiles.first().focus();
  await page.keyboard.press('End');
  await expect(tiles.last()).toBeFocused();
  await expect(parked.last()).not.toBeFocused();
  const tail = page.locator('a.tile').last();
  await tail.evaluate(node => { (node as HTMLElement).hidden = true; });
  await tiles.first().focus();
  await page.keyboard.press('End');
  await expect(tail).not.toBeFocused();
  await expect(tiles.last()).toBeFocused();
  await tail.evaluate(node => { (node as HTMLElement).hidden = false; });
  await tiles.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tiles.first()).not.toBeFocused();
  await expect(page.locator('.tip.visible')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.tip.visible')).toHaveCount(0);
  await page.keyboard.press('End');
  await expect(tiles.last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Keyboard help' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('arrow keys');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Home');
  await expect(tiles.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.present')).toBeVisible();
  await page.keyboard.press('Enter');
  const stage = page.locator('.stage canvas');
  await stage.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'All games' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /^Party/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.stage canvas')).toHaveAttribute('data-mode', 'party');
});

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
  await expect(page.locator('.key')).toHaveCount(4);
  expect(await page.locator('.tile').count()).toBeGreaterThan(30);
  expect(await page.locator('.tile').count()).toBeLessThanOrEqual(37);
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

test('the wall fills a fixed grid, stays centred and leaves no overlaps or clipped labels', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.key')).toHaveCount(4);
  expect(await page.locator('.tile').count()).toBeGreaterThan(30);
  for (const [width, height] of [[1280, 800], [1920, 1080], [2560, 1440], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const read = () => page.evaluate(() => {
      const wall = document.querySelector('.wall')!;
      const box = wall.getBoundingClientRect();
      const tiles = Array.from(wall.querySelectorAll('.tile:not([hidden])'), tile => tile.getBoundingClientRect());
      const cell = parseFloat(getComputedStyle(wall).getPropertyValue('--cell'));
      return {
        inner: innerWidth,
        scroll: document.body.scrollWidth,
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        cell,
        columns: Number(getComputedStyle(wall).getPropertyValue('--cols')),
        rows: Number(getComputedStyle(wall).getPropertyValue('--rows')),
        narrowest: Math.min(...tiles.map(tile => Math.min(tile.width, tile.height))),
        anchors: Array.from(wall.querySelectorAll<HTMLElement>('.key'), key => {
          const [, across = '1', down = '1'] = /span (\d+)[^\d]*span (\d+)/.exec(key.style.gridArea) ?? [];
          return [Number(across), Number(down)];
        }),
        overlaps: tiles.filter((a, i) => tiles.slice(i + 1).some((b) =>
          !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom))).length,
      };
    });
    await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
    await expect.poll(async () => (await read()).width > 200).toBe(true);
    const wall = await read();
    const floor = width < 1000 ? 34 : 40;
    expect(wall.scroll, `${width}px page width`).toBeLessThanOrEqual(wall.inner);
    expect(Math.abs(wall.left - (wall.inner - wall.width) / 2), `${width}px centred`).toBeLessThan(1);
    expect(Math.abs(wall.top - 32), `${width}px top`).toBeLessThan(1);
    expect(wall.cell, `${width}px tile size`).toBeGreaterThanOrEqual(floor);
    expect(wall.width, `${width}px columns`).toBeCloseTo(wall.columns * wall.cell, 1);
    expect(wall.height, `${width}px rows`).toBeCloseTo(wall.rows * wall.cell, 1);
    expect(wall.narrowest, `${width}px smallest tile`).toBeGreaterThanOrEqual(floor);
    expect(wall.overlaps, `${width}px overlaps`).toBe(0);
    for (const [across, down] of wall.anchors) {
      expect(across, `${width}px anchor width`).toBeGreaterThanOrEqual(width < 1000 ? 2 : 4);
      expect(down, `${width}px anchor height`).toBe(across);
    }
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

test('each game lays its shortcuts out in ascending reading order', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('a.tile')).toHaveCount(37);
  const groups = await page.evaluate(() => {
    const at = (node: Element) => getComputedStyle(node).gridArea.match(/\d+/g)!.map(Number);
    return Array.from(document.querySelectorAll('.group'), group => {
      const anchor = at(group.querySelector('.tile.key')!);
      const links = Array.from(group.querySelectorAll('.tile:not(.key):not([hidden])'), node => {
        const [row, column] = at(node);
        const label = node.getAttribute('aria-label')!.replace(/^[^:]+: /, '');
        return { label, level: Number(/Level (\d+)/.exec(label)?.[1] ?? 0), row, column, anchor };
      });
      return links;
    }).filter(links => links.length > 1);
  });
  expect(groups.length).toBeGreaterThan(0);
  for (const links of groups) {
    for (let i = 1; i < links.length; i++) {
      const [before, after] = [links[i - 1], links[i]];
      expect(after.level, `${before.label} then ${after.label}`).toBeGreaterThan(before.level);
      const reads = before.row < after.row || (before.row === after.row && before.column < after.column);
      expect(reads, `${before.label} then ${after.label} on screen`).toBe(true);
    }
    const [top, left, tall, wide] = links[0].anchor;
    const touching = links.filter(link =>
      (link.row >= top - 1 && link.row <= top + tall) && (link.column >= left - 1 && link.column <= left + wide));
    expect(touching.length, 'shortcuts sit against their game').toBeGreaterThan(0);
  }
});

test('shortcuts parked by a narrow wall come back when it grows', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await page.goto('./');
  await expect(page.locator('a.tile')).toHaveCount(37);
  const parkedNarrow = await page.locator('a.tile[hidden]').count();
  expect(parkedNarrow).toBeGreaterThan(0);
  const parkedLabel = await page.locator('a.tile[hidden]').first().getAttribute('aria-label');

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('a.tile[hidden]')).toHaveCount(1);
  await expect(page.locator('a.tile')).toHaveCount(37);
  const restored = page.locator(`a.tile[aria-label="${parkedLabel}"]`);
  await expect(restored).toBeVisible();
  await restored.click();
  await expect(page).toHaveURL(/games\//);

  await page.goBack();
  await expect(page.locator('a.tile')).toHaveCount(37);
  await page.setViewportSize({ width: 600, height: 900 });
  await expect(page.locator('a.tile[hidden]')).toHaveCount(parkedNarrow);
  await expect(page.locator(`a.tile[aria-label="${parkedLabel}"]`)).toBeHidden();
});

test.describe('high density art', () => {
  test.use({ deviceScaleFactor: 2 });
  test('draws each square at the physical size of its longest displayed edge', async ({ page }) => {
    await page.goto('./');
    for (const [width, height] of [[1280, 800], [2560, 1440], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => page.locator('.tile:not([hidden]) canvas.art').evaluateAll(nodes => nodes.length > 0 && nodes.every(node => {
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
  await expect(page.locator('.key')).toHaveCount(4);
  expect(await page.locator('.tile').count()).toBeGreaterThan(30);
  expect(await page.locator('.tile').count()).toBeLessThanOrEqual(37);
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
