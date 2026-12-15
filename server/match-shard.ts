import { DurableObject } from 'cloudflare:workers';
import type { Seat, StartContext } from '../net/protocol/game.ts';
import { other, seats, type Pair } from '../net/protocol/simulation.ts';
import { Op, Reader, Writer } from '../net/protocol/wire.ts';
import { games, sims } from './catalog.generated';
import type { Env } from './env.ts';
import { Round } from './round.ts';
import type { Deployment } from './rollout.ts';
import { parseTicket, sign, signingKey, verify } from './tickets.ts';

const capacity = 100;
const grace = 15_000;

class Budget {
  private at = Date.now();
  private available = 6;
  take(rate: number) {
    const now = Date.now();
    this.available = Math.min(6, this.available + (now - this.at) * rate / 1000) - 1;
    this.at = now;
    return this.available >= 0;
  }
}

class Player {
  ws?: WebSocket;
  deadline = Date.now() + grace;
  inputs = new Budget();
  messages = new Budget();
}

class Match {
  slug: string;
  mode: StartContext['mode'];
  players: Pair<Player> = [new Player(), new Player()];
  round: Round<unknown>;
  next = 0;
  finished = 0;
  sampleAt = 0;

  constructor(slug: string, mode: StartContext['mode']) {
    this.slug = slug;
    this.mode = mode;
    this.round = this.newRound(1);
  }

  private newRound(number: number) {
    const context: StartContext = { mode: this.mode, host: number % 2 ? 0 : 1 };
    return new Round(sims.get(this.slug)!, number, context, (seat, data) => this.send(seat, data));
  }

  seat(player: Player): Seat {
    return this.players[0] === player ? 0 : 1;
  }

  send(seat: Seat, data: Uint8Array) {
    const ws = this.players[seat].ws;
    if (ws?.readyState === WebSocket.OPEN) ws.send(data);
  }

  resume() {
    if (!this.players.every(player => player.ws)) return;
    this.next = Date.now() + 1000 / this.round.simHz;
    for (const seat of seats) this.round.sync(seat);
  }

  rematch() {
    this.players.reverse();
    this.round = this.newRound(this.round.number + 1);
    this.finished = 0;
    this.resume();
  }
}

export class MatchShard extends DurableObject<Env> {
  private matches = new Map<string, Match>();
  private key = signingKey();
  private timer?: ReturnType<typeof setInterval>;
  private reportAt = 0;
  private shard = '';
  private drainUntil = 0;
  private warned = false;
  private version = 0;

  private notice(match: Match) {
    const remaining = Math.max(0, this.drainUntil - Date.now());
    const packet = new Writer(Op.Drain).uint(remaining).finish();
    for (const seat of seats) match.send(seat, packet);
  }

  private update(deployment: Deployment) {
    if (!this.env.COLOR || deployment.deadline <= this.version) return;
    this.version = deployment.deadline;
    this.drainUntil = deployment.active === this.env.COLOR ? 0 : deployment.deadline;
    this.warned = false;
    if (this.drainUntil) for (const match of this.matches.values()) this.notice(match);
  }

  private async accepting() {
    if (this.env.COLOR) this.update(await this.env.PRESENCE_HUB.getByName('site').deployment());
    return !this.drainUntil;
  }

  async reserve(slug: string, shard: string, mode: StartContext['mode']): Promise<Pair<string> | null | 'moved'> {
    if (this.matches.size >= capacity) return null;
    if (!await this.accepting()) return 'moved';
    if (this.matches.size >= capacity) return null;
    if (!sims.has(slug) || sims.get(slug)?.mode !== games.get(slug)?.netcode) {
      throw new Error('Unknown simulation');
    }
    this.shard = shard;
    const id = crypto.randomUUID();
    this.matches.set(id, new Match(slug, mode));
    this.timer ??= setInterval(() => this.tick(), 1000 / 60);
    const key = await this.key;
    return Promise.all([sign(key, shard, id, 0, this.env.COLOR), sign(key, shard, id, 1, this.env.COLOR)]);
  }

