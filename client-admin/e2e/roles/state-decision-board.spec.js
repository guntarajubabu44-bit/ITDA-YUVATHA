import { expect, test } from '@playwright/test'
import { rolesE2e } from '../../playwright.roles.config.js'
import { expectNoAxeViolations, signIn } from './helpers.js'
import { seedAdminDatabase } from './seed.mjs'

let seeded

test.beforeAll(async () => {
  seeded = await seedAdminDatabase({ uri: rolesE2e.mongoUri })
})

test('State officer decides from the Decision board', async ({ page }) => {
  await signIn(page, 'state_admin', seeded.credentials.state)
  const navigation = page.getByRole('navigation', { name: 'State Admin navigation' })
  await expect(navigation.getByRole('link').first()).toHaveText('Decision board')
  await expect(navigation.getByRole('link', { name: 'Review desk' })).toHaveCount(0)
  await navigation.getByRole('link', { name: 'Decision board' }).click()
  await expect(page.getByRole('heading', { name: 'Decision board', level: 1 })).toBeVisible()

  const awaiting = page.getByRole('region', { name: 'Awaiting decision' })
  const approved = page.getByRole('region', { name: 'Approved' })
  await expect(
    awaiting.getByRole('button', { name: new RegExp(seeded.applications.awaitingOne) }),
  ).toBeVisible()
  await expect(
    awaiting.getByRole('button', { name: new RegExp(seeded.applications.awaitingTwo) }),
  ).toBeVisible()

  // The district map: MapLibre renders, and the list beside it carries the counts and filters.
  await expect(page.locator('[data-map-state="ready"]')).toBeVisible()
  const districts = page.getByRole('list', { name: 'Awaiting decision by district' })
  await expect(
    districts.getByRole('button', { name: /^Alluri Sitharama Raju\s*:\s*2$/ }),
  ).toBeVisible()
  await districts.getByRole('button', { name: /^Visakhapatnam\s*:\s*0$/ }).click()
  await expect(page.getByLabel('District', { exact: true })).toHaveValue(seeded.districts.vizag)
  await expect(awaiting.getByText('No applications here.')).toBeVisible()
  await districts.getByRole('button', { name: /^Visakhapatnam\s*:\s*0$/ }).click()
  await expect(page.getByLabel('District', { exact: true })).toHaveValue('')
  await expect(
    awaiting.getByRole('button', { name: new RegExp(seeded.applications.awaitingOne) }),
  ).toBeVisible()

  // Side drawer decision.
  await awaiting.getByRole('button', { name: new RegExp(seeded.applications.awaitingOne) }).click()
  const drawer = page.getByRole('dialog', { name: seeded.applications.awaitingOne })
  await expect(drawer.getByText('All documents in order.')).toBeVisible()
  await drawer.getByRole('radio', { name: 'Reject' }).check()
  await drawer.getByRole('button', { name: 'Reject application' }).click()
  await expect(
    drawer.getByText('A remark is required when rejecting an application.'),
  ).toBeVisible()
  await drawer.getByRole('radio', { name: 'Approve' }).check()
  await drawer.getByRole('button', { name: 'Approve application' }).click()
  await expect(
    page.getByText(`Application ${seeded.applications.awaitingOne} is now state approved.`),
  ).toBeVisible()
  await expect(
    approved.getByRole('button', { name: new RegExp(seeded.applications.awaitingOne) }),
  ).toBeVisible()
  await expect(
    awaiting.getByRole('button', { name: new RegExp(seeded.applications.awaitingOne) }),
  ).toHaveCount(0)

  // Report exports.
  const csv = page.waitForEvent('download')
  await page.getByRole('button', { name: 'District report (CSV)' }).click()
  expect((await csv).suggestedFilename()).toBe('district-report.csv')
  const board = page.waitForEvent('download')
  await page.getByRole('button', { name: 'This board (CSV)' }).click()
  expect((await board).suggestedFilename()).toBe('decision-board.csv')

  await expectNoAxeViolations(page)
})
