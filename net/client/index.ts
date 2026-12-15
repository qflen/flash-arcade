import type { Seat } from '../protocol/game.ts';
import { Op, Reader, Writer } from '../protocol/wire.ts';
import { Timeline } from './timeline.ts';
import type { Options, Session, Status } from './types.ts';
import { apiURL } from './url.ts';
import { enterMatch } from './presence.ts';

export { watchPresence } from './presence.ts';
export type { Counts } from './presence.ts';
export type * from './types.ts';

function socket(path: string, ticket?: string) {
  const url = apiURL(path);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(url, ticket ? [ticket] : []);
  ws.binaryType = 'arraybuffer';
  return ws;
}

export function endedAsRestart(update: Status, restartAt: number | undefined, now: number) {
  return update.phase === 'error' && restartAt !== undefined && restartAt <= now;
}

export function connect<S>({ slug, sim, launch, onStatus }: Options<S>): Session<S> {
  if (launch.mode === 'solo' || launch.mode === 'title') throw new Error('Expected an online launch');
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('Invalid game');
  let ws: WebSocket;
  let timeline: Timeline<S> | undefined;
  let phase: Status['phase'] = 'connecting';
  let bits = 0;
  let retryUntil = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let restartAt: number | undefined;
  let restarted = false;
  let last: Status = { phase };
  let leaveMatch: (() => void) | undefined;
  let clock: ReturnType<typeof setInterval> | undefined;
  const keepalive = setInterval(() => {
    if (!timeline && ws?.readyState === WebSocket.OPEN) ws.send('ping');
  }, 25_000);

  function status(update: Status) {
    phase = update.phase;
    clearInterval(clock);
    if (phase === 'playing') {
      clock = setInterval(() => timeline?.tick(performance.now(), bits), 1000 / 60);
    }
    last = { ...update, seat: timeline?.seat, restartAt, restarted: restarted || undefined };
    onStatus(last);
  }

  function restart(deadline?: number) {
    restartAt = deadline;
    window.dispatchEvent(new CustomEvent('arcade-restart', { detail: deadline }));
    if (last.phase === 'finished' && !stopped) status(last);
  }

  function stop(update: Status) {
    if (stopped) return;
    stopped = true;
    if (endedAsRestart(update, restartAt, Date.now())) restarted = true;
    if (update.phase === 'closed') restart();
    leaveMatch?.();
    clearInterval(clock);
    clearInterval(keepalive);
    clearTimeout(retry);
    ws?.close();
    status(update);
  }

  function send(packet: Writer) {
    if (ws.readyState === WebSocket.OPEN) ws.send(packet.finish());
  }

  function match(ticket: string) {
    const [region, index] = ticket.split('.');
    const current = ws = socket(`/match/${region}/${index}`, ticket);
    current.onmessage = event => {
      if (stopped || current !== ws) return;
      const packet = new Reader(event.data);
      switch (packet.op) {
        case Op.Start: {
          leaveMatch ??= enterMatch();
          retryUntil = 0;
          const previous = timeline?.number;
          timeline = new Timeline(sim, packet, send, performance.now());
          if (previous !== timeline.number) bits = 0;
          if (phase !== 'playing' || previous !== timeline.number) status({ phase: 'playing', match: ticket, round: timeline.number });
          break;
        }
        case Op.Paused:
          status({ phase: 'opponent-disconnected' });
          break;
        case Op.Left:
          stop({ phase: 'opponent-left' });
          break;
        case Op.Drain:
          restart(Date.now() + packet.uint());
          break;
        case Op.Restarted:
          restart(Date.now());
          restarted = true;
          stop({ phase: 'error', reason: 'Server restarted. Start a new match.' });
          break;
        case Op.Result: {
          const result = packet.text() as Status['result'];
          const loser = packet.uint();
          const votes = packet.uint();
          timeline!.receive(packet, performance.now());
          const seat = timeline!.seat;
          status({
            phase: 'finished', result, forfeitedBy: loser < 2 ? loser as Seat : undefined,
            voted: !!(votes & (1 << seat)), opponentVoted: !!(votes & (1 << (1 - seat))),
            match: ticket,
            round: timeline!.number,
          });
          break;
        }
        default:
          timeline?.receive(packet, performance.now());
      }
    };
    current.onclose = () => {
      if (stopped || current !== ws) return;
      retryUntil ||= Date.now() + 15_000;
      if (Date.now() >= retryUntil) return stop({ phase: 'error', reason: 'Connection lost' });
      status({ phase: 'reconnecting' });
      retry = setTimeout(() => match(ticket), 400);
    };
  }

  function lobby() {
    if (stopped) return;
    if (launch.mode === 'join' && !/^[A-Z2-9]{6}$/.test(launch.room)) {
      return stop({ phase: 'error', reason: 'Invalid room' });
    }
    const path = launch.mode === 'quickplay' ? `/quickplay/${slug}` : `/party/${slug}`;
    const current = ws = socket(launch.mode === 'join' ? `${path}/${launch.room}` : path);
    status({ phase: 'connecting' });
    current.onopen = () => {
      if (!stopped && launch.mode === 'quickplay') status({ phase: 'searching' });
    };
    current.onmessage = event => {
      if (stopped || current !== ws || event.data === 'pong') return;
      const packet = new Reader(event.data);
      const text = new TextDecoder().decode(packet.rest());
      if (packet.op === Op.Room) {
        const url = new URL(`${import.meta.env.BASE_URL}games/${slug}/`, location.origin);
        url.searchParams.set('room', text);
        status({ phase: 'hosting', link: url.href });
      } else if (packet.op === Op.Ticket) {
        clearInterval(keepalive);
        match(text);
        current.close();
      } else if (packet.op === Op.StillSearching) {
        status({ phase: 'still-searching' });
      }
    };
    current.onclose = event => {
      if (current === ws) stop({ phase: 'error', reason: event.reason || 'Could not join' });
    };
  }

  queueMicrotask(lobby);
  return {
    input(value) {
      if (value === (value & 65535) && sim.validInput(value)) bits = value;
    },
    select(value) {
      if (phase === 'playing' && value === (value & 65535) && sim.validInput(value))
        send(timeline!.command(Op.Select).uint(value));
    },
    sample: () => timeline?.sample(performance.now()) ?? null,
    forfeit() {
      if (phase === 'playing') send(timeline!.command(Op.Forfeit));
    },
    rematch() {
      if (phase === 'finished' && !restartAt) send(timeline!.command(Op.Vote));
    },
    close() {
      if (timeline && !stopped) send(new Writer(Op.Leave));
      if (stopped && restartAt) restart();
      stop({ phase: 'closed' });
    },
  };
}
