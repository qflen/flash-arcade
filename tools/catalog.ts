import { existsSync, globSync } from 'node:fs';
import { join, sep } from 'node:path';

export function slugs(cwd = process.cwd()): string[] {
  return globSync('games/*/manifest.ts', { cwd }).map(path => {
    const slug = path.split(sep)[1];
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(`Expected a lowercase kebab-case game folder: ${path}`);
    }
    if (!existsSync(join(cwd, 'games', slug, 'client.ts'))) {
      throw new Error(`Missing games/${slug}/client.ts`);
    }
    return slug;
  }).sort();
}

export function serverCatalog(games: string[]): string {
  return [
    `import type { GameManifest } from '../net/protocol/manifest';`,
    `import type { Sim } from '../net/protocol/game';`,
    ...games.map((slug, i) => `import game${i} from '../games/${slug}/manifest';`),
    ...games.map((slug, i) => `import sim${i} from '../games/${slug}/sim/index';`),
    `export const games = new Map<string, GameManifest>([`,
    ...games.map((slug, i) => `  ['${slug}', game${i}],`),
    `]);`,
    `export const sims = new Map<string, Sim<unknown>>([`,
    ...games.map((slug, i) => `  ['${slug}', sim${i}],`),
    `]);`,
    '',
  ].join('\n');
}
