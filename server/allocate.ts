import type { Region, StartContext } from '../net/protocol/game.ts';
import type { Env } from './env.ts';

export async function allocate(env: Env, region: Region, slug: string, mode: StartContext['mode']): Promise<[string, string]> {
  for (let index = 0; index < 100; index++) {
    const name = `${region}:${index}`;
    const shard = env.MATCHES.getByName(name, { locationHint: region });
    const tickets = await shard.reserve(slug, name, mode);
    if (tickets) return [tickets[0], tickets[1]];
  }
  throw new Error('Region full');
}
