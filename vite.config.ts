import { defineConfig } from 'vite';
import { slugs } from './tools/catalog.ts';

export default defineConfig({
  base: '/flash-arcade/',
  plugins: [{
    name: 'static-game-pages',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') this.error('Missing portal entry point');
      for (const slug of slugs()) {
        this.emitFile({ type: 'asset', fileName: `games/${slug}/index.html`, source: index.source });
      }
    },
  }],
});
