import { expect, test, type Page } from '@playwright/test';
import type { Phase, Status } from '../net/client/types.ts';
import type { State } from '../games/volt-and-moss/sim/index.ts';
import { levels } from '../games/volt-and-moss/sim/levels.ts';
import { multiplayer } from './multiplayer.ts';

declare global {
  interface Window {
    volt: { status: Status; phases: Phase[]; frames: number; state: State; screen: string; active: number };
  }
}

const read = (page: Page) => page.evaluate(() => window.volt);
const screen = (page: Page, name: string) => page.waitForFunction(n => window.volt?.screen === n, name);

async function firstLevel(page: Page) {
  await screen(page, 'levels');
  await page.keyboard.press('Enter');
}

async function runLane(page: Page, seat: 0 | 1, move: string, jump: string) {
  await page.keyboard.down(move);
  await page.waitForFunction(i => window.volt.state.heroes[i].x >= 510, seat);
  await page.keyboard.down(jump);
  await page.waitForFunction(i => window.volt.state.heroes[i].x >= 846, seat);
  await page.keyboard.up(move);
  await page.keyboard.up(jump);
}

async function settleInDoor(page: Page, seat: 0 | 1) {
  const [x, floor] = levels[0].exits[seat];
  for (let i = 0; i < 12; i++) {
    const { state } = await read(page);
    if (state.phase === 'clear') return;
    await page.waitForFunction(tick => window.volt.state.phase === 'clear' || window.volt.state.ticks >= tick, state.ticks + 21);
    const settled = (await read(page)).state;
    if (settled.phase === 'clear') return;
    const h = settled.heroes[seat];
    if (Math.abs(h.x - x) > 29) await page.keyboard.press(h.x < x ? 'ArrowRight' : 'ArrowLeft', { delay: 96 });
    else if (h.grounded && h.y > floor) await page.keyboard.press('ArrowUp', { delay: 390 });
  }
}

test('solo swaps, clears, records ranks and unlocks the next breaker after reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('games/volt-and-moss/?mode=solo');
  await screen(page, 'play');
  await runLane(page, 0, 'KeyD', 'KeyW');
  await page.keyboard.press('Space');
  await runLane(page, 1, 'ArrowRight', 'ArrowUp');
  await screen(page, 'results');
  expect((await read(page)).state.heroes.map(h => h.gems)).toEqual([7, 7]);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await screen(page, 'levels');
  await page.keyboard.press('Enter');
  await screen(page, 'play');
  await runLane(page, 0, 'KeyD', 'KeyW');
  await page.keyboard.press('Space');
  await runLane(page, 1, 'ArrowRight', 'ArrowUp');
  await screen(page, 'results');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await screen(page, 'title');
  await page.keyboard.press('Enter');
  await screen(page, 'mode');
  await page.reload();
  await screen(page, 'play');
  expect((await read(page)).state.level).toBe(1);
  expect(errors).toEqual([]);
});

test('title, instructions, and independent shared-keyboard controls', async ({ page }) => {
  await page.goto('games/volt-and-moss/');
  await screen(page, 'title');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await screen(page, 'help');
  await page.keyboard.press('Escape');
  await screen(page, 'title');
  await page.keyboard.press('Enter');
  await screen(page, 'mode');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await firstLevel(page);
  await screen(page, 'play');
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => window.volt.state.heroes[0].x > 102 && window.volt.state.heroes[1].y < 490);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('Escape');
  await screen(page, 'menu');
  await page.keyboard.press('Enter');
  await screen(page, 'play');
});

test('Switchyard movement at 4x CPU slowdown', { tag: '@perf' }, async ({ page }, info) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('games/volt-and-moss/?mode=solo');
  await page.waitForFunction(() => window.volt?.frames > 30);
  const rate = page.evaluate(async () => {
    const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
    const start = await frame(), before = window.volt.frames;
    let end = start;
    for (let i = 0; i < 180; i++) end = await frame();
    return (window.volt.frames - before) * 1000 / (end - start);
  });
  await runLane(page, 0, 'KeyD', 'KeyW');
  const fps = await rate;
  await info.attach('moving-fps-4x', { body: JSON.stringify(fps), contentType: 'application/json' });
  expect(fps).toBeGreaterThan(55);
});

