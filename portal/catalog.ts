import type { Game, Mount } from '../net/client/game';
import type { GameManifest } from '../net/protocol/manifest';

const manifests = import.meta.glob<GameManifest>('../games/*/manifest.ts', {
  eager: true, import: 'default',
});
const clients = import.meta.glob<Mount>('../games/*/client.ts', { import: 'mount' });

export interface GameTiles {
  tiles: readonly { id: string; label: string; params: Record<string, string> }[];
  drawTile(ctx: CanvasRenderingContext2D, id: string, size: number): void;
  controls?: {
    players: readonly [string, string];
    up: string;
    down: string;
    move: string;
  };
}

const artwork = import.meta.glob<GameTiles>('../games/*/tiles.ts');

export async function loadTiles(slug: string) {
  return artwork[`../games/${slug}/tiles.ts`]?.();
}

export const published: Game[] = Object.entries(manifests).map(([path, manifest]) => ({
  ...manifest, slug: path.split('/')[2],
}));

export const games = [...published];

if (import.meta.env.MODE === 'e2e') {
  const fixtures = import.meta.glob<GameManifest>('../tests/fixtures/*/manifest.ts', { import: 'default' });
  const mounts = import.meta.glob<Mount>('../tests/fixtures/*/client.ts', { import: 'mount' });
  for (const [path, load] of Object.entries(fixtures)) {
    const slug = path.split('/')[3];
    games.push({ ...await load(), slug });
    clients[`../games/${slug}/client.ts`] = mounts[`../tests/fixtures/${slug}/client.ts`];
  }
}

export function loadGame(slug: string) {
  return clients[`../games/${slug}/client.ts`]();
}
