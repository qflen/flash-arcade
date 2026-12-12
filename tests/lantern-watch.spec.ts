import { expect, test } from '@playwright/test';
import { openGame, type GameHandle } from './helpers';
import { MAPS } from '../games/lantern-watch/data';
import { simulate } from '../games/lantern-watch/bot';

const SLUG = 'lantern-watch';

async function moveCursor(game: GameHandle, key: string, to: [number, number]) {
  await game.press(key);
  await game.waitForState((s) => (s.cursor as number[])[0] === to[0] && (s.cursor as number[])[1] === to[1]);
}

test('Lantern Watch: title, build towers, clear wave 1, upgrade, pause', async ({ page }) => {
  test.setTimeout(180_000);
  const game = await openGame(page, SLUG);
  expect((await game.state()).state).toBe('title');

  await game.press('Space');
  await game.waitForState((s) => s.state === 'select');
  await game.press('Space');
  const start = await game.waitForState((s) => s.state === 'playing' && s.level === 1);
  expect(start.wave).toBe(0);
  expect(start.cursor).toEqual([9, 5]);

  // Two Wick Posts and a Hush Bell beside the first bends of Willow Lane.
  await game.press('Digit1');
  await game.waitForState((s) => s.buildKind === 'wick');
  await game.press('Space');
  await game.waitForState((s) => s.towers === 1);
  await moveCursor(game, 'ArrowLeft', [8, 5]);
  await moveCursor(game, 'ArrowLeft', [7, 5]);
  await game.press('Space');
  await game.waitForState((s) => s.towers === 2);
  await game.press('Digit3');
  await game.waitForState((s) => s.buildKind === 'bell');
  await moveCursor(game, 'ArrowUp', [7, 4]);
  await moveCursor(game, 'ArrowUp', [7, 3]);
  await moveCursor(game, 'ArrowUp', [7, 2]);

  // Building on the road is refused.
  await game.press('Space');
  await page.waitForTimeout(250);
  expect((await game.state()).towers).toBe(2);

  await moveCursor(game, 'ArrowDown', [7, 3]);
  await game.press('Space');
  const built = await game.waitForState((s) => s.towers === 3);
  expect(built.gold).toBe(MAPS[0].startGold - 50 - 50 - 80);
  // Build mode ends on its own once the tower is no longer affordable.
  expect(built.buildKind).toBeNull();

  // Send wave 1 at triple speed and let the towers clear it.
  await game.press('KeyN');
  await game.waitForState((s) => s.wave === 1 && s.phase === 'wave');
  await game.press('KeyF');
  await game.waitForState((s) => s.speed === 2);
  await game.press('KeyF');
  await game.waitForState((s) => s.speed === 3);
  const cleared = await game.waitForState((s) => s.wave === 1 && s.phase === 'build', 150_000);
  expect(cleared.score).toBeGreaterThan(0);
  expect(cleared.kills).toBeGreaterThanOrEqual(8);
  expect(cleared.lives).toBe(20);

  // Select the first Wick Post and upgrade it.
  await moveCursor(game, 'ArrowRight', [8, 3]);
  await moveCursor(game, 'ArrowRight', [9, 3]);
  await moveCursor(game, 'ArrowDown', [9, 4]);
  await moveCursor(game, 'ArrowDown', [9, 5]);
  await game.press('Space');
  await game.waitForState((s) => s.selected === 'wick' && s.selectedLevel === 1);
  await game.press('KeyU');
  await game.waitForState((s) => s.selectedLevel === 2);

  // Wave 2 in progress makes the gameplay screenshot.
  await game.press('KeyN');
  await game.waitForState((s) => s.wave === 2 && (s.enemies as number) >= 5, 60_000);
  await game.press('Escape');
  await game.waitForState((s) => s.selected === null);
  await page.waitForTimeout(1200);
  await game.screenshot(SLUG);

  await game.press('KeyP');
  await game.waitForState((s) => s.state === 'paused');
  await game.press('KeyP');
  await game.waitForState((s) => s.state === 'playing');

  game.expectNoErrors();
});

test('Lantern Watch balance: a thoughtful strategy wins every map, lazy ones do not', () => {
  const balanced = MAPS.map((_, m) => simulate(m, 'balanced'));
  for (const r of balanced) expect(r.won, `balanced bot on ${MAPS[r.map].name}`).toBe(true);
  // Later maps cost even the scripted strategy lanterns.
  expect(balanced[2].lives).toBeLessThan(20);

  for (let m = 0; m < MAPS.length; m++) {
    expect(simulate(m, 'wicksOnly').won, `wick-only on ${MAPS[m].name}`).toBe(false);
    expect(simulate(m, 'wicksUpgraded').won, `upgraded wicks on ${MAPS[m].name}`).toBe(false);
  }
  expect(MAPS.some((_, m) => !simulate(m, 'noUpgrades').won)).toBe(true);
});
