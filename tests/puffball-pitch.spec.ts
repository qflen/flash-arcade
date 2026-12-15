import { expect, test, type Page } from '@playwright/test';
import type { Phase, Status } from '../net/client/types.ts';
import sim, { LEFT, RIGHT, KICK, REGULATION, UNIT, type State } from '../games/puffball-pitch/sim/index.ts';
import { W as STAGE_W, H as STAGE_H } from '../games/puffball-pitch/art/pen.ts';
import type { Action, Target } from '../games/puffball-pitch/screens.ts';
import { multiplayer } from './multiplayer.ts';

interface Observation {
  status: Status;
  state: State | null;
  phases: Phase[];
  frames: number;
  screen: string;
  mode: string;
  difficulty: number;
  targets: Target[];
}

const slug = 'puffball-pitch';
const url = `games/${slug}/`;
const stage = '.stage > canvas';

function read(page: Page) {
  return page.evaluate(
    (selector) => document.querySelector<HTMLCanvasElement & { pitch: Observation }>(selector)?.pitch!,
    stage,
  );
}

// A live round opens on a full sixty seconds and its clock only ever counts play
// frames, so `time + tick` can only sit between regulation and one sixty frame
// celebration per goal scored. That holds whenever the driver gets to look, so
// the assertion never depends on how fast the harness caught up.
function live(state: State) {
  const goals = state.players[0].score + state.players[1].score;
  const held = state.time + state.tick - REGULATION;
  return {
    settled: state.locked === 3,
    live: state.time > 0,
    clock: held >= 0 && held <= 60 * goals,
  };
}

async function click(page: Page, action: Action) {
  await expect.poll(async () => (await read(page))?.targets.map((t) => t.action)).toContain(action);
  const t = (await read(page)).targets.find((t) => t.action === action)!;
  const bounds = (await page.locator(stage).boundingBox())!;
  const scale = Math.min(bounds.width / STAGE_W, bounds.height / STAGE_H);
  await page.mouse.click(
    bounds.x + bounds.width / 2 + (t.x - STAGE_W / 2) * scale,
    bounds.y + bounds.height / 2 + (t.y - STAGE_H / 2) * scale,
  );
}

multiplayer({
  slug,
  read,
  roundTimeout: 90_000,
  acceptInvite: (guest) => guest.getByRole('button', { name: 'Join party' }).click(),
  async action(page, action) {
    if (action !== 'rematch') await click(page, 'pause');
    await click(page, action);
  },
  async play(p1, p2) {
    await Promise.all(
      [p1, p2].map(async (page, seat) => {
        await expect.poll(async () => (await read(page)).screen).toBe('pick');
        await page.keyboard.press(`Digit${seat + 2}`);
        await expect.poll(async () => (await read(page)).state!.locked, { timeout: 15_000 }).toBe(3);
      }),
    );
    await Promise.all(
      [p1, p2].map((page) => expect.poll(async () => (await read(page)).screen, { timeout: 15_000 }).toBe('match')),
    );
    const clocks = await Promise.all([p1, p2].map(async (page) => (await read(page)).state!));
    for (const state of clocks) expect(live(state)).toEqual({ settled: true, live: true, clock: true });
    await Promise.all([p1.keyboard.down('d'), p1.keyboard.down('s'), p2.keyboard.down('ArrowLeft')]);
    const sample = async (page: Page) => (await read(page)).state!;
    await Promise.all(
      [p1, p2].map((page) =>
        expect
          .poll(async () => {
            const [a, b] = (await sample(page)).players;
            return [a.input, b.input, a.x > 245 * UNIT, b.x < 715 * UNIT];
          })
          .toEqual([RIGHT | KICK, LEFT, true, true]),
      ),
    );
    const projection = await sample(p1);
    while (!sim.result(projection) && projection.tick < 5400) {
      sim.applyInput(projection, 0, RIGHT | KICK);
      sim.applyInput(projection, 1, LEFT);
      sim.step(projection);
    }
    const expected = sim.result(projection);
    expect(expected).not.toBeNull();
    return expected!;
  },
});

test('same keyboard: taps, held movement, pause and main menu', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url);
  await click(page, 'instructions');
  await click(page, 'home');
  await click(page, 'two');
  await page.keyboard.press('w');
  await expect.poll(async () => (await read(page)).state!.players[0].y).toBeLessThan(394 * UNIT);
  await page.keyboard.down('d');
  await page.keyboard.down('ArrowLeft');
  await expect
    .poll(async () => {
      const [a, b] = (await read(page)).state!.players;
      return a.x > 275 * UNIT && b.x < 685 * UNIT;
    })
    .toBe(true);
  await click(page, 'pause');
  await expect.poll(async () => (await read(page)).screen).toBe('pause');
  const tick = (await read(page)).state!.tick;
  await page.keyboard.up('d');
  await page.keyboard.up('ArrowLeft');
  await click(page, 'sound');
  expect((await read(page)).state!.tick).toBe(tick);
  await click(page, 'resume');
  await expect.poll(async () => (await read(page)).state!.tick).toBeGreaterThan(tick);
  await page.keyboard.press('Escape');
  await click(page, 'home');
  await click(page, 'portal');
  await expect(page).toHaveURL(/\/flash-arcade\/$/);
  expect(errors).toEqual([]);
});

test('solo deep link offers three live CPU opponents', async ({ page }) => {
  await page.goto(url + '?mode=solo');
  for (const [level, action] of (['easy', 'normal', 'hard'] as const).entries()) {
    if (level) await click(page, 'difficulty');
    await click(page, action);
    await expect
      .poll(async () => {
        const { mode, difficulty, state } = await read(page);
        return [mode, difficulty, state?.players[1].x !== 715 * UNIT];
      })
      .toEqual(['solo', level, true]);
    await click(page, 'pause');
    await click(page, 'home');
  }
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
    expect((await read(page)).mode).toBe('practice');
    await guest.goto(url + '?mode=quickplay');
    for (const player of [page, guest]) {
      await expect.poll(async () => (await read(player))?.status.phase).toBe('playing');
      expect((await read(player)).mode).toBe('online');
    }
    await click(page, 'pause');
    await click(page, 'leave');
    await expect.poll(async () => (await read(guest)).status.phase).toBe('opponent-left');
  } finally {
    await guest.close();
  }
});
