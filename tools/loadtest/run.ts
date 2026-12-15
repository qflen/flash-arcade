import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';
import { Timeline } from '../../net/client/timeline.ts';
import type { Sim } from '../../net/protocol/game.ts';
import { decodePresence } from '../../net/protocol/presence.ts';
import { Op, Reader, Writer } from '../../net/protocol/wire.ts';
import { Distribution, schedule, Traffic } from './metrics.ts';

const { values } = parseArgs({ options: {
  party: { type: 'string', default: '8' },
  quickplay: { type: 'string', default: '8' },
  presence: { type: 'string', default: '8' },
  ramp: { type: 'string', default: '5' },
  duration: { type: 'string', default: '20' },
  games: { type: 'string', default: 'test-grid,test-rally' },
  rate: { type: 'string', default: '4' },
} });

function integer(key: keyof typeof values, min: number, max: number) {
  const n = Number(values[key]);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`--${key} must be ${min}–${max}`);
  return n;
}

const party = integer('party', 0, 5000);
const quickplay = integer('quickplay', 0, 5000);
const presence = integer('presence', 0, 5000);
const total = party + quickplay + presence;
const ramp = integer('ramp', 1, 14400);
const duration = integer('duration', 5, 3600);
const rate = integer('rate', 1, 10);
if (party % 2 || quickplay % 2 || !total || total > 5000) {
  throw new Error('Choose even party and quickplay player counts and 1–5000 total players');
}
if ((party > 20 && party / ramp > 20 / 60) || (quickplay > 30 && quickplay / ramp > 30 / 60)) {
  throw new Error('Increase --ramp to stay within 20 party and 30 quickplay upgrades per minute');
}
const games = await Promise.all(values.games.split(',').map(async slug => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Invalid slug');
  const root = ['test-grid', 'test-rally'].includes(slug) ? 'tests/fixtures' : 'games';
  const sim: Sim<unknown> = (await import(`../../${root}/${slug}/sim/index.ts`)).default;
  const bits = Array.from({ length: 16 }, (_, i) => 1 << i).filter(n => sim.validInput(n));
  if (!bits.length || !sim.validInput(0)) throw new Error(`No valid single-button controls for ${slug}`);
  return { slug, sim, bits };
}));

const sockets = new Set<WebSocket>();
const active = new Set<(now: number) => void>();
const joined = { party: 0, quickplay: 0, presence: 0 };
const failures = new Map<string, number>();
const traffic = { authoritative: new Traffic(), rollback: new Traffic(), presence: new Traffic() };
const shards = new Map<string, { peak: number; tickLagMs: Distribution }>();
const latency = { tickLagMs: new Distribution(), inputToSnapshotMs: new Distribution(),
  inputToRelayMs: new Distribution(), admissionMs: new Distribution() };
const steady = { minOnline: Infinity, tickLagMs: new Distribution(), inputToSnapshotMs: new Distribution(),
  inputToRelayMs: new Distribution() };
const sent = new Map<string, number>();
let rounds = 0;
let resyncs = 0;
let updates = 0;
let peak = 0;
let stopping = false;

function sample(metric: 'tickLagMs' | 'inputToSnapshotMs' | 'inputToRelayMs', elapsed: number, now: number) {
  latency[metric].add(elapsed);
  if (now >= steadyAt) steady[metric].add(elapsed);
}

function fail(reason: string) {
  if (!stopping) failures.set(reason, (failures.get(reason) ?? 0) + 1);
}

function open(path: string, ticket?: string) {
  const ws = new WebSocket(`ws://127.0.0.1:8790${path}`, ticket ? [ticket] : [], {
    origin: 'http://127.0.0.1:4173', handshakeTimeout: 10_000, perMessageDeflate: false,
  });
  sockets.add(ws);
  ws.binaryType = 'arraybuffer';
  ws.on('error', () => fail('transport'));
  ws.on('close', () => sockets.delete(ws));
  return ws;
}

function listen(ws: WebSocket, receive: (data: ArrayBuffer) => void) {
  ws.on('message', (data, binary) => {
    if (stopping || ws.readyState !== WebSocket.OPEN || !binary) return;
    try {
      receive(data as ArrayBuffer);
    } catch {
      fail('invalid packet or simulation');
      ws.close();
    }
  });
}

function visitor(slug?: string) {
  const ws = open(`/presence?id=${crypto.randomUUID()}${slug ? `&game=${slug}` : ''}`);
  const counter = traffic.presence;
  let keepalive: ReturnType<typeof setInterval> | undefined;
  ws.on('open', () => {
    joined.presence++;
    counter.change(1, performance.now());
    keepalive = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send('ping');
        counter.upstream++;
      }
    }, 25_000);
  });
  listen(ws, data => {
    decodePresence(data);
    counter.downstream++;
    updates++;
  });
  ws.on('close', () => {
    if (keepalive) counter.change(-1, performance.now());
    clearInterval(keepalive);
    fail('presence closed');
  });
}

type Game = typeof games[number];
type Mode = 'party' | 'quickplay';

