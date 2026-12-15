import type { PresenceHub, PresenceShard } from './presence.ts';
import type { Matchmaker, PartyRoom } from './lobby.ts';
import type { MatchShard } from './match-shard.ts';

export interface Env {
  PRESENCE_HUB: DurableObjectNamespace<PresenceHub>;
  PRESENCE_SHARDS: DurableObjectNamespace<PresenceShard>;
  MATCHMAKERS: DurableObjectNamespace<Matchmaker>;
  PARTIES: DurableObjectNamespace<PartyRoom>;
  MATCHES: DurableObjectNamespace<MatchShard>;
  GREEN?: DurableObjectNamespace<MatchShard>;
  COLOR?: 'blue' | 'green';
  ROLLOUT_TOKEN?: string;
  TEST_DRAIN_SECONDS?: string;
  ROOMS: RateLimit;
  QUEUE: RateLimit;
  DEV?: string;
  LOADTEST_METRICS?: string;
  LOADTEST_MODE?: string;
  LOADTEST_KEY?: string;
  PRESENCE_INTERVAL_MS?: string;
  MATCH_REPORT_MS?: string;
}
