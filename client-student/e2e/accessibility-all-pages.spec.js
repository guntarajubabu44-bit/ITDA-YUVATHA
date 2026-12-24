// axe-core WCAG 2.2 A/AA scan of every route in the classic student UI (src/app/router.jsx).
// When a route is added there, add it here.
import { expect, test } from '@playwright/test'
import {
  expectNoAxeViolations,
  mockIds,
  navigateInApp,
  signInClassic,
  useEnglish,
} from './support.js'

const publicRoutes = [
  '/',
  '/opportunities',
  `/opportunities/${mockIds.opportunity}`,
  '/schemes',
  `/schemes/${mockIds.scheme}`,
  '/trainings',
  '/jobs',
  '/exams',
  '/skills',
  '/apprenticeships',
  '/job-fairs',
  '/itdas',
  `/itdas/${mockIds.itda}`,
  '/login',
  '/register',
  '/help',
  '/privacy',
  '/404',
]

const signedInRoutes = [
  '/dashboard',
  '/profile',
  '/certificates',
  '/applications',
  `/applications/${mockIds.youthApplication}`,
  '/student/applications',
  `/student/applications/${mockIds.portalApplication}`,
  `/schemes/${mockIds.scheme}/apply`,
  `/apply/${mockIds.opportunity}`,
  '/notifications',
]

for (const viewport of [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1366, height: 900 },
]) {
  test.describe(`${viewport.name} viewport`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const path of publicRoutes) {
      test(`public ${path} has no WCAG 2.2 A/AA violations`, async ({ page }) => {
        await useEnglish(page)
        await page.goto(path)
        await expect(page.locator('#main-content')).toBeVisible()
        await expectNoAxeViolations(page, path)
      })
    }

    test('every signed-in page has no WCAG 2.2 A/AA violations', async ({ page }) => {
      test.setTimeout(120_000)
      await signInClassic(page)
      for (const path of signedInRoutes) {
        await navigateInApp(page, path)
        await expect(page.locator('#main-content')).toBeVisible()
        await expectNoAxeViolations(page, path)
      }
    })
  })
}
