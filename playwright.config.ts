import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/flash-arcade/';
const presence = /@presence\b/;

export default defineConfig({
  testDir: './tests',
  globalSetup: './tests/global-setup.ts',
  testMatch: '**/*.spec.ts',
  // @perf (frame rate) and @alone (shared matchmaker) run one at a time after the parallel
  // functional suite, so timings and queue pairs cannot be disturbed by a sibling test.
  projects: [
    { name: 'functional', grepInvert: /@(perf|alone|presence)\b/ },
    {
      name: 'perf', grep: /@(perf|alone)\b/, dependencies: ['functional'], workers: 1,
      use: { trace: 'off', video: 'off' },
    },
    {
      name: 'presence', grep: presence, dependencies: ['functional', 'perf'], workers: 1,
      use: { trace: 'off', video: 'off' },
    },
  ],
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'npx vite build --mode e2e --outDir dist-e2e && npm run preview -- --host 127.0.0.1 --outDir dist-e2e',
      url: baseURL,
    },
    {
      command: 'npm run generate && npx wrangler dev tests/worker.ts --local --config server/wrangler.e2e.jsonc --ip 127.0.0.1 --port 8787 --var DEV:true --var PRESENCE_INTERVAL_MS:250 --var MATCH_REPORT_MS:250',
      url: 'http://127.0.0.1:8787/presence',
    },
  ],
});
