import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'

export async function signIn(page, role, credentials) {
  const superAdmin = role === 'super_admin'
  await page.goto(superAdmin ? '/super-admin/login' : '/admin/login')
  // The app opens in Telugu; the flows assert English copy.
  await page.getByRole('button', { name: 'English' }).click()
  await page.getByLabel('Mobile number').fill(credentials.mobile)
  await page.getByLabel('Password', { exact: true }).fill(credentials.password)
  if (!superAdmin) {
    await page
      .getByRole('radio', {
        name: role === 'state_admin' ? 'State administrator' : 'ITDA administrator',
      })
      .check()
  }
  await page.getByRole('button', { name: 'Continue to dashboard' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

export async function expectNoAxeViolations(page) {
  // Colour transitions (theme switch, hover) would otherwise be measured mid-fade.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(100)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    // MapLibre's canvas is decorative here: the district list carries the same data.
    .exclude('.maplibregl-canvas-container')
    .analyze()
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map((node) => `${node.target.join(' ')}: ${node.failureSummary}`),
    })),
  ).toEqual([])
}
