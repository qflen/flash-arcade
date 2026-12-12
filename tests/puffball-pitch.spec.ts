import { expect, test } from '@playwright/test';
import { openGame } from './helpers';

const SLUG = 'puffball-pitch';

test('puffball pitch: solo match vs CPU runs to the win screen, saves history, rematches', async ({ page }) => {
  test.setTimeout(180_000);
  const game = await openGame(page, SLUG);
  expect((await game.state()).state).toBe('title');
  await game.screenshot(`${SLUG}-title`);

  // Pick the hardest CPU so the match ends quickly, then kick off.
  const start = (await game.state()).difficulty as number;
  for (let i = 0; i < (2 - start + 3) % 3; i++) {
    const before = (await game.state()).difficulty;
    await game.press('ArrowRight');
    await game.waitForState((s) => s.difficulty !== before);
  }
  expect((await game.state()).difficulty).toBe(2);
  await game.press('Space');
  await game.waitForState((s) => s.state === 'serve' && s.mode === 'cpu');
  await game.waitForState((s) => s.state === 'playing');

  // Scripted play for the human puffer: chase the puffball, hop and puff at it.
  let shot = false;
  const deadline = Date.now() + 150_000;
  while (Date.now() < deadline) {
    const s = await game.state();
    if (s.state === 'won') break;
    if (s.state === 'playing') {
      const me = (s.players as { x: number }[])[0];
      const ball = s.ball as { x: number; y: number };
      await game.hold(ball.x > me.x ? 'd' : 'a', 140);
      if (ball.y < 360) await game.press('w');
      await game.press('s');
      if (!shot && (s.score ?? 0) >= 1) {
        await game.screenshot(SLUG);
        shot = true;
      }
    } else {
      await page.waitForTimeout(100);
    }
  }
  const final = await game.waitForState((s) => s.state === 'won', 5_000);
  expect(final.score).toBeGreaterThanOrEqual(3);
  expect(final.level).toBeGreaterThan(1);
  expect(Math.max(...(final.rounds as number[]))).toBe(3);
  if (!shot) await game.screenshot(SLUG);
  await game.screenshot(`${SLUG}-won`);

  const saved = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), `flash-arcade:${SLUG}`))!);
  expect(saved.data.history).toHaveLength(1);
  expect(saved.data.history[0].mode).toBe('cpu');
  expect(saved.data.cpuWins + saved.data.cpuLosses).toBe(1);

  // Rematch from the win screen starts a fresh match.
  await page.waitForTimeout(1_000);
  await game.press('Space');
  await game.waitForState((s) => s.state === 'serve' && s.score === 0);

  game.expectNoErrors();
});

test('puffball pitch: two players move, hop and puff on one keyboard; pause and quit', async ({ page }) => {
  const game = await openGame(page, SLUG);
  await game.press('Digit2');
  await game.waitForState((s) => s.state === 'serve' && s.mode === 'pvp');
  // Pausing during the serve countdown and resuming still releases the ball.
  await game.press('Escape');
  await game.waitForState((s) => s.state === 'paused');
  await page.waitForTimeout(300);
  await game.press('Escape');
  const start = await game.waitForState((s) => s.state === 'playing');
  const [a0, b0] = start.players as { x: number; y: number }[];

  await page.keyboard.down('d');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(400);
  await page.keyboard.up('d');
  await page.keyboard.up('ArrowLeft');
  const moved = await game.state();
  const [a1, b1] = moved.players as { x: number; y: number }[];
  expect(a1.x).toBeGreaterThan(a0.x);
  expect(b1.x).toBeLessThan(b0.x);

  await game.press('w');
  await game.waitForState((s) => (s.players as { y: number }[])[0].y < a0.y - 20);
  await game.press('ArrowUp');
  await game.waitForState((s) => (s.players as { y: number }[])[1].y < b0.y - 20);
  await game.press('s');
  await game.press('ArrowDown');

  await game.press('Escape');
  await game.waitForState((s) => s.state === 'paused');
  await game.press('Escape');
  await game.waitForState((s) => s.state === 'playing' || s.state === 'goal');
  await game.press('Escape');
  await game.waitForState((s) => s.state === 'paused');
  await game.press('q');
  await game.waitForState((s) => s.state === 'title');

  game.expectNoErrors();
});
