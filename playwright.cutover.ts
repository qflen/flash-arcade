import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4190/flash-arcade/';
const worker = 'http://127.0.0.1:8792';
const configs = ['gateway', 'blue', 'green'].map(name => `-c server/.wrangler/cutover/${name}.json`).join(' ');
const state = `server/.wrangler/cutover/state-${crypto.randomUUID()}`;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/cutover.e2e.ts',
  timeout: 110_000,
  reporter: process.env.CI ? 'list' : [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-cutover' }]],
  use: { baseURL },
  webServer: [
    {
      command: 'npx vite build --mode e2e --outDir dist-cutover && npx vite preview --outDir dist-cutover --host 127.0.0.1 --port 4190 --strictPort',
      env: { VITE_WORKER_ORIGIN: worker },
      url: baseURL,
    },
    {
      command: `npx wrangler dev ${configs} --local --ip 127.0.0.1 --port 8792 --persist-to ${state}`,
      url: `${worker}/presence`,
    },
  ],
});
