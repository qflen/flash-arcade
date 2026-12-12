/**
 * Test hooks a game exposes so Playwright can observe it without poking at internals.
 *
 *   exposeTestHooks('my-game', () => ({ state: scene, score, level, lives }));
 *
 * Then in a spec: `await game.state()` (see tests/helpers.ts), which reads
 * `window.__arcade.getState()`. Keep the snapshot small, plain JSON, and cheap.
 * Call the returned function (or `clearTestHooks()`) in unmount().
 */

export interface GameSnapshot {
  /** Current screen/scene, e.g. 'title' | 'playing' | 'paused' | 'won' | 'lost'. */
  state: string;
  score?: number;
  level?: number;
  [extra: string]: unknown;
}

export interface ArcadeHooks {
  slug: string;
  getState(): GameSnapshot;
}

declare global {
  interface Window {
    __arcade?: ArcadeHooks;
  }
}

export function exposeTestHooks(slug: string, getState: () => GameSnapshot): () => void {
  const hooks: ArcadeHooks = { slug, getState };
  window.__arcade = hooks;
  return () => {
    if (window.__arcade === hooks) delete window.__arcade;
  };
}

export function clearTestHooks(): void {
  delete window.__arcade;
}
