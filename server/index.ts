import { DurableObject } from 'cloudflare:workers';
import { games } from './catalog.generated';

interface Env {
  PRESENCE_HUB: DurableObjectNamespace<PresenceHub>;
}

export class PresenceHub extends DurableObject<Env> {
  async counts() {
    return { total: 0, games: Object.fromEntries(Array.from(games.keys(), slug => [slug, 0])) };
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/presence') return new Response(null, { status: 404 });
    if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
    const hub = env.PRESENCE_HUB.getByName('site');
    return Response.json(await hub.counts());
  },
} satisfies ExportedHandler<Env>;
