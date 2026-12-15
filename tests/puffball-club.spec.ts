import { test, expect, type Page } from '@playwright/test';
import type { Lineup } from '../games/puffball-pitch/content';
import type { State } from '../games/puffball-pitch/sim';
import type { Records } from '../games/puffball-pitch/records';
import { recordKey } from '../games/puffball-pitch/records';
import type { Target } from '../games/puffball-pitch/screens';
import { W, H } from '../games/puffball-pitch/art/pen';

const url = 'games/puffball-pitch/';
const stage = '.stage > canvas';
type Club = {
  team: Lineup;
  records: Records;
  screen: string;
  state: State | null;
  difficulty: number;
  targets: Target[];
};
const read = (p: Page) =>
  p.locator(stage).evaluate((canvas) => (canvas as HTMLCanvasElement & { pitch: Club }).pitch);

async function click(page: Page, action: string) {
  await expect.poll(async () => (await read(page)).targets?.map((t) => t.action)).toContain(action);
  const t = (await read(page)).targets.find((target) => target.action === action)!;
  const bounds = (await page.locator(stage).boundingBox())!;
  const scale = Math.min(bounds.width / W, bounds.height / H);
  await page.mouse.click(
    bounds.x + bounds.width / 2 + (t.x - W / 2) * scale,
    bounds.y + bounds.height / 2 + (t.y - H / 2) * scale,
  );
}

test('coach runs on first launch; switches, Cup and cabinet survive a reload', async ({ page }) => {
  await page.goto(url);
  await click(page, 'home');
  await click(page, 'cup');
  await click(page, 'cycleLeft');
  await click(page, 'startLeg');
  await expect.poll(async () => (await read(page)).state?.players.map((p) => p.captain)).toEqual([1, 2]);
  await page.reload();
  await expect(page.locator(stage)).toHaveAttribute('aria-label', /title/);
  expect((await read(page)).records.coached).toBe(true);
  await page.evaluate(
    (key) => localStorage.setItem(key, JSON.stringify({ coached: true, leg: 2, skipper: 3, goals: 7 })),
    recordKey,
  );
  await page.reload();
  await click(page, 'cup');
  await click(page, 'startLeg');
  await expect
    .poll(async () => {
      const { state, records, difficulty } = await read(page);
      return [records.goals, state?.arena, difficulty, state?.players[0].captain];
    })
    .toEqual([7, 2, 2, 3]);
  await page.keyboard.press('Escape');
  await click(page, 'home');
  await click(page, 'trophies');
  await expect(page.locator(stage)).toHaveAttribute('aria-label', /trophies/);
});

test('a real captain tile opens the squad, and venue and side choices reach the pitch', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('./');
  await page.getByRole('link', { name: 'Puffball Pitch: Sprig', exact: true }).click();
  await click(page, 'arena');
  await expect.poll(async () => (await read(page)).team.arena).toBe(1);
  const team = (await read(page)).team;
  await click(page, 'two');
  await expect
    .poll(async () => {
      const s = (await read(page)).state;
      return [s?.arena, s?.players[0].captain, s?.players[1].captain];
    })
    .toEqual([1, team.left, team.right]);
  await expect.poll(async () => (await read(page)).state?.tick ?? 0).toBeGreaterThan(120);
  await page.goto(url + '?arena=beanpole-common&captain=morel');
  await expect(page.locator(stage)).toHaveAttribute('aria-label', /Beanpole Common/);
  expect((await read(page)).team).toEqual({ left: 3, right: 1, arena: 2 });
  expect(errors).toEqual([]);
});

test('a corrupt or unavailable save cannot block play', async ({ page }) => {
  await page.addInitScript(
    (key) => localStorage.setItem(key, '{"games":-1,"leg":100,"skipper":999}'),
    recordKey,
  );
  await page.goto(url);
  await click(page, 'home');
  const records = (await read(page)).records;
  expect([records.leg, records.skipper, records.games]).toEqual([0, 0, 0]);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('disabled');
      },
    }),
  );
  await page.reload();
  await click(page, 'home');
  await click(page, 'cup');
  await click(page, 'startLeg');
  await expect.poll(async () => (await read(page)).state?.tick ?? 0).toBeGreaterThan(5);
});
