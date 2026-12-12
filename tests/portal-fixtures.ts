import type { Page } from '@playwright/test';
import type { BuildLogEntry, GameEntry } from '../shared/types';

/**
 * Fixture data for the portal specs, injected through window.__ARCADE_PORTAL_FIXTURE__ so the
 * tests do not depend on which games have landed. Only `_template` is a real built page; the
 * other slugs are served by `stubGames`.
 */
export const FIXTURE_GAMES: GameEntry[] = [
  { slug: '_template', title: 'Template Game', category: 'Action', description: 'The reference game every thread starts from: press Space, move the dot.', players: 1 },
  { slug: 'sample-duel', title: 'Sample Duel', category: '2 Player', description: 'Fixture entry: a two-player game sharing one keyboard.', players: 2 },
  { slug: 'sample-blocks', title: 'Sample Blocks', category: 'Puzzle', description: 'Fixture entry: a puzzle game with a long description that should be clamped to two lines on the card so the grid stays tidy.', players: 1 },
  { slug: 'sample-towers', title: 'Sample Towers', category: 'Strategy', description: 'Fixture entry: a strategy game.', players: 1 },
  { slug: 'sample-runner', title: 'Sample Runner', category: 'Action', description: 'Fixture entry: an action game.', players: 1 },
  { slug: 'sample-co-op', title: 'Sample Co-op Adventure', category: '2 Player', description: 'Fixture entry: a co-op game.', players: 2 },
];

export const FIXTURE_LOG: BuildLogEntry[] = [
  {
    slug: 'sample-duel',
    title: 'Sample Duel',
    prompt: 'Two-player one-keyboard sports duel: an original sport with simple physics, best of 5.\n\nSecond paragraph <b>with markup</b> that must render as text.',
    wallClockMinutes: 95,
    humanInterventions: 1,
    model: 'anthropic/claude-opus-5-5',
    prUrl: 'https://github.com/qflen/flash-arcade/pull/12',
  },
  {
    slug: 'sample-blocks',
    title: 'Sample Blocks',
    prompt: 'Match-3 or sliding-block puzzler with an original twist mechanic and 30 levels.',
    wallClockMinutes: 42.4,
    humanInterventions: 0,
    model: 'openai/gpt-6',
    prUrl: 'https://github.com/qflen/flash-arcade/pull/7',
  },
  {
    slug: 'portal',
    title: 'Flash Arcade portal',
    prompt: 'The portal: nostalgic grid front page with thumbnails.',
    wallClockMinutes: 130,
    humanInterventions: 0,
    model: 'anthropic/claude-opus-5-5',
    prUrl: 'https://github.com/qflen/flash-arcade/pull/9',
  },
];

export interface Fixture {
  games?: GameEntry[];
  buildLog?: BuildLogEntry[];
  thumbs?: string;
}

export async function useFixture(page: Page, fixture: Fixture): Promise<void> {
  await page.addInitScript((f) => {
    (window as unknown as { __ARCADE_PORTAL_FIXTURE__: Fixture }).__ARCADE_PORTAL_FIXTURE__ = f;
  }, fixture);
}

/** Serves a tiny page for each fixture slug that has no real build. */
export async function stubGames(page: Page): Promise<void> {
  await page.route(/\/flash-arcade\/sample-[a-z-]+\/$/, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub game</title><h1>stub game</h1>' }),
  );
}

export async function setPlays(page: Page, plays: Record<string, number>): Promise<void> {
  await page.evaluate((p) => {
    const key = 'flash-arcade:portal';
    const current = JSON.parse(localStorage.getItem(key) ?? 'null')?.data ?? { sort: 'featured' };
    localStorage.setItem(key, JSON.stringify({ v: 1, data: { ...current, plays: p } }));
  }, plays);
}
