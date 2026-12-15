import { expect, test, type Page } from '@playwright/test';

const url = 'games/tin-tussle/';
const stage = '.stage > canvas';

interface Observed {
  screen: string;
  loading: number;
  quality: 0 | 1 | 2;
  music: boolean;
  muted: boolean;
  targets: { action: string; x: number; y: number; w: number; h: number }[];
}

const read = (page: Page) =>
  page.evaluate((selector) => {
    const canvas = document.querySelector<HTMLCanvasElement & { tint?: Observed }>(selector);
    return canvas?.tint ?? null;
  }, stage);

/** The tint hook exists once the game has mounted, which is a tick after the page loads. */
const mounted = async (page: Page) => {
  await expect.poll(async () => (await read(page)) !== null, { timeout: 10_000 }).toBe(true);
};

async function press(page: Page, action: string) {
  await expect.poll(async () => (await read(page))?.targets.map((t) => t.action)).toContain(action);
  const target = (await read(page))!.targets.find((t) => t.action === action)!;

  const box = (await page.locator(stage).boundingBox())!;
  const size = await page.evaluate((selector) => {
    const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
    return { w: canvas.width, h: canvas.height };
  }, stage);
  const scale = Math.min(box.width / size.w, box.height / size.h);
  await page.mouse.click(
    box.x + box.width / 2 + (target.x - size.w / 2) * scale,
    box.y + box.height / 2 + (target.y - size.h / 2) * scale,
  );
}

const frame = (page: Page) =>
  page.evaluate((selector) => {
    const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
    const ctx = canvas.getContext('2d')!;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 0;
    for (let i = 0; i < data.length; i += 97) hash = (hash * 31 + data[i]) >>> 0;
    return hash;
  }, stage);

test('the preloader does real work, the splash follows it, and a hook can skip both', async ({ page }) => {
  await page.goto(url);
  await mounted(page);
  await expect.poll(async () => (await read(page))?.screen, { timeout: 8000 }).toBe('loading');
  const first = (await read(page))!;
  expect(first.loading).toBeLessThan(1);
  await expect.poll(async () => (await read(page))?.screen, { timeout: 8000 }).toBe('splash');
  await expect.poll(async () => (await read(page))?.screen, { timeout: 8000 }).toBe('title');
  expect((await read(page))?.loading).toBe(1);

  await page.goto(url + '?intro=off');
  await mounted(page);
  expect((await read(page))?.screen).toBe('title');
});

test('the picture setting really changes the frame and is remembered', async ({ page }) => {
  await page.goto(url + '?intro=off');
  await expect.poll(async () => (await read(page))?.screen).toBe('title');
  const full = await frame(page);
  expect((await read(page))?.quality).toBe(2);
  await press(page, 'quality');
  await expect.poll(async () => (await read(page))?.quality).toBe(0);
  const flat = await frame(page);
  expect(flat, 'low drops the blurred filters, so the frame changes').not.toBe(full);
  await page.reload();
  await expect.poll(async () => (await read(page))?.screen).toBe('title');
  expect((await read(page))?.quality, 'the setting survives a reload').toBe(0);
  await press(page, 'quality');
  await expect.poll(async () => (await read(page))?.quality).toBe(1);
});

test('sound and music are separate toggles and both are remembered', async ({ page }) => {
  await page.goto(url + '?intro=off');
  await expect.poll(async () => (await read(page))?.screen).toBe('title');
  await mounted(page);
  const start = (await read(page))!;
  expect([start.muted, start.music]).toEqual([false, true]);
  await press(page, 'music');
  await expect.poll(async () => (await read(page))?.music).toBe(false);
  expect((await read(page))?.muted).toBe(false);
  await press(page, 'sound');
  await expect.poll(async () => (await read(page))?.muted).toBe(true);
  expect((await read(page))?.music).toBe(false);
  await page.reload();
  await expect.poll(async () => (await read(page))?.screen).toBe('title');
  const kept = (await read(page))!;
  expect([kept.muted, kept.music]).toEqual([true, false]);
  await press(page, 'sound');
  await press(page, 'music');
  await expect.poll(async () => {
    const now = await read(page);
    return [now?.muted, now?.music];
  }).toEqual([false, true]);
});

test('the footer carries the toggles while a match is running', async ({ page }) => {
  await page.goto(url + '?mode=solo');
  await expect.poll(async () => (await read(page))?.targets.map((t) => t.action)).toContain('easy');
  await press(page, 'easy');
  await expect.poll(async () => (await read(page))?.screen).toBe('match');
  const actions = (await read(page))!.targets.map((t) => t.action);
  expect(actions).toEqual(expect.arrayContaining(['pause', 'sound', 'quality']));
});
