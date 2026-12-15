import { defineConfig } from 'vite';
import { slugs } from './tools/catalog.ts';

export default defineConfig(({ mode }) => ({
  base: '/flash-arcade/',
  plugins: [{
    name: 'static-game-pages',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') this.error('Missing portal entry point');
      const pages = slugs();
      if (mode === 'e2e') pages.push('test-grid', 'test-rally');
      for (const slug of pages) {
        this.emitFile({ type: 'asset', fileName: `games/${slug}/index.html`, source: index.source });
      }
    },
  }],
}));
