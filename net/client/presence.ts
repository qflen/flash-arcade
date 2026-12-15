import { apiURL } from './url.ts';
import { decodePresence, presenceId, replaced, sameCounts, type Counts } from '../protocol/presence.ts';

export type { Counts } from '../protocol/presence.ts';

const subscriptions = new Set<() => void>();
let matches = 0;

export function enterMatch() {
  if (++matches === 1) subscriptions.forEach(refresh => refresh());
  return () => {
    if (--matches === 0) subscriptions.forEach(refresh => refresh());
  };
}

function clientId(): string {
  const key = 'flash-arcade:presence';
  const id = crypto.randomUUID();
  try {
    const saved = localStorage.getItem(key);
    if (saved && presenceId.test(saved)) return saved;
    localStorage.setItem(key, id);
  } catch {
    return id;
  }
  return id;
}

export function watchPresence(game: string | null, onCounts: (counts: Counts) => void): () => void {
  const http = apiURL('/presence');
  const url = new URL(http);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('id', clientId());
  if (game !== null) url.searchParams.set('game', game);

  let socket: WebSocket | undefined;
  let last: Counts | undefined;
  let pollingOnly = false;
  let pending: AbortController | undefined;
  let stopped = false;
  let keepalive: ReturnType<typeof setInterval> | undefined;

  function publish(counts: Counts) {
    if (stopped || sameCounts(last, counts)) return;
    last = counts;
    onCounts(counts);
  }

  async function poll() {
    pending?.abort();
    const request = new AbortController();
    pending = request;
    let counts: Counts;
    try {
      const response = await fetch(http, { signal: request.signal });
      if (!response.ok) return;
      counts = await response.json();
    } catch {
      return;
    }
    if (!request.signal.aborted) publish(counts);
  }

  function connect() {
    if (socket) return;
    void poll();
    if (pollingOnly || matches) return;
    try {
      socket = new WebSocket(url);
    } catch {
      pollingOnly = true;
      return;
    }
    const ws = socket;
    ws.binaryType = 'arraybuffer';
    let awaitingPong = false;
    keepalive = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN || awaitingPong) return ws.close();
      awaitingPong = true;
      ws.send('ping');
    }, 25_000);
    ws.onmessage = event => {
      if (event.data === 'pong') {
        awaitingPong = false;
        return;
      }
      let counts: Counts;
      try {
        counts = decodePresence(event.data);
      } catch {
        ws.close();
        return;
      }
      pending?.abort();
      publish(counts);
    };
    ws.onclose = event => {
      if (socket !== ws) return;
      clearInterval(keepalive);
      socket = undefined;
      pollingOnly = event.code === replaced;
    };
  }

  function refresh() {
    clearInterval(keepalive);
    socket?.close();
    socket = undefined;
    connect();
  }
  subscriptions.add(refresh);
  connect();
  const retry = setInterval(connect, 10_000);
  return () => {
    stopped = true;
    subscriptions.delete(refresh);
    clearInterval(retry);
    clearInterval(keepalive);
    pending?.abort();
    socket?.close();
  };
}
