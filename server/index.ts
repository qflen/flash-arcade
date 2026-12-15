import { games } from './catalog.generated';
import type { Env } from './env.ts';
import { handlePresence } from './presence.ts';
import { handleLobby } from './lobby.ts';
import { allowed, regionOf } from './region.ts';
import { parseTicket } from './tickets.ts';
import { control, namespace } from './rollout.ts';

async function loadTest(request: Request, env: Env) {
  const key = env.LOADTEST_KEY;
  const given = request.headers.get('x-loadtest-key') ?? '';
  if (!key || key.length < 16 || given.length !== key.length) return false;
  const digest = async (value: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([digest(key), digest(given)]);
  return a.every((byte, i) => byte === b[i]);
}
import { missingPage } from '../portal/missing.ts';

export { PresenceHub, PresenceShard } from './presence.ts';
export { Matchmaker, PartyRoom } from './lobby.ts';
export { MatchShard } from './match-shard.ts';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/_rollout/')) return control(request, env);
    const origin = request.headers.get('Origin');
    const ws = request.headers.get('Upgrade')?.toLowerCase() === 'websocket';
    if (origin !== null ? !allowed(origin, url.origin, env.DEV === 'true') : ws) {
      return new Response(null, { status: 403 });
    }
    const headers = new Headers({ Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET' });
    if (origin) headers.set('Access-Control-Allow-Origin', origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'GET') return new Response(null, { status: 405, headers });
    if (url.pathname === '/presence') {
      const response = await handlePresence(request, env, ctx);
      if (response.webSocket) return response;
      const result = new Response(response.body, response);
      headers.forEach((value, key) => result.headers.set(key, value));
      return result;
    }
    if (!ws) {
      if (!request.headers.get('Accept')?.includes('text/html')) return new Response(null, { status: 404, headers });
      headers.set('Content-Type', 'text/html; charset=utf-8');
      return new Response(missingPage('/'), { status: 404, headers });
    }

    const key = request.headers.get('CF-Connecting-IP') ?? 'local';
    if (url.pathname.startsWith('/match/')) {
      const ticket = parseTicket(request.headers.get('Sec-WebSocket-Protocol'));
      if (!ticket || (ticket.color === 'green' && !env.GREEN) || url.pathname !== `/match/${ticket.region}/${ticket.index}`) {
        return new Response(null, { status: 403 });
      }
      return namespace(env, ticket.color).getByName(`${ticket.region}:${ticket.index}`).fetch(request);
    }
    const parts = /^\/(party|quickplay)\/([a-z0-9-]+)(?:\/([^/]+))?$/.exec(url.pathname);
    if (!parts || !games.has(parts[2])) return new Response(null, { status: 404 });
    const [, mode, slug, code] = parts;
    if (mode === 'quickplay' && code) return new Response(null, { status: 400 });
    const limiter = mode === 'party' ? env.ROOMS : env.QUEUE;
    if (!(await loadTest(request, env)) && !(await limiter.limit({ key })).success) {
      return new Response(null, { status: 429 });
    }
    return handleLobby(request, env, regionOf(request.cf), slug, mode === 'party' ? mode : 'quickplay', code);
  },
} satisfies ExportedHandler<Env>;
