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

test('keyboard users travel the wall by arrow keys and leave a game for the rail', async ({ page }) => {
  await page.goto('./');
  const tiles = page.locator('.wall .tile:not([aria-hidden])');
  await expect(page.locator('.wall .tile')).toHaveCount(37);
  expect(await tiles.count()).toBeGreaterThanOrEqual(31);
  await tiles.first().focus();
  const order = await page.evaluate(() => Array.from(document.querySelectorAll('.wall .tile:not([aria-hidden])')).map((tile) => {
    const box = tile.getBoundingClientRect();
    return { top: Math.round(box.top), left: Math.round(box.left) };
  }));
  await page.keyboard.press('ArrowRight');
  await expect(tiles.first()).not.toBeFocused();
  const focused = await page.evaluate(() => {
    const node = document.activeElement!;
    const box = node.getBoundingClientRect();
    return { top: Math.round(box.top), left: Math.round(box.left) };
  });
  expect(focused.top).toBe(order[0].top);
  expect(focused.left).toBeGreaterThan(order[0].left);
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
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Shift+Tab');
  await expect(tiles.last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(tiles.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.present')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.stage canvas')).toBeVisible();
  await page.locator('.stage canvas').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Party' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Quickplay' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Solo' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'All games' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('.stage canvas')).toHaveAttribute('data-mode', 'solo');
});

