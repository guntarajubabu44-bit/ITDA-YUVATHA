import { expect, test } from '@playwright/test'
import { rolesE2e } from '../../playwright.roles.config.js'
import { expectNoAxeViolations, signIn } from './helpers.js'
import { seedAdminDatabase } from './seed.mjs'

let seeded

test.beforeAll(async () => {
  seeded = await seedAdminDatabase({ uri: rolesE2e.mongoUri })
})

test('Super admin runs the Command center', async ({ page }) => {
  await signIn(page, 'super_admin', seeded.credentials.super)
  await page.goto('/super-admin')
  await expect(page).toHaveURL(/\/super-admin\/command$/)
  await expect(page.getByRole('heading', { name: 'Command center', level: 1 })).toBeVisible()

  // Live KPIs and system health.
  await expect(page.locator('[data-kpi="totalApplications"]')).toHaveText('4')
  const health = page.getByRole('region', { name: 'System health' })
  await expect(health.getByText('Healthy')).toBeVisible()
  await expect(health.getByText('Connected').first()).toBeVisible()

  // Scheme builder with live rule preview.
  const builder = page.getByRole('region', { name: 'Scheme builder' })
  await builder.getByRole('button', { name: 'Save as draft' }).click()
  await expect(builder.getByText('Add a title.')).toBeVisible()
  await builder.getByLabel('Title').fill('E2E Builder Scheme')
  await builder.getByLabel('Department').fill('Tribal Welfare')
  await builder.getByLabel('Description').fill('Drafted in the Command center.')
  await builder.getByLabel('Benefits').fill('Stipend')
  await builder.getByLabel('Opens on').fill('2027-01-01')
  await builder.getByLabel('Closes on').fill('2027-03-31')
  await builder.getByLabel('Minimum age').fill('18')
  await builder.getByLabel('Maximum age').fill('30')
  await builder.getByRole('group', { name: 'Categories' }).getByLabel('ST').check()
  await builder
    .getByRole('group', { name: 'Districts' })
    .getByLabel('Alluri Sitharama Raju')
    .check()
  const preview = builder.getByRole('complementary', { name: 'Rule preview' })
  await expect(preview.getByRole('list', { name: 'Eligibility rules' })).toContainText(
    'Aged 18 to 30',
  )
  await expect(preview.getByRole('list', { name: 'Eligibility rules' })).toContainText(
    'Living in Alluri Sitharama Raju district',
  )
  await preview.getByLabel('Age').fill('31')
  await preview.getByLabel('Category').selectOption('ST')
  await preview.getByLabel('District').selectOption({ label: 'Alluri Sitharama Raju' })
  await expect(preview.getByTestId('rule-preview-result')).toContainText('Not eligible')
  await preview.getByLabel('Age').fill('22')
  await expect(preview.getByTestId('rule-preview-result')).toContainText('Eligible')
  await builder.getByRole('button', { name: 'Save as draft' }).click()
  await expect(
    builder.getByText('Draft “E2E Builder Scheme” saved.', { exact: false }),
  ).toBeVisible()

  // Audit stream with filters shows the action just taken.
  const audit = page.getByRole('region', { name: 'Audit stream' })
  await audit.getByLabel('Action contains').fill('super.scheme')
  await expect(audit.getByText('super.scheme.create')).toBeVisible()
  await audit.getByLabel('Entity').selectOption('User')
  await expect(audit.getByText('No audit entries match these filters.')).toBeVisible()

  // Admin management: deactivate and reactivate an account, with confirmation.
  const roster = page.getByRole('region', { name: 'Administrators' })
  await roster.getByLabel('Search administrators').fill('Spare')
  await roster.getByRole('button', { name: 'Deactivate E2E Spare Admin' }).click()
  await page
    .getByRole('dialog', { name: 'Deactivate administrator?' })
    .getByRole('button', { name: 'Deactivate' })
    .click()
  await expect(roster.getByText('E2E Spare Admin is now deactivated.')).toBeVisible()
  await roster.getByRole('button', { name: 'Activate E2E Spare Admin' }).click()
  await page
    .getByRole('dialog', { name: 'Activate administrator?' })
    .getByRole('button', { name: 'Activate' })
    .click()
  await expect(roster.getByText('E2E Spare Admin is now active.')).toBeVisible()

  // Dark mode, checked for contrast as well.
  await page.getByRole('button', { name: 'Dark mode' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expectNoAxeViolations(page)
  await page.getByRole('button', { name: 'Dark mode' }).click()
  await expectNoAxeViolations(page)

  // Command palette jumps to a panel.
  await page.keyboard.press('Control+k')
  await page
    .getByRole('dialog', { name: 'Command palette' })
    .getByRole('combobox')
    .fill('audit stream')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#audit-stream$/)
  await expect(audit.getByLabel('Action contains')).toBeFocused()
})
