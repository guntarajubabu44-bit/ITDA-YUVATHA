// Shared helpers for the student end-to-end specs. They run against the MSW mock API
// (VITE_USE_MOCK_API=true), so any mobile number and a 10+ character password sign in, and
// 123456 is the one-time code.
import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

// Ids from src/mocks: keep in step with the mock data.
export const mockIds = {
  opportunity: 'group-one-coaching',
  itda: 'paderu',
  scheme: '64b000000000000000000e01',
  portalApplication: '64b000000000000000000f01',
  youthApplication: 'YAP-2026-001',
}

export async function useEnglish(page) {
  // The classic UI opens in Telugu; the specs assert English copy.
  await page.addInitScript(() => window.localStorage.setItem('yuvatha-language', 'en'))
}

export async function signInClassic(page) {
  await useEnglish(page)
  await page.goto('/login')
  await page.getByLabel('Mobile number or email').fill('9000000321')
  await page.getByLabel('Password', { exact: true }).fill('Sample-password-1')
  await page.getByRole('button', { name: 'Log in' }).click()
  await page.getByLabel('Six-digit verification code').fill('123456')
  await page.getByRole('button', { name: 'Verify and continue' }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

// The mock API does not restore a session after a reload (POST /api/auth/refresh answers 401),
// so signed-in pages are reached by client-side navigation, as a user clicking a link would.
export async function navigateInApp(page, path) {
  await page.evaluate((target) => {
    window.history.pushState({}, '', target)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
  await expect(page).toHaveURL(new RegExp(`${path.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}$`))
}

export async function settle(page) {
  // Colour transitions would otherwise be measured mid-fade, and lazy routes finish loading.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForLoadState('networkidle')
  await expect(page.locator('[role="status"][aria-busy="true"]')).toHaveCount(0)
}

export async function expectNoAxeViolations(page, label = page.url()) {
  await settle(page)
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map((node) => `${node.target.join(' ')}: ${node.failureSummary}`),
    })),
    label,
  ).toEqual([])
}
