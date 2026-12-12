/** The contract every game module (games/<slug>/game.ts) implements. */
export interface GameModule {
  /** Build DOM/canvas inside `el`, attach listeners, start the loop. */
  mount(el: HTMLElement): void;
  /** Stop the loop, remove listeners, close audio, clear `el`. Must be safe to call twice. */
  unmount(): void;
}

/** One entry in portal/games.json. */
export interface GameEntry {
  slug: string;
  title: string;
  category: '2 Player' | 'Puzzle' | 'Strategy' | 'Action';
  description: string;
  players: number;
}

/** One entry in portal/build-log.json. */
export interface BuildLogEntry {
  slug: string;
  title: string;
  prompt: string;
  wallClockMinutes: number;
  humanInterventions: number;
  model: string;
  prUrl: string;
}

export const CATEGORIES = ['2 Player', 'Puzzle', 'Strategy', 'Action'] as const;
