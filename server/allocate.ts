import type { Region, StartContext } from '../net/protocol/game.ts';
import type { Env } from './env.ts';
import { namespace } from './rollout.ts';

export async function allocate(env: Env, region: Region, slug: string, mode: StartContext['mode']): Promise<[string, string]> {
  const hub = env.PRESENCE_HUB.getByName('site');
  let color = env.GREEN ? (await hub.deployment()).active : 'blue';
  for (let index = 0; index < 100; index++) {
    const name = `${region}:${index}`;
    const shard = namespace(env, color).getByName(name, { locationHint: region });
    const tickets = await shard.reserve(slug, name, mode);
    if (tickets === 'moved') {
      const next = (await hub.deployment()).active;
      if (next === color) throw new Error('Deployment unavailable');
      color = next;
      index = -1;
    } else if (tickets) return [tickets[0], tickets[1]];
  }
  throw new Error('Region full');
}
