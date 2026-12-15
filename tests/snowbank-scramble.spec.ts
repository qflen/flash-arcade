import { expect, test, type Page } from '@playwright/test';
import type { Phase, Status } from '../net/client/types.ts';
import sim, { type State } from '../games/snowbank-scramble/sim/index.ts';
import { direction, hold } from './snowbank-solver.ts';
import { multiplayer } from './multiplayer.ts';

declare global {
  interface Window {
    snow: {
      screen: string; mode: string; status: Status; state: State | null;
      targets: { action: string | number; label: string }[]; frames: number; phases: Phase[]; best: number[]; trail: string[];
      quality: string; width: number; height: number;
      view: { ox: number; oy: number; scale: number };
      canvas: { w: number; h: number };
      beats: number;
    };
  }
}

const slug = 'snowbank-scramble';
const url = `games/${slug}/`;
const stage = '.stage > canvas';
const keys = [['KeyW', 'ArrowUp'], ['KeyD', 'ArrowRight'], ['KeyS', 'ArrowDown'], ['KeyA', 'ArrowLeft']];

const read = (page: Page) => page.evaluate(() => window.snow);
const where = (page: Page) => page.evaluate(() => ({
  screen: window.snow?.screen ?? null,
  phase: window.snow?.status.phase ?? null,
  left: window.snow?.state?.left ?? null,
  trail: window.snow?.trail?.slice(-8) ?? [],
}));

const screen = (page: Page, name: string) => page
  .waitForFunction(n => window.snow?.screen === n, name, { timeout: 30_000 })
  .catch(async error => {
    const seen = await Promise.all((cast.length ? cast : [page]).map(witness));
    throw new Error(`${String(error.message).split('\n')[0]} ${JSON.stringify(seen)}`);
  });

const witness = (page: Page) => where(page).catch(error => ({ error: String(error) }));

function snapped(state: State) {
  const s = structuredClone(state);
  for (const a of [...s.players, ...s.pests]) {
    a.x = Math.round(a.x);
    a.y = Math.round(a.y);
  }
  return s;
}

async function click(page: Page, label: string) {
  const target = await page
    .waitForFunction(name => window.snow?.targets.find(t => t.label === name), label, { timeout: 8000 })
    .catch(async error => {
      const each = await Promise.all(cast.map(p => p.evaluate(() => ({ screen: window.snow?.screen, labels: window.snow?.targets.map(t => t.label), trail: window.snow?.trail }))));
      throw new Error(`${error.message} ${JSON.stringify(each)}`);
    });
  const box = (await target.jsonValue()) as unknown as { x: number; y: number };
  const bounds = (await page.locator(stage).boundingBox())!;
  const { view, canvas } = await read(page);
  // Aim like a player: through the letterboxed transform the client actually rendered with.
  await page.mouse.click(
    bounds.x + ((view.ox + box.x * view.scale) * bounds.width) / canvas.w,
    bounds.y + ((view.oy + box.y * view.scale) * bounds.height) / canvas.h,
  );
}

const held: (string | null)[] = [null, null];
let cast: Page[] = [];

async function release(page: Page, seat: number) {
  if (!held[seat]) return;
  await page.keyboard.up(held[seat]!);
  held[seat] = null;
}

async function solve(pages: Page[], seats: number[], budget = 600, keep = 0) {
  // keep leaves that many finds buried so the caller can sample frames mid-round
  for (let n = 0; n < budget; n++) {
    const states = await Promise.all(pages.map(async page => (await read(page)).state));
    if (states.every(s => !s || sim.result(s))) break;
    if (n === 0) hold(states.find(Boolean)!, keep);
    if (keep && states.every(s => !s || s.left <= keep)) break;
    for (const [i, page] of pages.entries()) {
      const s = states[i];
      if (!s || sim.result(s)) {
        await release(page, seats[i]);
        continue;
      }
      const dir = direction(snapped(s), seats[i] as 0 | 1);
      const next = dir ? keys[dir - 1][seats[i]] : null;
      if (next !== held[seats[i]]) {
        await release(page, seats[i]);
        if (next) {
          await page.keyboard.down(next);
          held[seats[i]] = next;
        }
      }
    }
    await pages[0].waitForTimeout(90);
  }
  for (const [i, page] of pages.entries()) await release(page, seats[i]);
}

