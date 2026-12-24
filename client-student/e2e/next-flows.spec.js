// End-to-end flows for the redesigned student UI (?ui=next), run against the MSW mock API.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 } })

const pdf = (name) => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'),
})
const jpg = (name) => ({
  name,
  mimeType: 'image/jpeg',
  buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]),
})

async function verifyOtp(page) {
  await page.getByLabel('Six-digit verification code').fill('123456')
  await page.getByRole('button', { name: 'Verify and continue' }).click()
  await expect(page).toHaveURL(/\/home$/)
  await expect(page.getByText('Your next step')).toBeVisible()
}

async function signIn(page) {
  await page.goto('/login?ui=next')
  await page.getByLabel('Mobile number or email').fill('9000000321')
  await page.getByLabel('Password', { exact: true }).fill('Sample-password-1')
  await page.getByRole('button', { name: 'Log in' }).click()
  await verifyOtp(page)
}

async function chooseFirstOption(select) {
  await expect(select).toBeEnabled()
  await expect
    .poll(() =>
      select
        .locator('option')
        .evaluateAll((options) => options.filter((option) => option.value).length),
    )
    .toBeGreaterThan(0)
  const value = await select
    .locator('option')
    .evaluateAll((options) => options.find((option) => option.value && !option.disabled)?.value)
  await select.selectOption(value)
}

const bottomNav = (page) => page.getByRole('navigation', { name: 'Main' }).last()

test.describe('feature flag', () => {
  test('the redesigned landing page is served with ?ui=next', async ({ page }) => {
    await page.goto('/?ui=next')
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Find the government schemes you can apply for',
      }),
    ).toBeVisible()
  })

  test('the old UI is still available and the choice is remembered', async ({ page }) => {
    await page.goto('/?ui=next')
    await page.getByRole('button', { name: 'Use the old design' }).click()
    await expect(page).toHaveURL(/ui=classic/)
    await expect(
      page.getByRole('heading', { name: 'Find the government schemes you can apply for' }),
    ).toHaveCount(0)
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: 'Find the government schemes you can apply for' }),
    ).toHaveCount(0)
    await page.goto('/?ui=next')
    await expect(
      page.getByRole('heading', { name: 'Find the government schemes you can apply for' }),
    ).toBeVisible()
  })
})

test('logged-out Scheme Finder shows match percentage and what is missing', async ({ page }) => {
  await page.goto('/?ui=next')
  const finder = page.getByRole('region', { name: 'Scheme Finder' })
  await finder.getByLabel('How old are you?').fill('24')
  await finder.getByRole('button', { name: 'Next' }).click()
  await finder.getByRole('radio', { name: 'ST' }).check()
  await finder.getByRole('button', { name: 'Next' }).click()
  await finder.getByRole('radio', { name: 'Degree' }).check()
  await finder.getByRole('button', { name: 'Next' }).click()
  await finder
    .getByLabel('Which district do you live in?')
    .selectOption({ label: 'Alluri Sitharama Raju' })
  await finder.getByRole('button', { name: 'Next' }).click()
  await finder.getByRole('radio', { name: 'Not sure' }).check()
  await finder.getByRole('button', { name: 'See my schemes' }).click()

  await expect(finder.getByRole('heading', { name: 'Your matches' })).toBeFocused()
  await expect(finder.getByText(/schemes? fits? you fully/)).toBeVisible()
  await expect(finder.getByRole('progressbar', { name: '100% match' }).first()).toBeVisible()
  await expect(finder.getByText('Tell us your ITDA area').first()).toBeVisible()
  await expect(finder.getByText('Only for district: Parvathipuram Manyam')).toBeVisible()
})

