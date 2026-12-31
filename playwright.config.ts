import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  // A forgotten test.only would skip the other tests and still pass.
  forbidOnly: true,
  workers: 3,
  timeout: 60_000,
  // CI uploads the HTML report when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'app', testIgnore: 'speed.spec.ts' },
    // Runs by itself afterwards, so other tests don't slow it down.
    { name: 'speed', testMatch: 'speed.spec.ts', dependencies: ['app'] },
  ],
})