multiplayer({
  slug,
  read: async page => {
    const s = await page.evaluate(() => {
      const w = window.snow;
      if (!w) return null;
      return { status: w.status, phases: w.phases, frames: w.frames };
    });
    return s ?? { status: { phase: 'connecting' } as Status, phases: [], frames: 0 };
  },
  roundTimeout: 150_000,
  acceptInvite: guest => guest.getByRole('button', { name: 'Join party' }).click(),
  async action(page, action) {
    if (action === 'rematch') return click(page, 'REMATCH');
    if ((await read(page)).screen !== 'play') return click(page, 'MAIN MENU');
    await page.keyboard.press('Escape');
    await click(page, action === 'forfeit' ? 'FORFEIT' : 'LEAVE');
  },
  async play(p1, p2) {
    const pages = [p1, p2];
    cast = pages;
    // The chooser can still be on the lobby when the round context arrives, and a
    // press that lands before the map is listening is lost, so keep asking until
    // both seats are past the map instead of pressing once on an early sample.
    await Promise.all(pages.map(async page => {
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        const name = await page.evaluate(() => window.snow?.screen ?? null);
        if (name === 'play') return;
        if (name === 'map') await page.keyboard.press('Enter');
        await page.waitForTimeout(120);
      }
      throw new Error(`never left the map ${JSON.stringify(await witness(page))}`);
    }));
    await solve(pages, [0, 1], 460, 3);
    await Promise.all(pages.map(page =>
      page
        .waitForFunction(() => (window.snow.state?.left ?? 0) > 0, undefined, { timeout: 45_000 })
        .catch(async error => {
          const seen = await Promise.all(pages.map(p =>
            p.evaluate(() => ({ screen: window.snow?.screen, phase: window.snow?.status.phase, left: window.snow?.state?.left }))));
          throw new Error(`${error.message} ${JSON.stringify(seen)}`);
        })));
    for (const page of pages) await page.waitForTimeout(260);
    const held = await Promise.all(pages.map(async page => (await read(page)).state!));
    for (const state of held) {
      expect(state.left).toBeGreaterThan(0);
      expect(sim.result(state)).toBeNull();
    }
    return 'won';
  },
  async finish(p1, p2) {
    await solve([p1, p2], [0, 1], 120);
    await Promise.all([p1, p2].map(page => screen(page, 'results')));
  },
});

test('the preloader, the studio splash and the title come in order', async ({ page }) => {
  test.setTimeout(30_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => (window.snow?.trail ?? []).some(step => step.endsWith(':preload')));
  await screen(page, 'preload');
  const loading = await page.evaluate(() => document.querySelector('.stage canvas')!.getAttribute('aria-label'));
  expect(loading).toContain('preload');
  await screen(page, 'splash');
  await screen(page, 'title');
  const { targets, width, height } = await read(page);
  expect(width).toBe(550);
  expect(height).toBe(400);
  expect(targets.map(t => t.label)).toContain('PLAY');
  expect(targets.map(t => t.label)).toContain('MORE GAMES');
  expect(targets.map(t => t.label)).toContain('QUALITY HIGH');
  await expect(page.locator('.stage canvas')).toHaveCSS('width', '550px');
  expect(errors).toEqual([]);
});

