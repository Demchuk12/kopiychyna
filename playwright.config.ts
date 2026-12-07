import { defineConfig, devices } from '@playwright/test';

/** Needs the local Supabase stack: `npm run db:start`. */
export default defineConfig({
  testDir: './e2e',
  // Each test signs up its own people, so tests share one database safely.
  workers: 2,
  timeout: 90_000,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4210',
    ...devices['Desktop Chrome'],
    locale: 'uk-UA',
    trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: {
    command: 'npx ng serve --port 4210',
    url: 'http://localhost:4210',
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
});
