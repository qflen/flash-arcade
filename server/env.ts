import type { PresenceHub, PresenceShard } from './presence.ts';
import type { Matchmaker, PartyRoom } from './lobby.ts';
import type { MatchShard } from './match-shard.ts';

export interface Env {
  PRESENCE_HUB: DurableObjectNamespace<PresenceHub>;
  PRESENCE_SHARDS: DurableObjectNamespace<PresenceShard>;
  MATCHMAKERS: DurableObjectNamespace<Matchmaker>;
  PARTIES: DurableObjectNamespace<PartyRoom>;
  MATCHES: DurableObjectNamespace<MatchShard>;
  ROOMS: RateLimit;
  QUEUE: RateLimit;
  DEV?: string;
  LOADTEST_METRICS?: string;
}
