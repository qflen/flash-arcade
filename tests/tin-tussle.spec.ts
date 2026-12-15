import { expect, test, type Page } from '@playwright/test';
import type { Phase, Status } from '../net/client/types.ts';
import { DOWN, FIRE, LEFT, RIGHT, UP, type State } from '../games/tin-tussle/sim/index.ts';
import { cpu } from '../games/tin-tussle/cpu.ts';
import type { Action, Screen, Target } from '../games/tin-tussle/screens.ts';
import { multiplayer } from './multiplayer.ts';

interface Observation {
  status: Status;
  state: State | null;
  phases: Phase[];
  frames: number;
  screen: Screen;
  mode: 'solo' | 'two' | 'online';
  difficulty: number;
  targets: Target[];
}

const slug = 'tin-tussle';
const url = `games/${slug}/`;
const stage = '.stage > canvas';

function read(page: Page) {
  return page.evaluate(
    (selector) => document.querySelector<HTMLCanvasElement & { tint: Observation }>(selector)?.tint!,
    stage,
  );
}

async function click(page: Page, action: Action) {
  await expect.poll(async () => (await read(page))?.targets.map((t) => t.action)).toContain(action);
  const t = (await read(page)).targets.find((t) => t.action === action)!;
  const bounds = (await page.locator(stage).boundingBox())!;
  const size = await page.evaluate((selector) => {
    const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
    return { w: canvas.width, h: canvas.height };
  }, stage);
  const scale = Math.min(bounds.width / size.w, bounds.height / size.h);
  await page.mouse.click(
    bounds.x + bounds.width / 2 + (t.x - size.w / 2) * scale,
    bounds.y + bounds.height / 2 + (t.y - size.h / 2) * scale,
  );
}

const keyOf: [number, string][] = [
  [UP, 'w'],
  [DOWN, 's'],
  [LEFT, 'a'],
  [RIGHT, 'd'],
  [FIRE, ' '],
];

async function hold(page: Page, bits: number, held: Set<string>) {
  for (const [bit, key] of keyOf) {
    const want = (bits & bit) !== 0;
    if (want && !held.has(key)) {
      await page.keyboard.down(key);
      held.add(key);
    }
    if (!want && held.has(key)) {
      await page.keyboard.up(key);
      held.delete(key);
    }
  }
}

multiplayer({
  slug,
  read,
  roundTimeout: 150_000,
  acceptInvite: (guest) => guest.getByRole('button', { name: 'Join party' }).click(),
  async action(page, action) {
    if (action === 'rematch') return click(page, 'rematch');
    await click(page, 'pause');
    await click(page, action === 'forfeit' ? 'forfeit' : 'home');
  },
  async play(p1, p2) {
    await Promise.all([p1.keyboard.down('w'), p1.keyboard.down('a'), p2.keyboard.down('d')]);
    await Promise.all(
      [p1, p2].map((page) =>
        expect
          .poll(async () => {
            const state = (await read(page)).state!;
            return [state.tanks[0].input, state.tanks[1].input];
          })
          .toEqual([UP | LEFT, RIGHT]),
      ),
    );
    await Promise.all([p1.keyboard.up('w'), p1.keyboard.up('a'), p2.keyboard.up('d')]);

    return 'p1';
  },
  async finish(p1, p2) {
    const heldOne = new Set<string>(), heldTwo = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      const [one, two] = await Promise.all([read(p1), read(p2)]);
      if (one.status.phase !== 'playing' && one.status.phase !== 'connecting') break;
      if (one.state) await hold(p1, cpu(one.state, 2, 0), heldOne);
      if (two.state) await hold(p2, cpu(two.state, 2, 1) & ~FIRE, heldTwo);
      await p1.waitForTimeout(40);
    }
    await Promise.all([hold(p1, 0, heldOne), hold(p2, 0, heldTwo)]);
  },
});