function match(game: Game, mode: Mode, ticket: string, started: number) {
  const [region, index, id] = ticket.split('.');
  const shard = `${region}:${index}`;
  const ws = open(`/match/${region}/${index}`, ticket);
  const counter = traffic[game.sim.mode];
  let timeline: Timeline<unknown> | undefined;
  let nextInput = 0;
  let move = 0;
  let bits = 0;
  let voted = false;
  function send(writer: Writer) {
    if (ws.readyState !== WebSocket.OPEN || stopping) return;
    const data = writer.finish();
    if (data[0] === Op.Input || data[0] === Op.InputAck) {
      const input = new Reader(data);
      const key = `${id}:${input.uint()}:${timeline!.seat}:${input.uint()}`;
      sent.set(key, performance.now());
    }
    ws.send(data);
    counter.upstream++;
  }
  function tick(now: number) {
    if (!timeline || voted) return;
    if (now >= nextInput) {
      bits = bits ? 0 : game.bits[move++ % game.bits.length];
      nextInput = now + 1000 / rate;
    }
    timeline.tick(now, bits);
  }
  listen(ws, data => {
    const now = performance.now();
    const packet = new Reader(data);
    counter.downstream++;
    if (packet.op === Op.Start) {
      const next = new Timeline(game.sim, packet, send, now);
      if (!timeline) {
        joined[mode]++;
        counter.change(1, now);
        latency.admissionMs.add(now - started);
        active.add(tick);
      } else if (timeline.number === next.number) resyncs++;
      timeline = next;
      nextInput = now + Math.random() * 1000 / rate;
      voted = false;
      return;
    }
    if (!timeline) throw new Error('Missing start');
    if (packet.op === Op.Timing) {
      const lag = packet.uint();
      const count = packet.uint();
      const bucket = shards.get(shard) ?? { peak: 0, tickLagMs: new Distribution() };
      bucket.peak = Math.max(bucket.peak, count);
      bucket.tickLagMs.add(lag);
      shards.set(shard, bucket);
      sample('tickLagMs', lag, now);
    } else if (packet.op === Op.Result) {
      if (!voted) {
        if (timeline.seat === 0) rounds++;
        voted = true;
        send(timeline.command(Op.Vote));
      }
    } else if (packet.op === Op.Left || packet.op === Op.Paused) {
      fail('opponent left');
      ws.close();
    } else {
      if (packet.op === Op.Snapshot || packet.op === Op.Relay) {
        const probe = new Reader(data);
        let frame = probe.uint();
        const relay = packet.op === Op.Relay;
        const seat = relay ? probe.uint() : timeline.seat;
        if (!relay) {
          probe.uint();
          frame = probe.uint() - 1;
        }
        const key = `${id}:${timeline.number}:${seat}:${frame}`;
        const time = sent.get(key);
        if (time !== undefined) {
          sample(relay ? 'inputToRelayMs' : 'inputToSnapshotMs', now - time, now);
          sent.delete(key);
        }
      }
      timeline.receive(packet, now);
    }
  });
  ws.on('close', () => {
    if (active.delete(tick)) counter.change(-1, performance.now());
    fail('match closed');
  });
}

function lobby(game: Game, mode: Mode, code?: string) {
  const started = performance.now();
  const ws = open(`/${mode}/${game.slug}${code ? `/${code}` : ''}`);
  let handedOff = false;
  listen(ws, data => {
    const packet = new Reader(data);
    const text = new TextDecoder().decode(packet.rest());
    if (packet.op === Op.Room && /^[A-Z2-9]{6}$/.test(text) && !code) lobby(game, mode, text);
    if (packet.op === Op.Ticket) {
      handedOff = true;
      match(game, mode, text, started);
      ws.close();
    }
  });
  ws.on('close', () => { if (!handedOff) fail('lobby closed'); });
}

const start = performance.now();
const steadyAt = start + ramp * 1000;
const queue = schedule(party, quickplay, presence);
let cursor = 0;
let sampleAt = 0;
const online = () => active.size + traffic.presence.players;
process.once('SIGINT', () => { stopping = true; });
while (!stopping && performance.now() < steadyAt + duration * 1000) {
  const now = performance.now();
  while (cursor < queue.length && queue[cursor].at * ramp * 1000 <= now - start) {
    const { mode, index } = queue[cursor++];
    const game = games[index % games.length];
    if (mode === 'presence') visitor(index % 3 ? game.slug : undefined);
    else {
      lobby(game, mode);
      if (mode === 'quickplay') lobby(game, mode);
    }
  }
  for (const tick of active) tick(now);
  peak = Math.max(peak, online());
  if (now >= steadyAt) steady.minOnline = Math.min(steady.minOnline, online());
  if (now >= sampleAt) {
    console.error(`${Math.round((now - start) / 1000)}s: ${online()}/${total} connected; ${active.size} playing`);
    for (const [key, at] of sent) if (at < now - 5000) sent.delete(key);
    sampleAt = now + 5000;
  }
  await sleep(10);
}
stopping = true;
const end = performance.now();
if (online() !== total || failures.size || (party + quickplay && !shards.size)) process.exitCode = 1;
console.log(JSON.stringify({
  requested: { party, quickplay, presence, ramp, duration, rate, games: values.games },
  joined, peak, online: online(), rounds, resyncs, presenceUpdates: updates,
  failures: Object.fromEntries(failures), shards: Object.fromEntries(shards), latency, steady,
  traffic: Object.fromEntries(Object.entries(traffic).map(([mode, counter]) => [mode, counter.report(end)])),
}, null, 2));
for (const ws of sockets) ws.close();
setTimeout(() => { for (const ws of sockets) ws.terminate(); }, 2000).unref();
