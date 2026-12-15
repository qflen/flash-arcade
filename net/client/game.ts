import type { GameManifest } from '../protocol/manifest';

export type Game = GameManifest & { slug: string };
export type Launch =
  | { mode: 'title' | 'party' | 'quickplay' | 'solo' }
  | { mode: 'join'; room: string };

export function launchFrom(query: URLSearchParams): Launch {
  const room = query.get('room');
  if (room) return { mode: 'join', room };
  const mode = query.get('mode');
  if (mode === 'party' || mode === 'quickplay' || mode === 'solo') return { mode };
  return { mode: 'title' };
}

export type Mount = (canvas: HTMLCanvasElement, game: Game, launch: Launch) => void;