  async fetch(request: Request) {
    const token = request.headers.get('Sec-WebSocket-Protocol');
    const ticket = parseTicket(token);
    if (!ticket || ticket.color !== (this.env.COLOR ?? 'blue') || !await verify(await this.key, ticket)) {
      return new Response(null, { status: 403 });
    }
    const match = this.matches.get(ticket.id);
    if (!match) return new Response(null, { status: 410 });
    const seat = match.round.number % 2 ? ticket.seat : other(ticket.seat);
    const player = match.players[seat];
    if (player.ws || Date.now() >= player.deadline) return new Response(null, { status: 409 });
    const [client, ws] = Object.values(new WebSocketPair());
    ws.binaryType = 'arraybuffer';
    ws.accept();
    player.ws = ws;
    const disconnect = () => {
      if (player.ws !== ws || !this.matches.has(ticket.id)) return;
      player.ws = undefined;
      player.deadline = Date.now() + grace;
      match.next = 0;
      match.send(other(match.seat(player)), Uint8Array.of(Op.Paused));
    };
    ws.addEventListener('close', disconnect);
    ws.addEventListener('error', disconnect);
    ws.addEventListener('message', async event => {
      if (player.ws !== ws || !this.matches.has(ticket.id)) return;
      // A flooding client loses its own connection; the match and the other
      // player survive, then follow the normal grace path. The seat is detached
      // here rather than in the close handler, because a peer that never
      // answers the close frame would otherwise keep it and the pause forever.
      if (!player.messages.take(match.round.netHz + 8)) {
        disconnect();
        ws.close(1008, 'Too many messages');
        return;
      }
      try {
        if (!(event.data instanceof ArrayBuffer) || event.data.byteLength > 24) throw new Error();
        const packet = new Reader(event.data);
        if (packet.op === Op.Leave) {
          packet.end();
          this.remove(ticket.id, match);
        } else if (match.next) {
          if ((packet.op === Op.Input || packet.op === Op.InputAck) && !player.inputs.take(match.round.netHz)) return;
          if (packet.op === Op.Vote && this.drainUntil) return;
          if (match.round.receive(match.seat(player), packet) === 'rematch') {
            if (await this.accepting() && this.matches.has(ticket.id)) match.rematch();
          }
          this.record(match);
        }
      } catch {
        this.remove(ticket.id, match);
      }
    });
    match.resume();
    if (this.drainUntil) this.notice(match);
    return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': token! } });
  }

  private record(match: Match) {
    const round = match.round;
    if (match.finished || !round.outcome) return;
    match.finished = Date.now();
    const storage = this.ctx.storage;
    const record = { game: match.slug, seed: round.seed, at: match.finished, ...round.outcome };
    const slot = ((storage.kv.get<number>('cursor') ?? 0) + 1) % 1024;
    storage.kv.put('cursor', slot);
    storage.kv.put(`result:${slot}`, record);
  }

  private remove(id: string, match: Match, restarted = false) {
    this.matches.delete(id);
    for (const seat of seats) {
      match.send(seat, Uint8Array.of(restarted ? Op.Restarted : Op.Left));
      match.players[seat].ws?.close(1000, 'Ended');
    }
  }

  private tick() {
    const now = Date.now();
    if (this.drainUntil && !this.warned && now >= this.drainUntil - 60_000) {
      this.warned = true;
      for (const match of this.matches.values()) this.notice(match);
    }
    for (const [id, match] of this.matches) {
      try {
        if (this.drainUntil && now >= this.drainUntil) {
          this.remove(id, match, true);
          continue;
        }
        if (match.players.some(p => !p.ws && p.deadline <= now) ||
            (match.finished && now - match.finished >= 60_000)) {
          this.remove(id, match);
          continue;
        }
        if (!match.next || match.finished) continue;
        const interval = 1000 / match.round.simHz;
        if (this.env.LOADTEST_METRICS === 'true' && now >= match.sampleAt && now >= match.next) {
          match.send(0, new Writer(Op.Timing).uint(Math.round(now - match.next)).uint(this.matches.size).finish());
          match.sampleAt = now + 1000;
        }
        for (let i = 0; match.next <= now && i < 6; i++) {
          match.round.step();
          match.next += interval;
        }
        this.record(match);
      } catch (error) {
        console.error('Match simulation failed', error);
        this.remove(id, match);
      }
    }
    if (now >= this.reportAt || !this.matches.size) {
      const counts = new Map<string, number>();
      for (const { slug, players } of this.matches.values()) {
        counts.set(slug, (counts.get(slug) ?? 0) + players.filter(p => p.ws).length);
      }
      const report = Number(this.env.MATCH_REPORT_MS);
      this.reportAt = now + (Number.isFinite(report) && report >= 100 ? Math.min(report, 10_000) : 10_000);
      const hub = this.env.PRESENCE_HUB.getByName('site');
      const source = `${this.env.COLOR ?? 'blue'}:${this.shard}`;
      this.ctx.waitUntil(hub.reportMatch(source, Object.fromEntries(counts)).then(state => this.update(state)));
    }
    if (!this.matches.size) {
      clearInterval(this.timer!);
      this.timer = undefined;
    }
  }
}
