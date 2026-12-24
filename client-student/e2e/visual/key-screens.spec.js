// Screenshot comparison of the key student screens (classic UI, MSW mock API, fixed clock).
// Run: npm run test:visual -w @yuvatha/client-student
// Refresh after an intended change: npm run test:visual:update -w @yuvatha/client-student
import { expect, test } from '@playwright/test'
import { mockIds, navigateInApp, settle, signInClassic, useEnglish } from '../support.js'

// Countdowns ("closes in 3 days") and greetings depend on the date.
const FIXED_NOW = new Date('2026-06-15T10:00:00+05:30')

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(FIXED_NOW)
  // Web fonts load with font-display: optional, so whether they are used depends on network
  // timing. Block them so every run renders with the same fallback fonts.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
})

async function snap(page, name) {
  await settle(page)
  await page.evaluate(() => document.fonts.ready)
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true })
}

const publicScreens = [
  ['home', '/'],
  ['schemes', '/schemes'],
  ['scheme-detail', `/schemes/${mockIds.scheme}`],
  ['opportunities', '/opportunities'],
  ['login', '/login'],
  ['register', '/register'],
]

for (const [name, path] of publicScreens) {
  test(`${name} looks as expected`, async ({ page }) => {
    await useEnglish(page)
    await page.goto(path)
    await expect(page.locator('#main-content')).toBeVisible()
    await snap(page, name)
  })
}

test('signed-in key screens look as expected', async ({ page }) => {
  await signInClassic(page)
  // The URL changes before a lazy route renders, so wait for each screen's own heading.
  for (const [name, path, heading] of [
    ['dashboard', '/dashboard', { level: 1, name: 'My dashboard' }],
    ['applications', '/student/applications', { level: 1, name: 'My scheme applications' }],
    ['scheme-apply', `/schemes/${mockIds.scheme}/apply`, { name: 'Required documents' }],
  ]) {
    await navigateInApp(page, path)
    await expect(page.getByRole('heading', heading)).toBeVisible()
    await snap(page, name)
  }
})
