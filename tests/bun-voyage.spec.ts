import { expect, test, type Page } from '@playwright/test';
import { openGame, type GameHandle } from './helpers';

interface Snap {
  state: string;
  score: number;
  level: number;
  earned: number;
  goal: number;
  col: number;
  hands: string[];
  capacity: number;
  customers: { spot: number; want: string[]; patience: number }[];
  stations: { id: string; locked: boolean; slots: string[] }[];
  ticks: number;
}

const COL: Record<string, number> = { steamer: 0, grill: 1, greens: 2, pickle: 3, chili: 4, choco: 5, fryer: 6, tap: 7, blender: 8, bin: 9 };
const MAKER: Record<string, string> = { fries: 'fryer', fizz: 'tap', shake: 'blender' };

type Plan = { col: number; act: 'use' | 'serve' | 'wait' };

const compsOf = (key: string) => (key.startsWith('bao:') ? key.slice(4).split('+').filter(Boolean) : []);
const kindOf = (key: string) => key.split(':')[0];
const fits = (held: string, want: string) =>
  kindOf(held) === kindOf(want) && compsOf(held).every((c) => compsOf(want).includes(c));

/** A plain greedy cook: serve what is held, finish the bun in hand, keep the cookers fed. */
function plan(s: Snap): Plan | null {
  const guests = [...s.customers].sort((a, b) => a.patience - b.patience);
  const wants = guests.flatMap((g) => g.want.map((w) => ({ w, g })));
  const st = (id: string) => s.stations[COL[id]];
  const has = (id: string, state: string) => st(id).slots.includes(state);

  for (const h of s.hands) {
    const hit = wants.find(({ w }) => w === h);
    if (hit) return { col: hit.g.spot * 2 + (s.col === hit.g.spot * 2 + 1 ? 1 : 0), act: 'serve' };
  }
  for (const h of s.hands) {
    if (kindOf(h) !== 'bao') continue;
    const target = wants.find(({ w }) => fits(h, w));
    if (!target) return { col: COL.bin, act: 'use' };
    const missing = compsOf(target.w).filter((c) => !compsOf(h).includes(c));
    const toppings = missing.filter((c) => c !== 'patty');
    if (missing.includes('patty')) {
      if (has('grill', 'ready') || has('grill', 'burnt')) return { col: COL.grill, act: 'use' };
      if (!has('grill', 'cooking') && has('grill', 'empty')) return { col: COL.grill, act: 'use' };
      if (toppings.length) return { col: COL[toppings[0]], act: 'use' };
      return { col: COL.grill, act: 'wait' };
    }
    if (toppings.length) return { col: COL[toppings[0]], act: 'use' };
  }
  for (const h of s.hands) if (kindOf(h) !== 'bao' && !wants.some(({ w }) => w === h)) return { col: COL.bin, act: 'use' };
  for (const x of s.stations) if (x.slots.includes('burnt')) return { col: COL[x.id], act: 'use' };

  const need: Record<string, number> = { steamer: 0, grill: 0, fryer: 0, tap: 0, blender: 0 };
  for (const { w } of wants) {
    if (kindOf(w) === 'bao') {
      need.steamer++;
      if (compsOf(w).includes('patty')) need.grill++;
    } else need[MAKER[w]]++;
  }
  for (const h of s.hands) {
    if (kindOf(h) === 'bao') {
      need.steamer--;
      if (compsOf(h).includes('patty')) need.grill--;
    } else need[MAKER[h]]--;
  }
  const room = s.hands.length < s.capacity;
  if (room) {
    for (const { w } of wants) {
      const maker = kindOf(w) === 'bao' ? 'steamer' : MAKER[w];
      if (need[maker] > 0 && has(maker, 'ready') && !s.hands.some((h) => kindOf(h) === kindOf(w))) return { col: COL[maker], act: 'use' };
    }
  }
  let best: Plan | null = null;
  for (const maker of Object.keys(need)) {
    const x = st(maker);
    if (x.locked) continue;
    const supply = x.slots.filter((v) => v === 'cooking' || v === 'ready').length;
    if (need[maker] > supply && x.slots.includes('empty')) {
      if (!best || Math.abs(COL[maker] - s.col) < Math.abs(best.col - s.col)) best = { col: COL[maker], act: 'use' };
    }
  }
  if (best) return best;
  if (room) {
    for (const { w } of wants) {
      const maker = kindOf(w) === 'bao' ? 'steamer' : MAKER[w];
      if (has(maker, 'cooking')) return { col: COL[maker], act: 'wait' };
    }
  }
  return null;
}

/** Waits for the fixed-step loop to run a few updates so each tap lands in its own step. */
async function settle(page: Page, game: GameHandle): Promise<void> {
  const start = ((await game.state()) as unknown as Snap).ticks;
  await page.waitForFunction((t0) => (window.__arcade!.getState().ticks as number) >= t0 + 2, start);
}

/** Plays the current day with real key presses until the hatch closes and the last guest leaves. */
async function playDay(page: Page, game: GameHandle, maxMs = 240_000): Promise<void> {
  const until = Date.now() + maxMs;
  while (Date.now() < until) {
    const s = (await game.state()) as unknown as Snap;
    if (s.state !== 'playing') return;
    const p = plan(s);
    if (!p) {
      await page.waitForTimeout(80);
      continue;
    }
    if (p.col !== s.col) {
      await game.press(p.col > s.col ? 'ArrowRight' : 'ArrowLeft');
      await game.waitForState((n) => n.col !== s.col || n.state !== 'playing');
      continue;
    }
    if (p.act === 'wait') {
      await page.waitForTimeout(80);
      continue;
    }
    await game.press(p.act === 'serve' ? 'ArrowUp' : ' ');
    await settle(page, game);
  }
  throw new Error('day did not finish in time');
}

test('Bun Voyage: title, then a full Day 1 shift played with the keyboard', async ({ page }) => {
  test.setTimeout(180_000);
  const game = await openGame(page, 'bun-voyage');
  expect((await game.state()).state).toBe('title');
  await game.screenshot('bun-voyage-title');

  await page.waitForTimeout(300);
  await game.press(' ');
  await game.waitForState((s) => s.state === 'intro');
  expect((await game.state()).level).toBe(1);
  // The day card ignores input for a moment so a double tap cannot skip it.
  await page.waitForTimeout(500);
  await game.press(' ');
  await game.waitForState((s) => s.state === 'playing');

  await game.waitForState((s) => (s as unknown as Snap).customers.length > 0);
  let shot = false;
  const watcher = (async () => {
    await game.waitForState((s) => {
      const n = s as unknown as Snap;
      return n.state === 'playing' && n.earned > 0 && n.customers.length > 0 && n.hands.length > 0;
    }, 90_000);
    await game.screenshot('bun-voyage');
    shot = true;
  })();
  await playDay(page, game);
  await watcher;
  expect(shot).toBe(true);

  const end = await game.waitForState((s) => s.state === 'results' || s.state === 'lost');
  expect(end.state, 'the bot should clear Day 1').toBe('results');
  expect(end.score as number).toBeGreaterThan(0);

  const saved = JSON.parse((await page.evaluate(() => localStorage.getItem('flash-arcade:bun-voyage')))!);
  expect(saved.data.day).toBe(2);
  expect(saved.data.wallet).toBeGreaterThan(0);

  await page.waitForTimeout(1000);
  await game.press(' ');
  await game.waitForState((s) => s.state === 'shop' || s.state === 'intro');
  await game.screenshot('bun-voyage-shop');

  game.expectNoErrors();
});
