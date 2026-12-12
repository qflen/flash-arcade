import { expect, test, type Page } from '@playwright/test';
import { openGame, type GameHandle } from './helpers';
import { parseLevel, solve, tilt, isSolved, type Dir } from '../games/tint-and-tilt/logic';
import { LEVELS } from '../games/tint-and-tilt/levels';

const SLUG = 'tint-and-tilt';
const KEY: Record<Dir, string> = { 0: 'ArrowUp', 1: 'ArrowRight', 2: 'ArrowDown', 3: 'ArrowLeft' };

function solutionFor(i: number): Dir[] {
  const { board, state } = parseLevel(LEVELS[i].map);
  const r = solve(board, state, 500_000);
  if (!r.path) throw new Error('level ' + (i + 1) + ' has no solution');
  return r.path;
}

async function pressUntil(page: Page, game: GameHandle, key: string, done: (s: Awaited<ReturnType<GameHandle['state']>>) => boolean) {
  await expect
    .poll(async () => {
      if (done(await game.state())) return true;
      await page.keyboard.press(key);
      await page.waitForTimeout(120);
      return done(await game.state());
    }, { timeout: 10_000 })
    .toBe(true);
}

/** Plays the current level with the given tilts, one key per settled move. */
async function play(game: GameHandle, path: Dir[]) {
  for (let k = 0; k < path.length; k++) {
    await game.waitForState((s) => s.state === 'playing' && s.animating === false);
    await game.press(KEY[path[k]]);
    if (k < path.length - 1) await game.waitForState((s) => s.moves === k + 1 && s.animating === false);
  }
  await game.waitForState((s) => s.state === 'cleared');
}

test('all 30 levels are solvable and their par is the true optimum', () => {
  expect(LEVELS).toHaveLength(30);
  for (let i = 0; i < LEVELS.length; i++) {
    const path = solutionFor(i);
    expect(path.length, LEVELS[i].name).toBe(LEVELS[i].par);
    const { board, state } = parseLevel(LEVELS[i].map);
    expect(isSolved(board, state), LEVELS[i].name + ' starts solved').toBe(false);
    const end = path.reduce((s, d) => tilt(board, s, d).state, state);
    expect(isSolved(board, end), LEVELS[i].name).toBe(true);
  }
});

test('tilt rules: fusion, mud, pits and gates', () => {
  const run = (map: string[], dirs: Dir[]) => {
    const { board, state } = parseLevel(map);
    return dirs.reduce((s, d) => tilt(board, s, d).state, state);
  };
  // red slides into blue and they fuse into one purple blob where blue rested
  expect(run(['#####', '#r.b#', '#####'], [1]).blobs).toEqual([{ id: 1, color: 5, at: 8 }]);
  // a primary hitting a blend that already contains it curdles into mud (7)
  expect(run(['######', '#r.p.#', '######'], [1, 1]).blobs.map((b) => b.color)).toEqual([7]);
  // stones never fuse
  expect(run(['#####', '#r.s#', '#####'], [1]).blobs.map((b) => b.at)).toEqual([7, 8]);
  // a pit swallows the first blob and then carries the next one across
  const pit = run(['######', '#rsx.#', '######'], [1]);
  expect(pit.filled).toEqual([9]);
  expect(pit.blobs).toEqual([{ id: 0, color: 1, at: 10 }]);
  // a gate stops other colours even when a blob of its own colour sits on it: no fusing through it
  const gate = run(['#####', '###b#', '#r.4#', '#####'], [2, 1]);
  expect(gate.blobs.map((b) => [b.color, b.at])).toEqual([[4, 13], [1, 12]]);
  // a blob of the gate's colour passes
  expect(run(['#####', '#b4.#', '#####'], [1]).blobs[0].at).toBe(8);
});