test('register: a new youth creates an account and lands on the guided home', async ({ page }) => {
  await page.goto('/register?ui=next')
  await page.getByLabel('Full name', { exact: true }).fill('Ravi Teja (Sample)')
  await page.getByLabel('Mobile number', { exact: true }).fill('9876543210')
  await page.getByLabel('Date of birth', { exact: true }).fill('2003-01-15')
  await chooseFirstOption(page.getByLabel('ITDA', { exact: true }))
  await chooseFirstOption(page.getByLabel('Mandal', { exact: true }))
  const panchayat = page.getByLabel('Gram Panchayat', { exact: true })
  const village = page.getByLabel('Village', { exact: true })
  const createAccount = page.getByRole('button', { name: 'Create account' })
  await page.getByLabel('Qualification', { exact: true }).selectOption('degree')
  await page.getByLabel('Password', { exact: true }).fill('Sample-password-1')
  if (!(await createAccount.isEnabled())) {
    if (await panchayat.isEnabled()) await chooseFirstOption(panchayat)
    if (await village.isEnabled()) await chooseFirstOption(village)
  }
  await createAccount.click()
  await verifyOtp(page)
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible()
  await expect(bottomNav(page).getByRole('link', { name: 'Home' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('profile: stepped wizard with cascading location, draft restore and optional photo', async ({
  page,
}) => {
  await signIn(page)
  await bottomNav(page).getByRole('link', { name: 'Profile' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Your profile' })).toBeVisible()

  // Step 1: change the name; the draft is saved on the device.
  await page.getByLabel('Full name').fill('Sita K. (Sample)')
  await expect(page.getByText(/Draft saved on this device/)).toBeVisible()

  // Leaving and coming back restores the unsaved draft.
  await bottomNav(page).getByRole('link', { name: 'Home' }).click()
  await bottomNav(page).getByRole('link', { name: 'Profile' }).click()
  await expect(page.getByText(/We restored changes you had not saved yet/)).toBeVisible()
  await expect(page.getByLabel('Full name')).toHaveValue('Sita K. (Sample)')

  // Validation shows an error summary linked to the field.
  await page.getByLabel('Full name').fill('')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'There is a problem' })).toBeFocused()
  await page.getByRole('link', { name: 'Enter your full name.' }).click()
  await page.getByLabel('Full name').fill('Sita K. (Sample)')
  await page.getByRole('button', { name: 'Next' }).click()

  // Step 2: education stays as it is.
  await expect(page.getByLabel('Highest education')).toHaveValue('Degree')
  await page.getByRole('button', { name: 'Next' }).click()

  // Step 3: district > mandal > village cascade.
  await page.getByLabel('District').selectOption({ label: 'Parvathipuram Manyam' })
  await expect(page.getByLabel('Mandal')).toHaveValue('')
  await expect(page.getByLabel('Village')).toBeDisabled()
  await page.getByLabel('Mandal').selectOption({ label: 'Seethampeta' })
  await page.getByLabel('Village').selectOption({ label: 'Kusimi' })
  await page.getByRole('button', { name: 'Next' }).click()

  // Step 4: optional photo.
  await page.getByLabel('Choose a photo (optional)').setInputFiles(jpg('me.jpg'))
  await expect(page.getByRole('img', { name: 'Photo you chose' })).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()

  // Step 5: review and save.
  await expect(page.getByText('Parvathipuram Manyam')).toBeVisible()
  await expect(page.getByText('New photo chosen')).toBeVisible()
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Profile saved.')).toBeVisible()
})

test('apply: stepper, document upload, offline retry, draft resume and reference number', async ({
  page,
  context,
}) => {
  await signIn(page)
  await bottomNav(page).getByRole('link', { name: 'Schemes' }).click()
  await page
    .getByRole('link', { name: 'Apply: Tribal Youth Skill Development Stipend (Sample)' })
    .click()

  await expect(page.getByText('Good news: your profile matches this scheme.')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()

  await page.getByLabel('Choose file for Aadhaar card').setInputFiles(pdf('aadhaar.pdf'))
  await page.getByLabel('Choose file for Caste certificate').setInputFiles(jpg('caste.jpg'))
  await expect(page.getByText('Not added yet')).toHaveCount(0)
  await page.waitForTimeout(600) // let the debounced draft save finish

  // Leave and come back: the draft, including files, can be resumed.
  await bottomNav(page).getByRole('link', { name: 'Schemes' }).click()
  await page
    .getByRole('link', { name: 'Apply: Tribal Youth Skill Development Stipend (Sample)' })
    .click()
  await expect(page.getByText(/You have a saved draft from/)).toBeVisible()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByText('Added: aadhaar.pdf')).toBeVisible()
  await expect(page.getByText('Added: caste.jpg')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()

  // Review: the declaration is required.
  await page.getByRole('button', { name: 'Submit application' }).click()
  await expect(page.getByText('Tick the box to confirm before you submit.')).toBeVisible()
  await page.getByLabel('I confirm the information and documents I am submitting are true.').check()

  // Offline: nothing is lost and the student can retry.
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Submit application' }).click()
  await expect(page.getByText('Your application was not sent.')).toBeVisible()
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Try again' }).click()

  await expect(page.getByRole('heading', { name: 'Application submitted' })).toBeVisible()
  await expect(page.getByTestId('reference-number')).toHaveText(/^YUV-\d{4}-\d{6}$/)
  await page.getByRole('link', { name: 'Track application' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /^Application YUV-/ })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Progress of your application' })).toContainText(
    'Submitted',
  )
})

test('track: timeline explains each status and one tap re-uploads the requested document', async ({
  page,
}) => {
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'ITDA needs a document from you' })).toBeVisible()
  await page.getByRole('link', { name: 'Upload now' }).click()

  await expect(
    page.getByRole('heading', { level: 1, name: 'Application YUV-2026-000117' }),
  ).toBeVisible()
  const timeline = page.getByRole('list', { name: 'Progress of your application' })
  await expect(timeline.getByRole('heading', { name: 'More information needed' })).toBeVisible()
  await expect(timeline).toContainText('ITDA needs a new or clearer document.')
  await expect(timeline.getByRole('heading', { name: 'ITDA is checking' })).toBeVisible()

  const fix = page.getByRole('region', { name: 'What ITDA needs from you' })
  await expect(fix).toContainText('The receipt is blurred.')
  await fix.getByLabel('Upload new Fee receipt').setInputFiles(jpg('receipt.jpg'))
  await expect(page.getByText('Sent. Your application is back with ITDA.')).toBeVisible()
  await expect(page.getByText('Submitted', { exact: true }).first()).toBeVisible()
})

test.describe('accessibility', () => {
  for (const path of ['/?ui=next']) {
    test(`${path} has no WCAG 2.2 A/AA violations`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(results.violations).toEqual([])
    })
  }

  test('signed-in pages have no WCAG 2.2 A/AA violations', async ({ page }) => {
    await signIn(page)
    for (const name of ['Home', 'Schemes', 'Applications', 'Profile']) {
      await bottomNav(page).getByRole('link', { name }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(results.violations, name).toEqual([])
    }
  })
})
