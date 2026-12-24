import { defineConfig, devices } from '@playwright/test'

// Real-time end-to-end run: the real API (with Socket.IO) on a throwaway MongoDB database and the
// student app talking to it, with no mocks. Needs a local MongoDB (or `docker compose up mongo`).
// The database named here is dropped and re-seeded on every run; it must contain "_e2e".
export const realtimeE2e = {
  apiPort: Number(process.env.E2E_API_PORT || 5055),
  appPort: Number(process.env.E2E_APP_PORT || 5185),
  adminOrigin: 'http://127.0.0.1:5186',
  mongoUri:
    process.env.E2E_MONGO_URI ||
    'mongodb://127.0.0.1:27017/yuvatha_e2e_realtime?directConnection=true',
}
const apiOrigin = `http://127.0.0.1:${realtimeE2e.apiPort}`
const appOrigin = `http://127.0.0.1:${realtimeE2e.appPort}`
// Test-only secrets for a server that lives for the length of the run.
const testSecret = (name) => `e2e-realtime-${name}-`.padEnd(48, 'x')

export default defineConfig({
  testDir: './e2e/realtime',
  workers: 1,
  reporter: 'list',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: appOrigin,
    trace: 'retain-on-failure',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node server/src/server.js',
      // The repository root has no .env, so only the values below configure this server.
      cwd: '..',
      url: `${apiOrigin}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: 'test',
        PORT: String(realtimeE2e.apiPort),
        MONGO_URI: realtimeE2e.mongoUri,
        JWT_SECRET: testSecret('access'),
        JWT_REFRESH_SECRET: testSecret('refresh'),
        OTP_PEPPER: testSecret('otp'),
        TOTP_ENCRYPTION_KEY: testSecret('totp'),
        OTP_MODE: 'test',
        CLIENT_STUDENT_URL: appOrigin,
        CLIENT_ADMIN_URL: realtimeE2e.adminOrigin,
        ITDA_AUTO_DECISION_HOURS: '0',
        VIRUS_SCAN_REQUIRED: 'false',
      },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${realtimeE2e.appPort}`,
      url: appOrigin,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        VITE_USE_MOCK_API: 'false',
        VITE_API_URL: `${apiOrigin}/api`,
        VITE_SOCKET_URL: apiOrigin,
      },
    },
  ],
})
