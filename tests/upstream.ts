import { Timeline } from '../net/client/timeline.ts';
import type { Seat, Sim } from '../net/protocol/game.ts';
import { Reader } from '../net/protocol/wire.ts';
import { Round } from '../server/round.ts';

export const upstreamBudget = 8;

export interface Upstream {
  perPlayerSecond: number;
  messages: [number, number];
  seconds: number;
}

type Down = { at: number; seat: Seat; data: Uint8Array };
type Up = { at: number; seat: Seat; data: Uint8Array };

/** Drives two clients through a round over a delayed in-process link and counts
 * the frames each client sends upstream. */
export function measureUpstream<S>(game: Sim<S>, seconds = 30, changesPerSecond = 4, latencyMs = 60): Upstream {
  // keep the round alive so the sample measures protocol overhead, not match length
  const sim: Sim<S> = { ...game, result: () => null };
  let now = 0;
  const down: Down[] = [];
  const up: Up[] = [];
  const round = new Round(sim, 1, { mode: 'quickplay', host: 0 }, (seat, data) => {
    down.push({ at: now + latencyMs, seat, data });
  });
  for (const seat of [0, 1] as const) round.sync(seat);
  const start = down.splice(0);
  const messages: [number, number] = [0, 0];
  const clients = ([0, 1] as const).map(seat => {
    const packet = start.find(item => item.seat === seat)!.data;
    return new Timeline(sim, new Reader(packet), sent => {
      messages[seat]++;
      up.push({ at: now + latencyMs, seat, data: sent.finish() });
    }, now);
  });
  const bits = Array.from({ length: 16 }, (_, i) => 1 << i).filter(bit => sim.validInput(bit));
  const tick = 1000 / 60;
  const change = 1000 / changesPerSecond;
  for (; now < seconds * 1000; now += tick) {
    for (const [seat, client] of clients.entries()) {
      const slot = Math.floor(now / change);
      client.tick(now, slot % 3 ? bits[(slot + seat * 2) % bits.length] : 0);
    }
    for (const item of up.splice(0)) {
      if (item.at > now) {
        up.push(item);
        continue;
      }
      try {
        round.receive(item.seat, new Reader(item.data));
      } catch {
        // the server rejects malformed or ill-timed frames; that is not upstream cost
      }
    }
    round.step();
    for (const item of down.splice(0)) {
      if (item.at > now) {
        down.push(item);
        continue;
      }
      try {
        clients[item.seat].receive(new Reader(item.data), now);
      } catch {
        // a client that cannot apply a packet asks to resync; counted as upstream
      }
    }
  }
  return { perPlayerSecond: (messages[0] + messages[1]) / 2 / seconds, messages, seconds };
}
