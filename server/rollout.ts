import type { Env } from './env.ts';
import type { Color } from '../net/protocol/game.ts';

export type Deployment = { active: Color; deadline: number };
export const drainSeconds = 32 * 60;

export function namespace(env: Env, color: Color) {
  if (color === 'green') {
    if (!env.GREEN) throw new Error('Missing green backend');
    return env.GREEN;
  }
  return env.MATCHES;
}

export async function control(request: Request, env: Env) {
  const secret = env.ROLLOUT_TOKEN;
  if (!env.GREEN || !secret || secret.length < 32 || request.method !== 'POST' || request.headers.has('Origin')) {
    return new Response(null, { status: 404 });
  }
  const utf8 = new TextEncoder();
  const provided = utf8.encode(request.headers.get('Authorization') ?? '');
  const expected = utf8.encode(`Bearer ${secret}`);
  if (provided.length !== expected.length || !crypto.subtle.timingSafeEqual(provided, expected)) {
    return new Response(null, { status: 403 });
  }
  const action = new URL(request.url).pathname.slice('/_rollout/'.length);
  const hub = env.PRESENCE_HUB.getByName('site');
  if (action === 'status') return Response.json(await hub.deployment());
  if (action !== 'blue' && action !== 'green') return new Response(null, { status: 400 });
  const result = await hub.promote(action);
  return result ? Response.json(result) : new Response('Previous drain still active', { status: 409 });
}
