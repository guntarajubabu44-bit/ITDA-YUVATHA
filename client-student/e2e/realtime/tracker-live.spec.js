import { expect, request as playwrightRequest, test } from '@playwright/test'
import { realtimeE2e } from '../../playwright.realtime.config.js'
import { seedRealtimeDatabase } from './seed.mjs'

const apiOrigin = `http://127.0.0.1:${realtimeE2e.apiPort}`
let seeded

test.use({ viewport: { width: 390, height: 844 } })

test.beforeAll(async () => {
  seeded = await seedRealtimeDatabase({ uri: realtimeE2e.mongoUri })
})

async function signInStudent(page) {
  await page.goto('/login?ui=next')
  await page.getByLabel('Mobile number or email').fill(seeded.credentials.student.mobile)
  await page.getByLabel('Password', { exact: true }).fill(seeded.credentials.student.password)
  const loginResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/auth/login') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Log in' }).click()
  const body = await (await loginResponse).json()
  // OTP_MODE=test returns the code to the client; the real SMS flow is not exercised here.
  const code = (body.data || body).testOtp
  expect(code).toMatch(/^\d{6}$/)
  await page.getByLabel('Six-digit verification code').fill(code)
  await page.getByRole('button', { name: 'Verify and continue' }).click()
  await expect(page).toHaveURL(/\/home$/)
}

// The ITDA administrator acts through the real API, as the admin app would.
async function itdaRequestsMoreInformation() {
  // Admin routes accept only the admin app's origin, as a browser would send it.
  const api = await playwrightRequest.newContext({
    baseURL: apiOrigin,
    extraHTTPHeaders: { Origin: realtimeE2e.adminOrigin },
  })
  try {
    const csrf = await (await api.get('/api/security/csrf-token')).json()
    const csrfToken = (csrf.data || csrf).csrfToken
    const login = await api.post('/api/admin-auth/login', {
      headers: { 'X-CSRF-Token': csrfToken },
      data: {
        identifier: seeded.credentials.itdaAdmin.loginId,
        password: seeded.credentials.itdaAdmin.password,
        role: 'itda_admin',
      },
    })
    expect(login.ok(), await login.text()).toBe(true)
    const { accessToken } = (await login.json()).data || (await login.json())
    const decision = await api.patch(`/api/itda/applications/${seeded.applicationId}/forward`, {
      headers: { Authorization: `Bearer ${accessToken}`, 'X-CSRF-Token': csrfToken },
      data: { action: 'more_info_needed', remark: 'Upload a clearer fee receipt.' },
    })
    expect(decision.ok(), await decision.text()).toBe(true)
  } finally {
    await api.dispose()
  }
}

test('an ITDA decision updates the open tracker without a refresh', async ({ page }) => {
  await signInStudent(page)
  await page.goto(`/applications/${seeded.applicationId}`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(seeded.applicationNo)
  // Scope to the page: the notification toast repeats the status words outside #main.
  const tracker = page.locator('#main')
  // The header holds the current status; the timeline below keeps the history.
  const currentStatus = tracker.locator('header').first()
  await expect(currentStatus.getByText('ITDA is checking')).toBeVisible()
  await expect(tracker.getByText('Upload a clearer fee receipt.')).toHaveCount(0)
  await expect(page.locator('[data-status="connected"]')).toHaveText('Live')

  let navigations = 0
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) navigations += 1
  })
  await page.evaluate(() => {
    window.__sameDocument = true
  })

  await itdaRequestsMoreInformation()

  await expect(currentStatus.getByText('More information needed')).toBeVisible()
  await expect(currentStatus.getByText('ITDA is checking')).toHaveCount(0)
  // The refetch triggered by the event brings in the ITDA's remark for the timeline.
  await expect(tracker.getByText('Upload a clearer fee receipt.').first()).toBeVisible()
  // The notification toast appears alongside.
  await expect(page.getByText('New notification')).toBeVisible()
  expect(await page.evaluate(() => window.__sameDocument)).toBe(true)
  expect(navigations).toBe(0)
})
