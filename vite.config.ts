import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import { slugs } from './tools/catalog.ts';
import { missingPage } from './portal/missing.ts';

export default defineConfig(({ mode }) => ({
  base: mode === 'staging' ? '/' : '/flash-arcade/',
  define: mode === 'staging' ? { 'import.meta.env.VITE_WORKER_ORIGIN': 'location.origin' } : {},
  plugins: [{
    name: 'worker-origin-warning',
    configResolved(config) {
      if (config.mode === 'production' && !process.env.VITE_WORKER_ORIGIN) {
        config.logger.warn('No VITE_WORKER_ORIGIN: this build will call the Pages host. '
          + 'Set it to the Worker origin for launch (see server/go-live.md).');
      }
    },
  }, {
    name: 'static-game-pages',
    enforce: 'post',
    configurePreviewServer(server) {
      const base = server.config.base;
      const out = server.config.build.outDir;
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0];
        if (!req.headers.accept?.includes('text/html') || !path?.startsWith(base)) return next();
        const route = path.slice(base.length).replace(/(^|\/)index\.html$/, '').replace(/\/$/, '');
        if (!route || route === '404.html') return next();
        if (existsSync(join(out, route))) return next();
        if (/^games\/[a-z0-9-]+$/.test(route) && existsSync(join(out, route, 'index.html'))) return next();
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(missingPage(base));
      });
    },
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') this.error('Missing portal entry point');
      this.emitFile({ type: 'asset', fileName: '404.html', source: missingPage(mode === 'staging' ? '/' : '/flash-arcade/') });
      const pages = slugs();
      if (mode === 'e2e') pages.push('test-grid', 'test-rally');
      for (const slug of pages) {
        this.emitFile({ type: 'asset', fileName: `games/${slug}/index.html`, source: index.source });
      }
    },
  }],
}));
