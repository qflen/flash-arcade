import { DurableObject } from 'cloudflare:workers';
import type { Region } from '../net/protocol/game.ts';
import { allocate } from './allocate.ts';
import type { Env } from './env.ts';
import { frame, handoff, Queue, unavailable } from './queue.ts';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const partyLifetime = 30 * 60_000;

function newCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => alphabet[byte & 31]).join('');
}

function matchmaker(env: Env, region: Region, slug: string) {
  return env.MATCHMAKERS.getByName(`${region}:${slug}`, { locationHint: region });
}

function upgrade(client: WebSocket) {
  return new Response(null, { status: 101, webSocket: client });
}

function reject(code: number, reason: string) {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.close(code, reason);
  return upgrade(client);
}

export async function handleLobby(
  request: Request,
  env: Env,
  region: Region,
  slug: string,
  mode: 'party' | 'quickplay',
  code?: string,
): Promise<Response> {
  const headers = new Headers(request.headers);
  headers.set('X-Region', region);
  headers.set('X-Game', slug);
  if (mode === 'quickplay') return matchmaker(env, region, slug).fetch(request.url, { headers });
  if (code !== undefined && !/^[A-HJ-NP-Z2-9]{6}$/i.test(code)) return reject(4001, 'Invalid code');
  headers.set('X-Party', code === undefined ? 'host' : 'join');
  for (let attempt = 0; attempt < 3; attempt++) {
    const room = code?.toUpperCase() ?? newCode();
    headers.set('X-Code', room);
    const party = env.PARTIES.getByName(room, { locationHint: region });
    const response = await party.fetch(request.url, { headers });
    if (response.status !== 409) return response;
  }
  return reject(4003, 'Room unavailable');
}

class Lobby extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  webSocketMessage(ws: WebSocket) {
    ws.close(4000, 'Unexpected message');
  }

  webSocketError(ws: WebSocket) {
    ws.close(4000, 'Connection error');
  }

  webSocketClose(ws: WebSocket) {
    ws.close(1000);
  }
}

interface Host {
  region: Region;
  slug: string;
  expires: number;
}

export class PartyRoom extends Lobby {
  fetch(request: Request) {
    const slug = request.headers.get('X-Game')!;
    const [host] = this.ctx.getWebSockets('host');
    const [client, server] = Object.values(new WebSocketPair());
    if (request.headers.get('X-Party') === 'host') {
      if (host) return new Response(null, { status: 409 });
      const region = request.headers.get('X-Region') as Region;
      const expires = Date.now() + partyLifetime;
      this.ctx.acceptWebSocket(server, ['host']);
      server.serializeAttachment({ slug, region, expires });
      this.ctx.waitUntil(this.ctx.storage.setAlarm(expires));
      server.send(frame(1, request.headers.get('X-Code')!));
    } else {
      const room: Host | null = host?.deserializeAttachment();
      if (!room || room.slug !== slug || room.expires <= Date.now() || host.readyState !== WebSocket.OPEN) {
        return reject(4001, 'Room unavailable');
      }
      host.serializeAttachment(null);
      this.ctx.acceptWebSocket(server);
      this.ctx.waitUntil(this.start(host, server, room));
    }
    return upgrade(client);
  }

  private async start(host: WebSocket, guest: WebSocket, room: Host) {
    try {
      const tickets = await allocate(this.env, room.region, room.slug, 'party');
      if (host.readyState === WebSocket.OPEN && guest.readyState === WebSocket.OPEN) {
        handoff(host, tickets[0]);
        handoff(guest, tickets[1]);
        return;
      }
    } catch {
      unavailable(host);
      unavailable(guest);
      return;
    }
    host.close(4001, 'Guest left');
    guest.close(4001, 'Host left');
  }

  alarm() {
    for (const ws of this.ctx.getWebSockets()) ws.close(4002, 'Room expired');
  }

  webSocketClose(ws: WebSocket) {
    super.webSocketClose(ws);
    if (!this.ctx.getWebSockets().some(ws => ws.readyState === WebSocket.OPEN)) {
      return this.ctx.storage.deleteAlarm();
    }
  }
}

export class Matchmaker extends Lobby {
  private queue = new Queue(
    this.ctx,
    (region, slug) => allocate(this.env, region, slug, 'quickplay'),
    (region, slug) => matchmaker(this.env, region, slug),
  );

  fetch(request: Request) {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    this.queue.join(server, request.headers.get('X-Region') as Region, request.headers.get('X-Game')!);
    return upgrade(client);
  }

  reserve() {
    return this.queue.reserve();
  }

  settle(token: string, ticket: string | null) {
    return this.queue.settle(token, ticket);
  }

  alarm() {
    this.queue.pump();
  }
}
