// axe-core WCAG 2.2 A/AA scan of every page each administrator role can open
// (src/app/admin-router.jsx), against the real API and the seeded e2e database.
// When a route is added there, add it here.
import { expect, test } from '@playwright/test'
import { rolesE2e } from '../../playwright.roles.config.js'
import { expectNoAxeViolations, signIn } from './helpers.js'
import { seedAdminDatabase } from './seed.mjs'

let seeded

test.beforeAll(async () => {
  seeded = await seedAdminDatabase({ uri: rolesE2e.mongoUri })
})

const pagesByRole = {
  itda_admin: {
    credentials: 'itda',
    paths: [
      '/itda-admin/review',
      '/itda-admin/dashboard',
      '/itda-admin/youth',
      '/itda-admin/applications',
      '/itda-admin/certificates',
      '/itda-admin/beneficiaries',
      '/itda-admin/reports',
      '/itda-admin/notifications',
    ],
  },
  state_admin: {
    credentials: 'state',
    paths: [
      '/state-admin/board',
      '/state-admin/dashboard',
      '/state-admin/applications',
      '/state-admin/reports',
      '/state-admin/itda-applications',
      '/state-admin/notifications',
      '/state-admin/audit',
      '/state-admin/locations',
      '/state-admin/masters',
      '/state-admin/users',
    ],
  },
  super_admin: {
    credentials: 'super',
    paths: [
      '/super-admin/command',
      '/super-admin/dashboard',
      '/super-admin/admins',
      '/super-admin/locations',
      '/super-admin/schemes',
      '/super-admin/reports',
      '/super-admin/audit',
      '/super-admin/application-review',
    ],
  },
}

for (const [role, { credentials, paths }] of Object.entries(pagesByRole)) {
  test(`${role}: every page has no WCAG 2.2 A/AA violations`, async ({ page }) => {
    test.setTimeout(180_000)
    await signIn(page, role, seeded.credentials[credentials])
    for (const path of paths) {
      await page.goto(path)
      await expect(page).toHaveURL(new RegExp(`${path}$`))
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')
      await test.step(path, () => expectNoAxeViolations(page))
    }
  })
}

test('a role cannot open another role’s pages', async ({ page }) => {
  await signIn(page, 'itda_admin', seeded.credentials.itda)
  for (const path of ['/state-admin/board', '/super-admin/command']) {
    await page.goto(path)
    await expect(page).not.toHaveURL(new RegExp(`${path}$`))
  }
})
