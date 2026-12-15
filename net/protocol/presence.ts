import { Op, Reader, Writer } from './wire.ts';

export interface Counts {
  total: number;
  games: Record<string, number>;
}

const snapshot = Op.Presence;
export const replaced = 4001;
export const presenceId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function encodePresence(counts: Counts): Uint8Array {
  const games = Object.entries(counts.games);
  const writer = new Writer(snapshot).uint(counts.total).uint(games.length);
  for (const [slug, count] of games) writer.text(slug).uint(count);
  return writer.finish();
}

export function decodePresence(data: ArrayBuffer | Uint8Array): Counts {
  const reader = new Reader(data);
  if (reader.op !== snapshot) throw new Error('Expected presence snapshot');
  const total = reader.uint();
  const size = reader.uint();
  const games: Record<string, number> = {};
  let remaining = total;
  for (let i = 0; i < size; i++) {
    const slug = reader.text();
    const count = reader.uint();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || Object.hasOwn(games, slug) || count > remaining) {
      throw new Error('Invalid presence snapshot');
    }
    games[slug] = count;
    remaining -= count;
  }
  reader.end();
  return { total, games };
}

export function sameCounts(a: Counts | undefined, b: Counts): boolean {
  return a?.total === b.total && Object.keys(a.games).length === Object.keys(b.games).length &&
    Object.entries(b.games).every(([slug, count]) => a.games[slug] === count);
}
