import { existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const BASE = '/flash-arcade/';
const ROOT = dirname(fileURLToPath(import.meta.url));
const GAMES_DIR = resolve(ROOT, 'games');
const SLUG_PATTERN = /^_?[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_SLUGS = new Set(['assets', 'portal', 'games', 'shared', 'tests']);

/**
 * Every folder in /games that contains an index.html is a game. Nothing else
 * needs to be registered: the folder name is the slug and the output path.
 */
export function discoverGames(): string[] {
  if (!existsSync(GAMES_DIR)) return [];
  return readdirSync(GAMES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(resolve(GAMES_DIR, entry.name, 'index.html')))
    .map((entry) => {
      if (!SLUG_PATTERN.test(entry.name) || RESERVED_SLUGS.has(entry.name)) {
        throw new Error(`games/${entry.name}: folder names must be lowercase kebab-case and not one of ${[...RESERVED_SLUGS].join(', ')}`);
      }
      return entry.name;
    })
    .sort();
}

/** Maps source HTML locations to their published location (portal at root, games at /<slug>/). */
function publishedPath(sourcePath: string): string | null {
  if (sourcePath === 'portal/index.html') return 'index.html';
  const match = /^games\/([^/]+)\/index\.html$/.exec(sourcePath);
  return match ? `${match[1]}/index.html` : null;
}

function arcadeLayout(): Plugin {
  return {
    name: 'flash-arcade-layout',
    // Dev server mirrors the published layout: /<base>/ is the portal, /<base>/<slug>/ a game.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (!req.url?.startsWith(BASE)) return next();
        const [path, query] = req.url.slice(BASE.length).split(/\?(.*)/s);
        const suffix = query ? `?${query}` : '';
        const [head, ...rest] = path.split('/');
        if (rest.length > 0 && discoverGames().includes(head)) {
          req.url = `${BASE}games/${head}/${rest.join('/') || 'index.html'}${suffix}`;
        } else if (rest.length === 0 && existsSync(resolve(ROOT, 'portal', head || 'index.html'))) {
          req.url = `${BASE}portal/${head || 'index.html'}${suffix}`;
        }
        next();
      });
    },
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const [key, output] of Object.entries(bundle)) {
        if (output.type !== 'asset' || !output.fileName.endsWith('.html')) continue;
        const target = publishedPath(output.fileName);
        if (!target) this.error(`Unexpected HTML output ${output.fileName}`);
        delete bundle[key];
        this.emitFile({ type: 'asset', fileName: target, source: output.source });
      }
    },
  };
}

export default defineConfig({
  base: BASE,
  root: ROOT,
  publicDir: false,
  resolve: {
    alias: { '@shared': resolve(ROOT, 'shared') },
  },
  plugins: [arcadeLayout()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      input: {
        portal: resolve(ROOT, 'portal/index.html'),
        ...Object.fromEntries(discoverGames().map((slug) => [`game-${slug}`, resolve(GAMES_DIR, slug, 'index.html')])),
      },
    },
  },
  preview: { port: 4173, strictPort: true },
  server: { port: 5173 },
});