test('a resize keeps a keyboard user on the wall', async ({ page }) => {
  await page.goto('./');
  const tiles = page.locator('.wall .tile:not([aria-hidden])');
  await expect(page.locator('.wall .tile')).toHaveCount(37);
  await tiles.nth(3).focus();
  const label = await page.evaluate(() => document.activeElement!.getAttribute('aria-label'));
  await page.setViewportSize({ width: 1000, height: 760 });
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(label);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => page.evaluate(() => document.activeElement!.classList.contains('tile'))).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(() => page.evaluate(() => document.activeElement!.classList.contains('tile'))).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/games\//);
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
  expect(await page.locator('.tile').count()).toBe(37);
  await expect(page.getByRole('link', { name: 'Dune' })).toHaveText('Dune');
  expect(clients).toEqual([]);
  await expect(page.locator('body')).toHaveAttribute('data-watching', 'wall');
  await expect(page.locator('.hub canvas')).toHaveAttribute('aria-label', '42 players online');
  const level = page.getByRole('link', { name: 'Amber: Level 4', exact: true });
  await level.focus();
  const tooltip = page.locator('.tip.visible');
  await expect(tooltip).toHaveText('Amber: Level 4');
  await page.evaluate(() => dispatchEvent(new Event('counts')));
  await expect(page.getByRole('link', { name: 'Amber', exact: true }).locator('canvas.counter'))
    .toHaveAttribute('aria-label', '17 players online');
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

test('the wall is a closed grid of small equal icons with one 2x2 anchor per game', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.key')).toHaveCount(4);
  for (const [width, height] of [[1280, 800], [1920, 1080], [2560, 1440], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const read = () => page.evaluate(() => {
      const wall = document.querySelector('.wall') as HTMLElement;
      const box = wall.getBoundingClientRect();
      const style = getComputedStyle(wall);
      const cell = parseFloat(style.getPropertyValue('--cell'));
      const cols = Number(wall.dataset.cols);
      const rows = Number(wall.dataset.rows);
      const plateCols = Number(style.getPropertyValue('--plate-cols'));
      const plateRows = Number(style.getPropertyValue('--plate-rows'));
      const plate = document.querySelector('.wall .hub')!.getBoundingClientRect();
      const tiles = Array.from(document.querySelectorAll('.wall .tile'), (node) => {
        const rect = node.getBoundingClientRect();
        return { node, rect, key: node.classList.contains('key') };
      });
      const cellOf = (rect: DOMRect) => ({
        row: Math.round((rect.top - box.top) / cell),
        col: Math.round((rect.left - box.left) / cell),
        tall: Math.max(1, Math.round(rect.height / cell)),
        wide: Math.max(1, Math.round(rect.width / cell)),
      });
      const grid = Array.from({ length: rows }, () => new Array<boolean>(cols).fill(false));
      for (const { rect } of tiles) {
        const { row, col, tall, wide } = cellOf(rect);
        for (let dr = 0; dr < tall; dr++) {
          for (let dc = 0; dc < wide; dc++) if (grid[row + dr]) grid[row + dr][col + dc] = true;
        }
      }
      const holes: string[] = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          if (grid[row][col]) continue;
          if (col >= cols - plateCols && row >= rows - plateRows) continue;
          holes.push(`${row},${col}`);
        }
      }
      const seats = tiles.map(({ node, rect, key }) => {
        const { row, col } = cellOf(rect);
        const size = key ? 2 : 1;
        const underPlate = row + size > rows - plateRows && col + size > cols - plateCols;
        return {
          label: node.getAttribute('aria-label'),
          key,
          underPlate,
          hidden: node.getAttribute('aria-hidden') === 'true',
          tab: (node as HTMLElement).tabIndex,
        };
      });
      return {
        seats,
        inner: innerWidth,
        scroll: document.body.scrollWidth,
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        cell,
        cols,
        rows,
        holes,
        plate: { width: plate.width, height: plate.height },
        plateCols,
        plateRows,
        sizes: tiles.map(({ rect, key }) => ({ key, w: rect.width, h: rect.height })),
        overlaps: tiles.filter((a, i) => tiles.slice(i + 1).some((b) =>
          !(a.rect.right <= b.rect.left || a.rect.left >= b.rect.right
            || a.rect.bottom <= b.rect.top || a.rect.top >= b.rect.bottom))).length,
        /* The plate is opaque and painted last: any real overlap is an icon a player cannot see or click. */
        plateOverlaps: tiles.filter((a) => Math.min(a.rect.right, plate.right) - Math.max(a.rect.left, plate.left) > 0.5
          && Math.min(a.rect.bottom, plate.bottom) - Math.max(a.rect.top, plate.top) > 0.5).length,
      };
    });
    await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
    await expect.poll(async () => (await read()).width > 200).toBe(true);
    const wall = await read();
    const floor = width < 700 ? 30 : 38;
    expect(wall.scroll, `${width}px page width`).toBeLessThanOrEqual(wall.inner);
    expect(Math.abs(wall.left - (wall.inner - wall.width) / 2), `${width}px centred`).toBeLessThan(1);
    expect(wall.top, `${width}px top edge`).toBeGreaterThan(0);
    expect(wall.top + wall.height, `${width}px bottom edge`).toBeLessThan(height);
    expect(wall.cell, `${width}px tile size`).toBeGreaterThanOrEqual(floor);
    expect(wall.cell, `${width}px tile size`).toBeLessThanOrEqual(width < 700 ? 64 : 96);
    /* Border-box width: the columns plus the wall's 3px padding on each side. */
    expect(wall.width, `${width}px columns`).toBeCloseTo(wall.cols * wall.cell + 6, 0);
    expect(wall.height, `${width}px rows`).toBeLessThanOrEqual(height);
    /* The wall starts full at the top left; how ragged it ends depends on how many tiles a game ships. */
    expect(wall.holes.filter((cell) => cell.split(',').some((part) => part === '0')), `${width}px top and left edges full`).toEqual([]);
    expect(wall.overlaps, `${width}px overlaps`).toBe(0);
    for (const size of wall.sizes) {
      const want = size.key ? 2 : 1;
      expect(Math.round(size.w / wall.cell), `${width}px tile width`).toBe(want);
      expect(Math.round(size.h / wall.cell), `${width}px tile height`).toBe(want);
    }
    expect(wall.plate.width).toBeCloseTo(wall.plateCols * wall.cell, 0);
    expect(wall.plate.height).toBeCloseTo(wall.plateRows * wall.cell, 0);
    /* The plate is painted over the wall's corner, so that corner is reserved: no icon ships out of sight. */
    expect(wall.seats.filter((seat) => seat.underPlate).map((seat) => seat.label), `${width}px icons under the plate`).toEqual([]);
    expect(wall.plateOverlaps, `${width}px icons overlapped by the plate`).toBe(0);
    for (const seat of wall.seats) {
      expect(seat.hidden, `${width}px ${seat.label} under the plate`).toBe(seat.underPlate);
      expect(seat.tab, `${width}px ${seat.label} tab order`).toBe(seat.underPlate ? -1 : 0);
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(() => page.evaluate(() => Number((document.querySelector('.wall') as HTMLElement).dataset.cell))).toBeGreaterThan(60);
  await page.locator('.wall .tile[href*="?level="]:not([aria-hidden])').first().click();
  await expect(page).toHaveURL(/games\/amber\/\?level=\d+$/);
  await page.goto('games/amber/?room=K7X4BM');
  await expect(page.getByText('K7X4BM')).toBeVisible();
});

test('neighbouring icons take turns between games and each game keeps one anchor', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.wall .tile')).toHaveCount(37);
  const runs = await page.evaluate(() => {
    const slugOf = (node: Element) => node.getAttribute('href')!.replace(/^.*games\//, '').replace(/\/.*$/, '');
    const order = Array.from(document.querySelectorAll('.wall .tile')).map((node) => ({
      slug: slugOf(node),
      key: node.classList.contains('key'),
      label: node.getAttribute('aria-label'),
      href: node.getAttribute('href'),
    }));
    const anchors = order.filter((item) => item.key);
    const mixed = order.filter((item) => !item.key);
    const changes = mixed.filter((item, i) => i > 0 && mixed[i - 1].slug !== item.slug).length;
    return { order, anchors, mixed, changes, games: [...new Set(order.map((item) => item.slug))] };
  });
  expect(runs.anchors).toHaveLength(4);
  expect(new Set(runs.anchors.map((item) => item.slug)).size).toBe(4);
  expect(runs.games.length).toBe(4);
  expect(runs.changes, 'games take turns').toBeGreaterThan(runs.mixed.length / 2);
  for (const item of runs.order) {
    expect(item.href, `${item.label} points at a game`).toMatch(/^\/flash-arcade\/games\/[a-z-]+\//);
  }
});

test('a narrow wall keeps every icon reachable and switches to large cells on a big screen', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await page.goto('./');
  await expect(page.locator('.wall .tile')).toHaveCount(37);
  await expect(page.locator('.wall .tile[hidden]')).toHaveCount(0);
  const narrow = await page.evaluate(() => Number((document.querySelector('.wall') as HTMLElement).dataset.cell));
  expect(narrow).toBeGreaterThanOrEqual(30);
  await page.setViewportSize({ width: 2560, height: 1440 });
  await expect.poll(() => page.evaluate(() => Number((document.querySelector('.wall') as HTMLElement).dataset.cell))).toBeGreaterThan(narrow);
  await expect(page.locator('.wall .tile[hidden]')).toHaveCount(0);
  await page.locator('.wall .tile[href*="?level="]:not([aria-hidden])').first().click();
  await expect(page).toHaveURL(/games\/amber\/\?level=\d+$/);
  await page.goBack();
  await expect(page.locator('.wall .tile')).toHaveCount(37);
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
