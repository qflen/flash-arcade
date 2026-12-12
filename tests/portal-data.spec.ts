import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { CATEGORIES, type BuildLogEntry, type GameEntry } from '../shared/types';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = <T>(file: string): T => JSON.parse(readFileSync(resolve(ROOT, file), 'utf8')) as T;
const nonEmpty = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

test('portal/games.json entries are valid and point at real games', () => {
  const games = readJson<GameEntry[]>('portal/games.json');
  expect(Array.isArray(games)).toBe(true);
  const slugs = games.map((g) => g.slug);
  expect(new Set(slugs).size, 'duplicate slugs').toBe(slugs.length);
  for (const g of games) {
    expect(g.slug, JSON.stringify(g)).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(existsSync(resolve(ROOT, 'games', g.slug, 'index.html')), `games/${g.slug}/index.html`).toBe(true);
    expect(nonEmpty(g.title), `${g.slug}.title`).toBe(true);
    expect(nonEmpty(g.description), `${g.slug}.description`).toBe(true);
    expect(CATEGORIES, `${g.slug}.category`).toContain(g.category);
    expect(Number.isInteger(g.players) && g.players >= 1, `${g.slug}.players`).toBe(true);
    const crop = (g as GameEntry & { thumbCrop?: Record<string, unknown> }).thumbCrop;
    if (crop !== undefined) {
      const ok = ['x', 'y', 'size'].every((k) => typeof crop[k] === 'number' && (crop[k] as number) >= 0 && (crop[k] as number) <= 1) && (crop.size as number) > 0;
      expect(ok, `${g.slug}.thumbCrop must be { x, y, size } fractions in 0..1`).toBe(true);
    }
  }
});

test('portal/build-log.json entries are valid', () => {
  const log = readJson<BuildLogEntry[]>('portal/build-log.json');
  expect(Array.isArray(log)).toBe(true);
  const slugs = log.map((e) => e.slug);
  expect(new Set(slugs).size, 'duplicate slugs').toBe(slugs.length);
  for (const e of log) {
    for (const key of ['slug', 'title', 'prompt', 'model', 'prUrl'] as const) {
      expect(nonEmpty(e[key]), `${e.slug}.${key}`).toBe(true);
    }
    expect(e.prUrl, `${e.slug}.prUrl`).toMatch(/^https:\/\/github\.com\/qflen\/flash-arcade\/pull\/\d+$/);
    expect(typeof e.wallClockMinutes === 'number' && e.wallClockMinutes >= 0, `${e.slug}.wallClockMinutes`).toBe(true);
    expect(Number.isInteger(e.humanInterventions) && e.humanInterventions >= 0, `${e.slug}.humanInterventions`).toBe(true);
  }
});
