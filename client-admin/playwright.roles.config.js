import { defineConfig, devices } from '@playwright/test'

// Per-role admin flows against the real API (with Socket.IO) and a throwaway MongoDB database,
// with no mocks. Needs a local MongoDB. The database named here is dropped and re-seeded by each
// spec; it must contain "_e2e".
export const rolesE2e = {
  apiPort: Number(process.env.E2E_API_PORT || 5065),
  appPort: Number(process.env.E2E_APP_PORT || 5196),
  mongoUri:
    process.env.E2E_MONGO_URI || 'mongodb://127.0.0.1:27017/yuvatha_e2e_admin?directConnection=true',
}
const apiOrigin = `http://127.0.0.1:${rolesE2e.apiPort}`
const appOrigin = `http://127.0.0.1:${rolesE2e.appPort}`
// Test-only secrets for a server that lives for the length of the run.
const testSecret = (name) => `e2e-admin-roles-${name}-`.padEnd(48, 'x')

export default defineConfig({
  testDir: './e2e/roles',
  workers: 1,
  reporter: 'list',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  globalTeardown: './e2e/roles/teardown.mjs',
  use: {
    baseURL: appOrigin,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } }],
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
        PORT: String(rolesE2e.apiPort),
        MONGO_URI: rolesE2e.mongoUri,
        JWT_SECRET: testSecret('access'),
        JWT_REFRESH_SECRET: testSecret('refresh'),
        OTP_PEPPER: testSecret('otp'),
        TOTP_ENCRYPTION_KEY: testSecret('totp'),
        OTP_MODE: 'test',
        // Two-factor sign-in is covered by AuthPage tests; these flows start after it.
        ADMIN_MFA_DISABLED: 'true',
        CLIENT_STUDENT_URL: 'http://127.0.0.1:5197',
        CLIENT_ADMIN_URL: appOrigin,
        ITDA_AUTO_DECISION_HOURS: '0',
        VIRUS_SCAN_REQUIRED: 'false',
      },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${rolesE2e.appPort}`,
      url: appOrigin,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        VITE_API_URL: `${apiOrigin}/api`,
        VITE_SOCKET_URL: apiOrigin,
      },
    },
  ],
})
