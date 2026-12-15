import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/flash-arcade/';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: [
    { command: 'npm run preview -- --host 127.0.0.1', url: baseURL },
    { command: 'npm run worker', url: 'http://127.0.0.1:8787/presence' },
  ],
});
