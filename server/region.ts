import type { Region } from '../net/protocol/game.ts';

export function regionOf(cf?: { continent?: string; longitude?: string }): Region {
  switch (cf?.continent) {
    case 'NA': return Number(cf.longitude) < -100 ? 'wnam' : 'enam';
    case 'SA': return 'sam';
    case 'AS':
    case 'OC': return 'apac';
    default: return 'weur';
  }
}

export function allowed(origin: string, site: string, dev: boolean) {
  return origin === 'https://qflen.github.io' ||
    (site.startsWith('https://') && origin === site) ||
    (dev && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin));
}