test('all four banks respect saved progress and launch the requested solo circuit', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('games/volt-and-moss/?level=20');
  await screen(page, 'levels');
  await page.evaluate(() => localStorage.setItem('volt-and-moss:breakers', JSON.stringify(
    Array.from({ length: 19 }, () => ({ time: 1100, gems: 5 })),
  )));
  await page.reload();
  await screen(page, 'play');
  expect((await read(page)).state.level).toBe(19);
  await page.keyboard.press('Escape');
  await screen(page, 'menu');
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await screen(page, 'levels');
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await screen(page, 'play');
  expect((await read(page)).state.level).toBe(10);
  await page.goto('games/volt-and-moss/?mode=solo&level=6');
  await screen(page, 'play');
  expect((await read(page)).state.level).toBe(5);
  expect(errors).toEqual([]);
});

multiplayer({
  slug: 'volt-and-moss',
  read: page => page.evaluate(() => {
    if (!window.volt) return { status: { phase: 'connecting' as const }, frames: 0, phases: [] };
    const { status, frames, phases } = window.volt;
    return { status, frames, phases };
  }),
  acceptInvite: guest => guest.getByRole('button', { name: 'Join party' }).click(),
  async play(volt, moss) {
    const pages = [volt, moss];
    if ((await read(volt)).phases.includes('hosting')) await firstLevel(volt);
    await Promise.all(pages.map(page => screen(page, 'play')));
    await Promise.all(pages.map(page => page.keyboard.down('ArrowRight')));
    await Promise.all(pages.map(page => page.waitForFunction(() => window.volt.state.heroes.every(h => h.x > 150))));
    await Promise.all(pages.map(page => page.keyboard.up('ArrowRight')));
    return 'won';
  },
  async finish(p1, p2) {
    await Promise.all([p1, p2].map(async (page, i) => {
      await runLane(page, i ? 1 : 0, 'ArrowRight', 'ArrowUp');
      await settleInDoor(page, i ? 1 : 0);
      await screen(page, 'results');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
    }));
  },
  async action(page, name) {
    if (name === 'leave') {
      await page.keyboard.press('Escape');
      await screen(page, 'menu');
      for (let j = 0; j < 3; j++) await page.keyboard.press('ArrowDown');
    } else if (name === 'forfeit') {
      await firstLevel(page);
      await screen(page, 'play');
      await page.keyboard.press('Escape');
      await screen(page, 'menu');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
    } else await screen(page, 'lobby');
    await page.keyboard.press('Enter');
  },
});

test.describe('wall tiles on a 2x display', () => {
  test.use({ deviceScaleFactor: 2, viewport: { width: 1000, height: 800 } });

  test('every laid-out tile paints its whole canvas at high density', async ({ page }) => {
    await page.goto('./');
    await page.locator('a[aria-label="Volt & Moss"]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const tiles = [...document.querySelectorAll('a[aria-label^="Volt & Moss"] canvas.art')] as HTMLCanvasElement[];
      return tiles.length === 25 && tiles.every(canvas => canvas.clientWidth === 0 || canvas.width > 0);
    });
    const tiles = await page.evaluate(() => [...document.querySelectorAll('a[aria-label^="Volt & Moss"] canvas.art')]
      .filter(canvas => canvas.clientWidth > 0)
      .map(canvas => {
        const art = canvas as HTMLCanvasElement;
        const { width, height } = art;
        const data = art.getContext('2d')!.getImageData(0, 0, width, height).data;
        let left = width, top = height, right = -1, bottom = -1;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          if (data[(y * width + x) * 4 + 3] > 8) {
            left = Math.min(left, x); top = Math.min(top, y);
            right = Math.max(right, x); bottom = Math.max(bottom, y);
          }
        }
        return { density: width / art.clientWidth, painted: right < 0 ? 0 : ((right - left + 1) / width) * ((bottom - top + 1) / height) };
      }));
    expect(tiles.length).toBeGreaterThanOrEqual(20);
    for (const tile of tiles) {
      expect(tile.density).toBeCloseTo(2, 1);
      expect(tile.painted).toBeGreaterThan(0.98);
    }
  });
});
