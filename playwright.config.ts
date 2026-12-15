import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/flash-arcade/';
const perf = /@perf\b/;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  // Tag FPS tests with { tag: '@perf' } so each runs alone after the parallel functional suite.
  projects: [
    { name: 'functional', grepInvert: perf },
    {
      name: 'perf', grep: perf, dependencies: ['functional'], workers: 1,
      use: { trace: 'off', video: 'off' },
    },
  ],
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: [
    { command: 'npm run preview -- --host 127.0.0.1 --outDir dist-e2e', url: baseURL },
    {
      command: 'npx wrangler dev tests/worker.ts --local --config server/wrangler.jsonc --ip 127.0.0.1 --port 8787 --var DEV:true',
      url: 'http://127.0.0.1:8787/presence',
    },
  ],
});
