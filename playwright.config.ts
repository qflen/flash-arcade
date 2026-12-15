import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/flash-arcade/';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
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