test('tint-and-tilt: title, level 1 cleared by keyboard, progress saved', async ({ page }) => {
  const game = await openGame(page, SLUG);
  expect((await game.state()).state).toBe('title');

  await game.press('Enter');
  await game.waitForState((s) => s.state === 'select');
  await game.press('Enter');
  await game.waitForState((s) => s.state === 'playing' && s.level === 1);

  await play(game, solutionFor(0));
  const cleared = await game.waitForState((s) => s.state === 'cleared');
  expect(cleared.score).toBeGreaterThan(0);

  await pressUntil(page, game, 'Enter', (s) => s.state === 'playing' && s.level === 2);
  const saved = JSON.parse((await page.evaluate(() => localStorage.getItem('flash-arcade:tint-and-tilt')))!);
  expect(saved.data.unlocked).toBe(2);
  expect(saved.data.stars[0]).toBe(3);

  // A couple of tilts into level 2 for the gameplay screenshot.
  const two = solutionFor(1);
  for (let k = 0; k < 2; k++) {
    await game.press(KEY[two[k]]);
    await game.waitForState((s) => s.moves === k + 1 && s.animating === false);
  }
  await game.screenshot(SLUG);

  // Undo and restart work.
  await game.press('u');
  await game.waitForState((s) => s.moves === 1);
  await game.press('r');
  await game.waitForState((s) => s.moves === 0 && s.state === 'playing');

  game.expectNoErrors();
});

test('tint-and-tilt: a dead end shows the lose screen and undo recovers', async ({ page }) => {
  const game = await openGame(page, SLUG);
  await page.evaluate(() => localStorage.setItem('flash-arcade:tint-and-tilt', JSON.stringify({ v: 1, data: { unlocked: 6, stars: [], best: [] } })));
  await page.reload();
  await page.waitForFunction(() => window.__arcade?.slug === 'tint-and-tilt');
  await page.locator('canvas').click({ position: { x: 1, y: 1 } });
  await game.press('Enter');
  await game.waitForState((s) => s.state === 'select');
  // The cursor opens on the newest unlocked level: 6, First Blend.
  expect((await game.state()).cursor).toBe(6);
  await game.press('Enter');
  await game.waitForState((s) => s.state === 'playing' && s.level === 6);
  const dead = deadEnd(5);
  for (let k = 0; k < dead.length; k++) {
    await game.press(KEY[dead[k]]);
    await game.waitForState((s) => s.moves === k + 1 && s.animating === false);
  }
  await game.waitForState((s) => s.state === 'stuck');
  await game.press('u');
  await game.waitForState((s) => s.state === 'playing' && s.moves === dead.length - 1);
  game.expectNoErrors();
});

/** Shortest tilt sequence from the start of level i that can no longer be solved. */
function deadEnd(i: number): Dir[] {
  const { board, state } = parseLevel(LEVELS[i].map);
  const queue: Array<[typeof state, Dir[]]> = [[state, []]];
  while (queue.length) {
    const [s, path] = queue.shift()!;
    for (const d of [0, 1, 2, 3] as Dir[]) {
      const r = tilt(board, s, d);
      if (!r.changed) continue;
      const p = [...path, d];
      if (!solve(board, r.state).path) return p;
      if (p.length < 4) queue.push([r.state, p]);
    }
  }
  throw new Error('no dead end');
}

test('tint-and-tilt: every level can be finished by keyboard, ending on the win screen', async ({ page }) => {
  test.setTimeout(300_000);
  const game = await openGame(page, SLUG);
  await game.press('Enter');
  await game.waitForState((s) => s.state === 'select');
  await game.press('Enter');
  for (let i = 0; i < LEVELS.length; i++) {
    await game.waitForState((s) => s.state === 'playing' && s.level === i + 1);
    await play(game, solutionFor(i));
    if (i === 14) await game.screenshot(SLUG + '-level-15');
    await pressUntil(page, game, 'Enter', (s) => s.state !== 'cleared');
  }
  const end = await game.waitForState((s) => s.state === 'won');
  expect(end.stars).toBe(90);
  expect(end.score).toBe(9000);
  await game.screenshot(SLUG + '-won');
  game.expectNoErrors();
});
