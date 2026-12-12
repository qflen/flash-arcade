import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import type { GameSnapshot } from '../shared/harness';

/** Every screenshot lands here; CI uploads the folder as the `screenshots` artifact. */
export const SCREENSHOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');

export interface PageWatch {
  /** Console errors, uncaught exceptions and failed requests seen so far. */
  readonly errors: string[];
  /** Fails the test if any error was collected. */
  expectNoErrors(): void;
  /** Saves `screenshots/<name>.png` and returns its path. */
  screenshot(name: string): Promise<string>;
}

export interface GameHandle extends PageWatch {
  /** Reads `window.__arcade.getState()` (see shared/harness.ts). */
  state(): Promise<GameSnapshot>;
  /** Waits until `predicate(state)` holds, polling the game's test hooks. */
  waitForState(predicate: (s: GameSnapshot) => boolean, timeout?: number): Promise<GameSnapshot>;
  /** Holds a key (KeyboardEvent.key name, e.g. 'ArrowRight', 'w', ' ') for `ms` of real time. */
  hold(key: string, ms: number): Promise<void>;
  /** Taps a key once. */
  press(key: string): Promise<void>;
}

/** Starts collecting errors on `page`. Call before navigating. */
export function watchPage(page: Page): PageWatch {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => errors.push(`requestfailed: ${req.url()} ${req.failure()?.errorText ?? ''}`));
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(`http ${res.status()}: ${res.url()}`);
  });

  return {
    errors,
    expectNoErrors() {
      expect(errors, 'page reported errors').toEqual([]);
    },
    async screenshot(name) {
      mkdirSync(SCREENSHOT_DIR, { recursive: true });
      const path = resolve(SCREENSHOT_DIR, `${name}.png`);
      await page.screenshot({ path });
      return path;
    },
  };
}

/** Opens `/flash-arcade/<slug>/`, waits for the game's test hooks, and focuses the page. */
export async function openGame(page: Page, slug: string): Promise<GameHandle> {
  const watch = watchPage(page);
  await page.goto(`${slug}/`);
  await page.waitForFunction((s) => window.__arcade?.slug === s, slug);
  await page.locator('canvas').first().click({ position: { x: 1, y: 1 } }).catch(() => page.mouse.click(1, 1));

  const state = () => page.evaluate(() => window.__arcade!.getState());
  return {
    ...watch,
    state,
    async waitForState(predicate, timeout = 10_000) {
      let last: GameSnapshot | undefined;
      await expect
        .poll(async () => predicate((last = await state())), { timeout, message: 'game state never matched' })
        .toBe(true);
      return last!;
    },
    async hold(key, ms) {
      await page.keyboard.down(key);
      await page.waitForTimeout(ms);
      await page.keyboard.up(key);
    },
    async press(key) {
      await page.keyboard.press(key);
    },
  };
}
