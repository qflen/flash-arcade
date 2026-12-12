import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

/**
 * Tests run against the production build (`npm run build` first), served by
 * `vite preview` under the real /flash-arcade/ base, so they exercise exactly
 * what GitHub Pages serves.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/flash-arcade/`,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } }],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}/flash-arcade/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
