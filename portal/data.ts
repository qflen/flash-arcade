import { CATEGORIES, type BuildLogEntry, type GameEntry } from '@shared/types';
import buildLogJson from './build-log.json';
import gamesJson from './games.json';

export type Category = GameEntry['category'];

export interface PortalData {
  games: GameEntry[];
  buildLog: BuildLogEntry[];
  /** slug -> cache-busting hash of a rendered thumbnail (from the arcade-thumbs meta tag). */
  thumbs: Map<string, string>;
}

/** Test seam: Playwright specs inject fixture data with page.addInitScript before the portal loads. */
export interface PortalFixture {
  games?: GameEntry[];
  buildLog?: BuildLogEntry[];
  thumbs?: string;
}

declare global {
  interface Window {
    __ARCADE_PORTAL_FIXTURE__?: PortalFixture;
  }
}

export const CATEGORY_IDS: Record<Category, string> = {
  '2 Player': '2-player',
  Puzzle: 'puzzle',
  Strategy: 'strategy',
  Action: 'action',
};

export function categoryFromId(id: string): Category | null {
  return CATEGORIES.find((c) => CATEGORY_IDS[c] === id) ?? null;
}

export function parseThumbs(content: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of content.split(',')) {
    const [slug, hash] = item.trim().split('@');
    if (slug && /^_?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) map.set(slug, hash ?? '');
  }
  return map;
}

export function loadData(): PortalData {
  const fixture = window.__ARCADE_PORTAL_FIXTURE__;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="arcade-thumbs"]')?.content ?? '';
  const games = (fixture?.games ?? (gamesJson as GameEntry[])).filter((g) => g && typeof g.slug === 'string' && typeof g.title === 'string');
  const buildLog = (fixture?.buildLog ?? (buildLogJson as BuildLogEntry[])).filter((e) => e && typeof e.slug === 'string');
  return { games, buildLog, thumbs: parseThumbs(fixture?.thumbs ?? meta) };
}
