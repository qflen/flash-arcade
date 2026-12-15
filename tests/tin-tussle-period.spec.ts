import { expect, test, type Page } from '@playwright/test';

const url = 'games/tin-tussle/';
const stage = '.stage > canvas';

interface Observed {
  screen: string;
  loading: number;
  draws: number;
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
  const drawn = () => page.evaluate((selector) => document.querySelector<HTMLCanvasElement & { tint: Observed }>(selector)!.tint.draws, stage);
  const settled = async (from: number) => {
    await expect.poll(() => drawn(), { timeout: 5000 }).toBeGreaterThan(from);
  };
  const full = await frame(page);
  expect((await read(page))?.quality).toBe(2);
  const before = await drawn();
  await press(page, 'quality');
  await expect.poll(async () => (await read(page))?.quality).toBe(0);
  await settled(before);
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
  // The target list is published with the frame that draws it, so read it until
  // the match screen's own footer has been drawn rather than racing that frame.
  await expect
    .poll(async () => (await read(page))!.targets.map((t) => t.action))
    .toEqual(expect.arrayContaining(['pause', 'sound', 'quality']));
});

test('the walls are drawn where the simulation collides', async ({ page }) => {
  await page.goto(url + '?mode=solo');
  await expect.poll(async () => (await read(page))?.targets.map((t) => t.action)).toContain('easy');
  await press(page, 'easy');
  await expect.poll(async () => (await read(page))?.screen).toBe('match');
  const wall = () =>
    page.evaluate((selector) => {
      const canvas = document.querySelector<HTMLCanvasElement & { tint: { state: { board: { walls: number[][] }; age: number } } }>(selector)!;
      const state = canvas.tint.state;
      if (!state || !state.age) return null;
      const ctx = canvas.getContext('2d')!;
      // the board is simulated on a 960x600 grid and drawn two thirds large at (32, 50)
      const px = (x: number) => 32 + (x - 48) * (canvas.width / 960);
      const py = (y: number) => 50 + (y - 72) * (canvas.width / 960);
      const luma = (x: number, y: number) => {
        const d = ctx.getImageData(Math.round(px(x)) - 1, Math.round(py(y)) - 1, 2, 2).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        return sum / (d.length / 4);
      };
      const on: number[] = [];
      const off: number[] = [];
      for (const [x, y, u, z] of state.board.walls) {
        const cx = 48 + ((x + u) / 2) * 72;
        const cy = 72 + ((y + z) / 2) * 72;
        const vertical = x === u;
        if (cy < 90 || cy > 560 || cx < 70 || cx > 890) continue;
        on.push(luma(cx, cy));
        off.push(luma(vertical ? cx + 26 : cx, vertical ? cy : cy + 26));
      }
      const sort = (list: number[]) => [...list].sort((a, b) => a - b);
      const median = (list: number[]) => sort(list)[Math.floor(list.length / 2)];
      return { on: median(on), off: median(off), count: on.length };
    }, stage);
  // The stage can still be resizing and the first play frame can land after the
  // match screen appears, so poll the measured property until the board is up.
  await expect
    .poll(
      async () => {
        const shot = await wall();
        return shot && shot.count > 8 ? Math.round(shot.off - shot.on) : null;
      },
      { message: 'a wall is drawn darker than the mat beside it' },
    )
    .toBeGreaterThan(30);
  expect((await wall())!.count).toBeGreaterThan(8);
});
