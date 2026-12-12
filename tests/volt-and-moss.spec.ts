import { expect, test, type Page } from '@playwright/test';
import { openGame, type GameHandle } from './helpers';
import { LEVELS } from '../games/volt-and-moss/levels';
import { RECOVERIES, SOLUTIONS } from '../games/volt-and-moss/solutions';
import { solve } from '../games/volt-and-moss/solver';

const SLUG = 'volt-and-moss';

interface Hero {
  x: number;
  y: number;
  exitX: number;
  alive: boolean;
  grounded: boolean;
  atExit: boolean;
}

test.describe('every level is finishable', () => {
  for (const [i, def] of LEVELS.entries()) {
    test(`level ${i + 1} "${def.name}" has a scripted solve that takes every gem within par`, () => {
      const script = SOLUTIONS[i];
      expect(script, 'missing scripted solve').toBeDefined();
      const r = solve(def, script);
      expect(r.error, r.error).toBeUndefined();
      expect(r.died, r.died).toBeUndefined();
      expect(r.cleared).toBe(true);
      expect(r.gems).toBe(r.gemTotal);
      expect(r.seconds).toBeLessThanOrEqual(def.par);
    });
  }
});

test.describe('levels cannot trap their players', () => {
  for (const r of RECOVERIES) {
    test(`level ${r.level}: ${r.what}`, () => {
      const res = solve(LEVELS[r.level - 1], r.script);
      expect(res.error, res.error).toBeUndefined();
      expect(res.died, res.died).toBeUndefined();
      expect(res.cleared).toBe(true);
    });
  }
});

const KEYS = {
  volt: { left: 'a', right: 'd', jump: 'w' },
  moss: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp' },
} as const;

async function hero(game: GameHandle, who: 'volt' | 'moss'): Promise<Hero> {
  return (await game.state())[who] as Hero;
}

/**
 * Steers one hero to its exit with real key presses: run toward the door, hop whenever
 * progress stalls (ledges, walls, the pit), and feather the keys near the door.
 */
async function walkToExit(page: Page, game: GameHandle, who: 'volt' | 'moss'): Promise<void> {
  const k = KEYS[who];
  let last = -1;
  for (let i = 0; i < 200; i++) {
    const h = await hero(game, who);
    expect(h.alive, `${who} died`).toBe(true);
    if (h.atExit) {
      await page.waitForTimeout(250);
      if ((await hero(game, who)).atExit) return;
      continue;
    }
    const dx = h.exitX - h.x;
    const key = dx > 0 ? k.right : k.left;
    const stuck = Math.abs(h.x - last) < 0.05 && Math.abs(dx) > 0.5;
    last = h.x;
    if (stuck) {
      await page.keyboard.down(key);
      await page.keyboard.down(k.jump);
      await page.waitForTimeout(260);
      await page.keyboard.up(k.jump);
      await page.waitForTimeout(220);
      await page.keyboard.up(key);
    } else if (Math.abs(dx) > 1.2) {
      await page.keyboard.down(key);
      await page.waitForTimeout(120);
      await page.keyboard.up(key);
    } else {
      await page.keyboard.down(key);
      await page.waitForTimeout(25);
      await page.keyboard.up(key);
      await page.waitForTimeout(120);
    }
  }
  throw new Error(`${who} never reached its exit`);
}

test('volt-and-moss: title, level select, clear level 1 with the keyboard, advance to level 2', async ({ page }) => {
  const game = await openGame(page, SLUG);
  expect((await game.state()).state).toBe('title');
  await game.screenshot(`${SLUG}-title`);

  await game.press('Enter');
  await game.waitForState((s) => s.state === 'select');
  await game.screenshot(`${SLUG}-select`);
  await game.press('Enter');
  await game.waitForState((s) => s.state === 'playing' && s.level === 1);

  await walkToExit(page, game, 'volt');
  await walkToExit(page, game, 'moss');
  await game.waitForState((s) => s.state === 'clearing' || s.state === 'cleared', 15_000).catch(async (e) => {
    throw new Error(`${(e as Error).message}: ${JSON.stringify(await game.state())}`);
  });
  await game.screenshot(SLUG);
  await game.waitForState((s) => s.state === 'cleared');
  expect((await game.state()).score).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(1500);
  await game.screenshot(`${SLUG}-results`);

  const saved = await page.evaluate(() => localStorage.getItem('flash-arcade:volt-and-moss'));
  expect(JSON.parse(saved!).data.unlocked).toBe(2);

  // The results card ignores input for its first moments so a held key cannot skip it.
  await expect
    .poll(async () => {
      const s = await game.state();
      if (s.state === 'cleared') await game.press('Enter');
      return s.state === 'playing' && s.level === 2;
    }, { timeout: 10_000, intervals: [300] })
    .toBe(true);
  await page.waitForTimeout(400);
  await game.screenshot(`${SLUG}-level-2`);

  game.expectNoErrors();
});

test('volt-and-moss: How to play opens from the title by keyboard, and PLAY works with the mouse', async ({ page }) => {
  const game = await openGame(page, SLUG);
  expect((await game.state()).state).toBe('title');
  await game.press('ArrowDown');
  await game.press('Enter');
  await game.waitForState((s) => s.state === 'howto');
  await game.screenshot(`${SLUG}-howto`);
  await game.press('Escape');
  await game.waitForState((s) => s.state === 'title');

  // The round PLAY button sits at (868, 292) on the 960 x 616 canvas.
  const box = (await page.locator('canvas').first().boundingBox())!;
  await page.mouse.click(box.x + (868 / 960) * box.width, box.y + (292 / 616) * box.height);
  await game.waitForState((s) => s.state === 'select');
  game.expectNoErrors();
});
