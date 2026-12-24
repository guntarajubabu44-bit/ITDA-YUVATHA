import { expect, test } from '@playwright/test'
import { rolesE2e } from '../../playwright.roles.config.js'
import { expectNoAxeViolations, signIn } from './helpers.js'
import { seedAdminDatabase } from './seed.mjs'

let seeded

test.beforeAll(async () => {
  seeded = await seedAdminDatabase({ uri: rolesE2e.mongoUri })
})

test('ITDA reviewer verifies, forwards and bulk forwards from the Review desk', async ({
  page,
}) => {
  await signIn(page, 'itda_admin', seeded.credentials.itda)

  // Role-aware navigation: the desk is the first item, and other roles' homes are absent.
  const navigation = page.getByRole('navigation', { name: 'ITDA Admin navigation' })
  await expect(navigation.getByRole('link').first()).toHaveText('Review desk')
  await expect(navigation.getByRole('link', { name: 'Decision board' })).toHaveCount(0)
  await navigation.getByRole('link', { name: 'Review desk' }).click()
  await expect(page.getByRole('heading', { name: 'Review desk', level: 1 })).toBeVisible()
  await expect(page.getByText('Live queue', { exact: true })).toBeVisible()

  const queue = page.getByRole('list', { name: 'Applications in this view' })
  await queue.getByRole('button', { name: new RegExp(seeded.applications.toReview) }).click()
  await expect(
    page.getByRole('heading', { name: seeded.applications.toReview, level: 2 }),
  ).toBeVisible()

  // The checklist follows the scheme's required documents; pick the first to view it.
  const checklist = page.getByRole('region', { name: 'Checklist' })
  await checklist.getByRole('button', { name: /^Fee receipt/ }).click()

  // Document viewer: zoom and rotate.
  const canvas = page.getByTestId('document-canvas')
  await expect(
    canvas.getByRole('img', { name: /Fee receipt submitted by Lakshmi Korra/ }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Rotate right' }).click()
  await expect(canvas).toHaveAttribute('data-zoom', '1.25')
  await expect(canvas).toHaveAttribute('data-rotation', '90')

  // R without a remark is refused and moves focus to the remark.
  await page.getByRole('heading', { name: 'Checklist' }).click()
  await page.keyboard.press('r')
  await expect(
    page.getByText('Write a remark (or pick a template) before rejecting a document.'),
  ).toBeVisible()
  await expect(page.getByLabel('Remark', { exact: true })).toBeFocused()

  // A template fills the remark; V verifies each document in turn.
  await page.getByLabel('Insert a template').selectOption({ label: 'All documents checked' })
  await page.getByRole('heading', { name: 'Checklist' }).click()
  await page.keyboard.press('v')
  await expect(page.getByText('Fee receipt marked verified.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Income certificate', level: 2 })).toBeVisible()
  await page.keyboard.press('v')
  await expect(page.getByText('Income certificate marked verified.')).toBeVisible()
  await expect(checklist.getByText('Yes')).toBeVisible()

  // F forwards the fully verified application to the State.
  await page.keyboard.press('f')
  await expect(
    page.getByText(`Application ${seeded.applications.toReview} is now itda verified.`),
  ).toBeVisible()

  // Bulk forward from the "Ready to forward" view.
  await page
    .getByRole('navigation', { name: 'Saved views' })
    .getByRole('button', { name: 'Ready to forward' })
    .click()
  await expect(
    queue.getByRole('button', { name: new RegExp(seeded.applications.ready) }),
  ).toBeVisible()
  await expect(
    queue.getByRole('button', { name: new RegExp(seeded.applications.toReview) }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Select all ready (1)' }).click()
  await expect(
    page.getByRole('checkbox', { name: `Include ${seeded.applications.ready} in bulk forward` }),
  ).toBeChecked()
  await page.getByRole('button', { name: 'Forward selected (1)' }).click()
  await expect(page.getByText('Forwarded 1 application to the State.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Nothing in this view' })).toBeVisible()

  await expectNoAxeViolations(page)
})

test('ITDA command palette and keyboard help', async ({ page }) => {
  await signIn(page, 'itda_admin', seeded.credentials.itda)
  await page.goto('/itda-admin')
  await expect(page).toHaveURL(/\/itda-admin\/review$/)

  await page.getByRole('heading', { name: 'Review desk', level: 1 }).click()
  await page.keyboard.press('?')
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(help.getByText('Forward the application to the State')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(help).toHaveCount(0)

  await page.keyboard.press('Control+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await expect(palette.getByRole('option', { name: 'Go to Command center' })).toHaveCount(0)
  await palette.getByRole('combobox').fill('certificates')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/itda-admin\/certificates$/)
})
