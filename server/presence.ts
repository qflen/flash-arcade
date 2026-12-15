import { DurableObject } from 'cloudflare:workers';
import { encodePresence, presenceId, replaced, sameCounts, type Counts } from '../net/protocol/presence.ts';
import { games } from './catalog.generated.ts';
import type { Env } from './env.ts';
import type { Color } from '../net/protocol/game.ts';
import { drainSeconds, type Deployment } from './rollout.ts';

const interval = 10_000;
const socketLifetime = 90_000;

function cadence(env: Env): number {
  const value = Number(env.PRESENCE_INTERVAL_MS);
  return Number.isFinite(value) && value >= 100 ? Math.min(value, interval) : interval;
}

function hub(env: Env) {
  return env.PRESENCE_HUB.getByName('site');
}

function emptyCounts(): Counts {
  return { total: 0, games: Object.fromEntries(Array.from(games.keys(), slug => [slug, 0])) };
}

function shardName(id: string): string {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return String(hash & 15);
}

export async function handlePresence(
  request: Request, env: Env, ctx: ExecutionContext, headers: Headers,
): Promise<Response> {
  const url = new URL(request.url);
  const query = url.searchParams;
  const upgrade = request.headers.get('Upgrade');
  if (upgrade === null && !url.search) {
    const cached = await caches.default.match(url);
    const counts = cached ? await cached.json<Counts>() : await hub(env).counts();
    if (!cached) {
      const stored = Response.json(counts, { headers: { 'Cache-Control': 'public, max-age=10' } });
      ctx.waitUntil(caches.default.put(url, stored));
    }
    const response = Response.json(counts);
    headers.forEach((value, key) => response.headers.set(key, value));
    response.headers.set('Cache-Control', 'public, max-age=10');
    return response;
  }

  const id = query.get('id');
  const game = query.get('game');
  if (upgrade?.toLowerCase() !== 'websocket' || !id || !presenceId.test(id) ||
    (game !== null && !games.has(game)) || query.size !== (game === null ? 1 : 2)) {
    return new Response(null, { status: 400 });
  }
  return env.PRESENCE_SHARDS.getByName(shardName(id)).fetch(request);
}

interface Report extends Counts {
  expires: number;
}

export class PresenceHub extends DurableObject<Env> {
  deployment(): Deployment {
    return this.ctx.storage.kv.get<Deployment>('deployment') ?? { active: 'blue', deadline: 0 };
  }

  promote(active: Color): Deployment | null {
    const current = this.deployment();
    if (current.active === active) return current;
    const now = Date.now();
    if (now < current.deadline + 3 * cadence(this.env)) return null;
    const seconds = this.env.DEV === 'true' && this.env.TEST_DRAIN_SECONDS
      ? Number(this.env.TEST_DRAIN_SECONDS) : drainSeconds;
    const next = { active, deadline: now + seconds * 1000 };
    this.ctx.storage.kv.put('deployment', next);
    return next;
  }

  private record(key: string, counts: Counts) {
    const { kv } = this.ctx.storage;
    if (counts.total === 0) kv.delete(key);
    else kv.put<Report>(key, { ...counts, expires: Date.now() + 3 * cadence(this.env) });
  }

  async reportMatch(id: string, counts: Record<string, number>): Promise<Deployment> {
    let total = 0;
    for (const [slug, count] of Object.entries(counts)) {
      if (!games.has(slug) || !Number.isSafeInteger(count) || count < 0) throw new Error('Invalid match counts');
      total += count;
    }
    this.record(`match:${id}`, { total, games: counts });
    return this.deployment();
  }

  async reportShard(id: string, counts: Counts): Promise<Counts> {
    this.record(`lobby:${id}`, counts);
    return this.counts();
  }

  async counts(): Promise<Counts> {
    const { kv } = this.ctx.storage;
    const counts = emptyCounts();
    const now = Date.now();
    for (const [key, report] of kv.list<Report>()) {
      if (key === 'deployment') continue;
      if (report.expires <= now) {
        kv.delete(key);
        continue;
      }
      counts.total += report.total;
      for (const [slug, count] of Object.entries(report.games)) {
        if (games.has(slug)) counts.games[slug] += count;
      }
    }
    return counts;
  }
}

export class PresenceShard extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request): Promise<Response> {
    const query = new URL(request.url).searchParams;
    const id = query.get('id')!;
    for (const ws of this.ctx.getWebSockets(id)) ws.close(replaced, 'Replaced');
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [id]);
    server.serializeAttachment({ game: query.get('game'), joined: Date.now() });
    const { storage } = this.ctx;
    // Report this connection and answer with the merged totals, so a client never
    // starts from a snapshot that predates it (a cached frame can be a whole
    // interval old, and it is what the join would otherwise be judged by).
    server.send(encodePresence(await hub(this.env).reportShard(this.ctx.id.toString(), this.tally())));
    if (await storage.getAlarm() === null) await storage.setAlarm(Date.now() + cadence(this.env));
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: WebSocket) {
    ws.close(1008, 'Unexpected message');
  }

  webSocketClose(ws: WebSocket) {
    ws.close();
  }

  webSocketError(ws: WebSocket) {
    ws.close(1011, 'Socket error');
  }

  private tally(): Counts {
    const local = emptyCounts();
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      const { game, joined } = ws.deserializeAttachment();
      const seen = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? joined;
      if (now - seen >= socketLifetime) {
        ws.close(4000, 'Timeout');
        continue;
      }
      local.total++;
      if (games.has(game)) local.games[game]++;
    }
    return local;
  }

  async alarm() {
    const local = this.tally();
    const now = Date.now();

    const { storage } = this.ctx;
    if (local.total) await storage.setAlarm(now + cadence(this.env));
    const counts = await hub(this.env).reportShard(this.ctx.id.toString(), local);
    // This shard's sockets need a frame whenever this shard's own count changes, so
    // a join here is not hidden by a departure elsewhere in the same tick, and
    // whenever the merged totals move, since the hub answers only its caller and a
    // connected client does not poll.
    const previous = storage.kv.get<Counts>('local');
    const merged = storage.kv.get<Counts>('last');
    storage.kv.put('local', local);
    if (!local.total) {
      storage.kv.delete('last');
      return;
    }
    if (sameCounts(previous, local) && sameCounts(merged, counts)) return;
    storage.kv.put('last', counts);
    const frame = encodePresence(counts);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState === WebSocket.OPEN) ws.send(frame);
    }
  }
}
