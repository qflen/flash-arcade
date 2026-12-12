import { createStore } from '@shared/storage';

export type SortMode = 'featured' | 'most-played' | 'a-z';
export const SORT_MODES: { id: SortMode; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'most-played', label: 'Most played' },
  { id: 'a-z', label: 'A to Z' },
];

interface PortalSave {
  plays: Record<string, number>;
  sort: SortMode;
}

/** Stored as localStorage `flash-arcade:portal`, only in this browser. */
export const portalStore = createStore<PortalSave>('portal', { plays: {}, sort: 'featured' });

export function playCount(slug: string): number {
  const n = portalStore.load().plays[slug];
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function recordPlay(slug: string): number {
  const next = playCount(slug) + 1;
  portalStore.update((d) => ({ ...d, plays: { ...d.plays, [slug]: next } }));
  return next;
}

export function savedSort(): SortMode {
  const sort = portalStore.load().sort;
  return SORT_MODES.some((m) => m.id === sort) ? sort : 'featured';
}

export function saveSort(sort: SortMode): void {
  portalStore.update((d) => ({ ...d, sort }));
}
