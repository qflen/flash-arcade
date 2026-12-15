import type { Game, Mount } from '../net/client/game';
import type { GameManifest } from '../net/protocol/manifest';

const manifests = import.meta.glob<GameManifest>('../games/*/manifest.ts', {
  eager: true, import: 'default',
});
const clients = import.meta.glob<Mount>('../games/*/client.ts', { import: 'mount' });

export const games: Game[] = Object.entries(manifests).map(([path, manifest]) => ({
  ...manifest, slug: path.split('/')[2],
}));

export function loadGame(slug: string) {
  return clients[`../games/${slug}/client.ts`]();
}
