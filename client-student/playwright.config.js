import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  // e2e/realtime needs the real API: run it with playwright.realtime.config.js.
  // e2e/visual runs from playwright.visual.config.js.
  testIgnore: ['realtime/**', 'visual/**'],
  fullyParallel: true,
  reporter: 'list',
  // The Vite dev server compiles modules on first request, which can take several seconds.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    // Optional: PLAYWRIGHT_CHANNEL=chrome or msedge drives an installed browser instead of the
    // downloaded Playwright Chromium.
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    env: { VITE_USE_MOCK_API: 'true' },
    timeout: 30_000,
  },
})