test('a small desktop frame scales the whole stage down instead of cropping it', async ({ page }) => {
  test.setTimeout(40_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewportSize({ width: 660, height: 900 });
  await page.goto(url + '?mode=solo&nointro');
  await screen(page, 'map');
  const { view } = await read(page);
  expect(view.scale).toBeLessThan(1);
  expect(view.ox).toBeGreaterThanOrEqual(0);
  expect(view.oy).toBeGreaterThanOrEqual(0);
  // The HUD and shelf must still be on screen, and a stake must still be clickable.
  const box = (await page.locator(stage).boundingBox())!;
  expect(box.height).toBeGreaterThan(200);
  await click(page, 'Plot 1');
  await screen(page, 'play');
  await page.keyboard.press('Escape');
  await screen(page, 'pause');
  await click(page, 'RESUME');
  await screen(page, 'play');
  expect(errors).toEqual([]);
});

test('quality, sound and music are remembered between visits', async ({ page }) => {
  test.setTimeout(30_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url + '?nointro');
  await screen(page, 'title');
  await click(page, 'QUALITY HIGH');
  await expect.poll(async () => (await read(page)).quality).toBe('low');
  await click(page, 'QUALITY LOW');
  await expect.poll(async () => (await read(page)).quality).toBe('medium');
  await click(page, 'SOUND ON');
  await click(page, 'MUSIC ON');
  const beat0 = (await read(page)).beats;
  await page.waitForTimeout(600);
  const beat1 = (await read(page)).beats;
  // The music clock keeps scheduling while it is muted, so unmuting never needs a reload.
  expect(beat1).toBeGreaterThan(beat0);
  const saved = await page.evaluate(() => ({ ...localStorage }));
  expect(saved['snowbank-quality']).toBe('medium');
  expect(saved['snowbank-mute']).toBe('1');
  expect(saved['snowbank-music']).toBe('0');
  await page.goto(url + '?nointro');
  await screen(page, 'title');
  const after = await read(page);
  expect(after.quality).toBe('medium');
  expect(after.targets.map(t => t.label)).toContain('SOUND OFF');
  expect(after.targets.map(t => t.label)).toContain('MUSIC OFF');
  expect(errors).toEqual([]);
});

test('solo digs, raises snow, collects and saves a rank', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await screen(page, 'splash');
  await screen(page, 'title');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await screen(page, 'map');
  await page.keyboard.press('Enter');
  await screen(page, 'play');
  const before = (await read(page)).state!;
  const walls = (state: State) => [...state.ground].filter(v => v & 1).length;
  await page.keyboard.down('KeyA');
  await page.waitForFunction(() => window.snow.state?.players[0].x === 0, undefined, { timeout: 6000 });
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.snow.state?.players[0].y === 0, undefined, { timeout: 8000 });
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyA');
  await page.keyboard.press('KeyD');
  await page.keyboard.press('Space');
  await expect.poll(async () => walls((await read(page)).state!)).toBeGreaterThan(walls(before));
  await page.waitForTimeout(240);
  await page.keyboard.press('Space');
  await expect.poll(async () => walls((await read(page)).state!)).toBe(walls(before));
  await page.keyboard.press('Escape');
  await screen(page, 'pause');
  const tick = (await read(page)).state!.tick;
  await page.keyboard.press('Enter');
  await screen(page, 'play');
  await expect.poll(async () => (await read(page)).state!.tick).toBeGreaterThan(tick);
  await solve([page], [0]);
  await screen(page, 'results');
  expect((await read(page)).status.result).toBe('won');
  await page.goto(url + '?mode=solo&nointro');
  await screen(page, 'map');
  const { best } = await read(page);
  expect(best[0]).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('the allotment map holds locked plots until the one before is cleared', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url + '?mode=solo&nointro');
  await screen(page, 'map');
  await page.keyboard.press('ArrowRight');
  const locked = await read(page);
  expect(locked.targets.map(t => t.label)[1]).toBe('Plot 2');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect((await read(page)).screen).toBe('map');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await screen(page, 'play');
  expect((await read(page)).state!.level).toBe(0);
  await page.goto(url + '?mode=solo&level=2&nointro');
  await screen(page, 'map');
  await page.goto(url + '?mode=solo&level=1&nointro');
  await screen(page, 'play');
  expect((await read(page)).state!.level).toBe(0);
  expect(errors).toEqual([]);
});

test('two moles share one keyboard and clear the first plot', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url + '?nointro');
  await screen(page, 'title');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await screen(page, 'map');
  await page.keyboard.press('Enter');
  await screen(page, 'play');
  const start = (await read(page)).state!;
  expect(start.players).toHaveLength(2);
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => {
    const [a, b] = (await read(page)).state!.players;
    return a.x > start.players[0].x && b.x < start.players[1].x;
  }).toBe(true);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('ArrowLeft');
  await solve([page, page], [0, 1]);
  await screen(page, 'results');
  expect(errors).toEqual([]);
});

test('First frost runs at 55 fps or better with 4x CPU slowdown', { tag: '@perf' }, async ({ page }, info) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(url + '?mode=solo&nointro');
  await page.waitForFunction(() => window.snow?.screen === 'map');
  await page.keyboard.press('Enter');
  await screen(page, 'play');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Space');
  await page.waitForFunction(() => window.snow.frames > 40);
  const fps = await page.evaluate(async () => {
    const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
    const first = await frame(), before = window.snow.frames;
    let last = first;
    for (let i = 0; i < 180; i++) last = await frame();
    return (window.snow.frames - before) * 1000 / (last - first);
  });
  await info.attach('fps-4x', { body: JSON.stringify(fps), contentType: 'application/json' });
  expect(fps).toBeGreaterThan(55);
});

test('a solo warmup hands over to the queued Quickplay partner', async ({ browser, page, baseURL }) => {
  test.setTimeout(70_000);
  const guest = await browser.newPage({ baseURL });
  try {
    await page.goto(url + '?mode=quickplay&nointro');
    await expect.poll(async () => (await read(page))?.status.phase, { timeout: 42_000 }).toBe('still-searching');
    await click(page, 'PLAY SOLO');
    await expect.poll(async () => (await read(page)).screen).toBe('play');
    expect((await read(page)).mode).toBe('practice');
    await guest.goto(url + '?mode=quickplay&nointro');
    for (const player of [page, guest]) {
      await expect.poll(async () => (await read(player))?.status.phase).toBe('playing');
      await screen(player, 'play');
    }
    await page.keyboard.press('Escape');
    await click(page, 'LEAVE');
    await expect.poll(async () => (await read(guest)).status.phase).toBe('opponent-left');
  } finally {
    await guest.close();
  }
});