test('same keyboard: both toys answer their own keys, pause holds the clock', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION/.test(m.text())) errors.push(m.text());
  });
  await page.goto(url);
  await click(page, 'play');
  await click(page, 'two');
  await page.keyboard.down('w');
  await page.keyboard.down('ArrowRight');
  await expect
    .poll(async () => {
      const [tig, fin] = (await read(page)).state!.tanks;
      return [tig.input, fin.input];
    })
    .toEqual([UP, RIGHT]);
  await page.keyboard.up('w');
  await page.keyboard.up('ArrowRight');
  await expect.poll(async () => (await read(page)).mode).toBe('two');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await read(page)).screen).toBe('pause');
  const tick = (await read(page)).state!.tick;
  await page.waitForTimeout(300);
  expect((await read(page)).state!.tick).toBe(tick);
  await click(page, 'resume');
  await expect.poll(async () => (await read(page)).state!.tick).toBeGreaterThan(tick);
  await page.keyboard.press('Escape');
  await click(page, 'home');
  await expect.poll(async () => (await read(page)).screen).toBe('title');
  expect(errors).toEqual([]);
});

test('solo deep link offers three rarities and starts each one', async ({ page }) => {
  await page.goto(url + '?mode=solo');
  for (const [level, action] of (['easy', 'normal', 'hard'] as const).entries()) {
    if (level) {
      await page.keyboard.press('Escape');
      await click(page, 'home');
      await click(page, 'play');
      await click(page, 'cpu');
    }
    await click(page, action);
    await expect
      .poll(async () => {
        const { mode, difficulty, screen, state } = await read(page);
        return [mode, difficulty, screen, state!.tanks.length];
      })
      .toEqual(['solo', level, 'match', 2]);

  }
});

test('a shell leaves the muzzle, kills and restarts on a fresh board', async ({ page }) => {
  await page.goto(url + '?mode=solo');
  await click(page, 'easy');
  await expect.poll(async () => (await read(page)).state?.age ?? 0).toBeGreaterThan(40);
  await page.keyboard.press(' ');
  await expect.poll(async () => (await read(page)).state!.balls.length).toBeGreaterThan(0);
  const first = (await read(page)).state!;
  await expect
    .poll(async () => (await read(page)).state!.balls.length === 0 || (await read(page)).state!.tanks.some((t) => t.score > 0), {
      timeout: 20_000,
    })
    .toBe(true);
  const score = (await read(page)).state!.tanks.map((t) => t.score).join('-');
  expect(score).not.toBe('0-0');
  expect(first.seed).toBeGreaterThan(0);
});

test('a CPU warmup hands off to the queued Quickplay match', async ({ browser, page, baseURL }) => {
  test.setTimeout(60_000);
  const guest = await browser.newPage({ baseURL });
  try {
    await page.goto(url + '?mode=quickplay');
    await expect
      .poll(async () => (await read(page))?.status.phase, { timeout: 42_000 })
      .toBe('still-searching');
    await click(page, 'practice');
    await expect.poll(async () => (await read(page)).state?.tick ?? 0).toBeGreaterThan(30);
    await guest.goto(url + '?mode=quickplay');
    for (const player of [page, guest]) {
      await expect.poll(async () => (await read(player))?.status.phase).toBe('playing');
      expect((await read(player)).mode).toBe('online');
    }

    const seats = await Promise.all([read(page), read(guest)]);
    const warm = seats[0].status.seat === 0 ? page : guest;
    const rival = warm === page ? guest : page;
    const tickBefore = (await read(warm)).state!.tick;
    await warm.keyboard.down('w');
    try {
      await expect
        .poll(async () => (await read(rival)).state!.tanks[0].input, { timeout: 5000 })
        .toBe(UP);
      await expect.poll(async () => (await read(warm)).state!.tanks[0].input, { timeout: 5000 }).toBe(UP);
      await expect.poll(async () => (await read(warm)).state!.tick, { timeout: 5000 }).toBeGreaterThan(tickBefore + 10);
    } finally {
      await warm.keyboard.up('w');
    }
    await expect.poll(async () => (await read(rival)).state!.tanks[0].input, { timeout: 5000 }).toBe(0);

    await click(page, 'pause');
    await click(page, 'home');
    await expect.poll(async () => (await read(guest)).status.phase).toBe('opponent-left');
  } finally {
    await guest.close();
  }
});

