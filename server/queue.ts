import type { Region } from '../net/protocol/game.ts';

const neighbors: Record<Region, Region[]> = {
  wnam: ['enam', 'apac', 'sam'],
  enam: ['wnam', 'sam', 'weur'],
  sam: ['enam', 'wnam', 'weur'],
  weur: ['enam', 'sam', 'apac'],
  apac: ['wnam', 'weur'],
};

const widen = 8_000;
const retry = 30_000;
const offerSolo = 30_000;
const timeout = 5 * 60_000;
const reservation = 15_000;

export interface Player {
  slug: string;
  region: Region;
  joined: number;
  probeAt: number;
  offered: boolean;
  hold?: { token: string; until: number };
}

interface Socket {
  readonly readyState: number;
  serializeAttachment(player: Player): void;
  deserializeAttachment(): Player;
  send(data: Uint8Array): void;
  close(code: number, reason?: string): void;
}

interface Context {
  getWebSockets(): Socket[];
  waitUntil(task: Promise<void>): void;
  storage: {
    setAlarm(time: number): Promise<void>;
    deleteAlarm(): Promise<void>;
  };
}

interface Peer {
  reserve(): Promise<string | null>;
  settle(token: string, ticket: string | null): Promise<boolean>;
}

export function frame(op: 1 | 2, value: string) {
  return new TextEncoder().encode(String.fromCharCode(op) + value);
}

export function handoff(socket: Socket, ticket: string) {
  socket.send(frame(2, ticket));
  socket.close(1000);
}

export function unavailable(socket: Socket) {
  socket.close(4003, 'Match unavailable');
}

function live(socket: Socket) {
  return socket.readyState === 1 && socket.deserializeAttachment().joined + timeout > Date.now();
}

function hold(socket: Socket, token: string) {
  const player = socket.deserializeAttachment();
  player.hold = { token, until: Date.now() + reservation };
  socket.serializeAttachment(player);
}

function release(socket: Socket) {
  const player = socket.deserializeAttachment();
  delete player.hold;
  player.probeAt = Math.max(player.joined + widen, Date.now() + 500 + Math.floor(Math.random() * 500));
  socket.serializeAttachment(player);
}

export class Queue {
  private ctx: Context;
  private allocate: (region: Region, slug: string) => Promise<[string, string]>;
  private peer: (region: Region, slug: string) => Peer;

  constructor(ctx: Context, allocate: Queue['allocate'], peer: Queue['peer']) {
    this.ctx = ctx;
    this.allocate = allocate;
    this.peer = peer;
  }

  join(socket: Socket, region: Region, slug: string) {
    const joined = Date.now();
    socket.serializeAttachment({ region, slug, joined, probeAt: joined + widen, offered: false });
    this.pump();
  }

  reserve() {
    const socket = this.ctx.getWebSockets().find(ws => {
      if (!live(ws)) return false;
      const player = ws.deserializeAttachment();
      return !player.hold && player.joined + widen <= Date.now();
    });
    if (!socket) return null;
    const token = crypto.randomUUID();
    hold(socket, token);
    this.pump();
    return token;
  }

  settle(token: string, ticket: string | null) {
    const socket = this.ctx.getWebSockets().find(ws => {
      if (!token || !live(ws)) return false;
      const hold = ws.deserializeAttachment().hold;
      return hold?.token === token && hold.until > Date.now();
    });
    if (!socket) return false;
    if (ticket === null) release(socket);
    else handoff(socket, ticket);
    this.pump();
    return true;
  }

  pump() {
    const now = Date.now();
    let next = Infinity;
    let waiting: Socket | undefined;
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== 1) continue;
      const player = ws.deserializeAttachment();
      if (now >= player.joined + timeout) {
        ws.close(4002, 'Search timed out');
        continue;
      }
      if (!player.offered && now >= player.joined + offerSolo) {
        ws.send(Uint8Array.of(3));
        player.offered = true;
        ws.serializeAttachment(player);
      }
      next = Math.min(next, player.joined + (player.offered ? timeout : offerSolo));
      if (player.hold) {
        if (now < player.hold.until) {
          next = Math.min(next, player.hold.until);
          continue;
        }
        if (!player.hold.token) {
          unavailable(ws);
          continue;
        }
        release(ws);
      }
      if (waiting) {
        hold(waiting, '');
        hold(ws, '');
        next = Math.min(next, now + reservation);
        this.ctx.waitUntil(this.pair(waiting, ws, player));
        waiting = undefined;
      } else {
        waiting = ws;
      }
    }
    if (waiting) {
      const player = waiting.deserializeAttachment();
      if (now >= player.probeAt) {
        player.probeAt = now + retry;
        waiting.serializeAttachment(player);
        this.ctx.waitUntil(this.probe(waiting, player));
      }
      next = Math.min(next, player.probeAt);
    }
    this.ctx.waitUntil(next === Infinity ? this.ctx.storage.deleteAlarm() : this.ctx.storage.setAlarm(next));
  }

  private async pair(first: Socket, second: Socket, player: Player) {
    try {
      const tickets = await this.allocate(player.region, player.slug);
      if (live(first) && live(second)) {
        handoff(first, tickets[0]);
        handoff(second, tickets[1]);
      } else {
        if (live(first)) release(first);
        if (live(second)) release(second);
      }
    } catch {
      unavailable(first);
      unavailable(second);
    }
    this.pump();
  }

  private async probe(socket: Socket, player: Player) {
    for (const region of neighbors[player.region]) {
      if (!live(socket) || socket.deserializeAttachment().hold) return;
      const peer = this.peer(region, player.slug);
      const token = await peer.reserve().catch(() => null);
      if (!token) continue;
      if (!live(socket) || socket.deserializeAttachment().hold) {
        await peer.settle(token, null).catch(() => false);
        return;
      }
      hold(socket, '');
      this.pump();
      try {
        const tickets = await this.allocate(player.region, player.slug);
        if (!live(socket)) await peer.settle(token, null);
        else if (await peer.settle(token, tickets[1])) handoff(socket, tickets[0]);
        else release(socket);
      } catch {
        unavailable(socket);
        await peer.settle(token, null).catch(() => false);
      }
      this.pump();
      return;
    }
  }
}