test('the blue toy stays readable against the walls and the rug', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(url + '?mode=solo&rarity=hard');
  await click(page, 'hard');
  await expect.poll(async () => (await read(page)).screen, { timeout: 20_000 }).toBe('match');
  const seen: number[] = [];
  const turns = ['w', 'd', 'w', 'a', 's', 'd'];
  for (let i = 0; i < 90 && seen.length < 16; i++) {
    const turn = turns[i % turns.length];
    await page.keyboard.down(turn);
    await page.waitForTimeout(240);
    await page.keyboard.up(turn);
    if (i % 3 === 1) {
      await page.keyboard.down(' ');
      await page.waitForTimeout(40);
      await page.keyboard.up(' ');
    }
    const measured = await page.evaluate((selector) => {
      const canvas = document.querySelector<HTMLCanvasElement & { tint: { state: State | null; screen: string } }>(selector)!;
      const state = canvas.tint.state;
      if (!state || canvas.tint.screen !== 'match' || state.wait > 0 || state.age < 60) return null;
      const ctx = canvas.getContext('2d')!;
      // the 960x600 board is drawn two thirds large at (32, 50) on the 640x480 stage
      const px = (x: number) => 32 + (x - 48) * (canvas.width / 960);
      const py = (y: number) => 50 + (y - 72) * (canvas.width / 960);
      const fin = state.tanks[1];
      const sample = (x: number, y: number) => {
        const d = ctx.getImageData(Math.round(px(x)) - 2, Math.round(py(y)) - 2, 4, 4).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        return sum / (d.length / 4);
      };
      const hull: number[] = [];
      for (let a = 0; a < 8; a++) hull.push(sample(fin.x - Math.cos(a * 1.4) * 5, fin.y - Math.sin(a * 1.4) * 5));
      const ring: number[] = [];
      for (let a = 0; a < 8; a++) ring.push(sample(fin.x + Math.cos(a * 1.4) * 26, fin.y + Math.sin(a * 1.4) * 26));
      const mean = (v: number[]) => v.reduce((n, x) => n + x, 0) / v.length;
      return Math.abs(mean(hull) - mean(ring));
    }, stage);
    if (measured !== null) seen.push(measured);
  }
  expect(seen.length).toBeGreaterThanOrEqual(8);
  const sorted = [...seen].sort((a, b) => a - b);
  const solid = sorted.filter((v) => v > 12).length;
  expect(solid / sorted.length).toBeGreaterThan(0.8);
  expect(sorted[Math.floor(sorted.length / 2)]).toBeGreaterThan(20);
});

test('the arena holds 55 fps with the CPU slowed four times', { tag: '@perf' }, async ({ page }, info) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(url + '?mode=solo');
  await click(page, 'normal');
  await expect.poll(async () => (await read(page)).screen, { timeout: 20_000 }).toBe('match');
  await page.keyboard.down('w');
  await page.keyboard.down(' ');
  await page.waitForFunction((selector) => document.querySelector<HTMLCanvasElement & { tint: { frames: number } }>(selector)!.tint.frames > 40, stage);
  const measure = () =>
    page.evaluate(async (selector) => {
      const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
      const tint = () => document.querySelector<HTMLCanvasElement & { tint: { frames: number } }>(selector)!.tint.frames;
      const first = await frame();
      const before = tint();
      let last = first;
      for (let i = 0; i < 180; i++) last = await frame();
      return ((tint() - before) * 1000) / (last - first);
    }, stage);
  const four = await measure();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const six = await measure();
  await page.keyboard.up('w');
  await page.keyboard.up(' ');
  await info.attach('fps', { body: JSON.stringify({ four, six }), contentType: 'application/json' });
  expect(four).toBeGreaterThan(55);
  expect(six).toBeGreaterThan(40);
});
