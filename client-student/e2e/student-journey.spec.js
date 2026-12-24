// The student role end to end in the classic UI, against the MSW mock API: sign in, find a
// scheme, apply with documents, then track the application. The ITDA, State and Super Admin
// roles have their own flows against the real API in client-admin/e2e/roles.
import { expect, test } from '@playwright/test'
import { expectNoAxeViolations, signInClassic } from './support.js'

const pdf = (name) => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'),
})

for (const viewport of [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1366, height: 900 },
]) {
  test(`student finds a scheme, applies and tracks it (${viewport.name})`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await signInClassic(page)

    // Find the scheme from the list, as a student would.
    const schemesLink =
      viewport.name === 'mobile'
        ? page.getByRole('navigation', { name: 'Navigation' }).last().getByRole('link', {
            name: 'Schemes',
          })
        : page.getByRole('link', { name: 'Schemes' }).first()
    await schemesLink.click()
    await expect(page).toHaveURL(/\/schemes$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page
      .getByRole('link', { name: /Tribal Youth Skill Development Stipend/ })
      .first()
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name: /Tribal Youth Skill Development Stipend/ }),
    ).toBeVisible()

    // Apply: upload every required document, review, submit.
    await page.getByRole('link', { name: 'Apply for this scheme' }).click()
    await expect(page.getByRole('heading', { name: 'Required documents' })).toBeVisible()
    const uploads = page.locator('input[type="file"]')
    await uploads.first().waitFor({ state: 'attached' })
    const count = await uploads.count()
    expect(count).toBeGreaterThan(0)
    for (let index = 0; index < count; index += 1) {
      await uploads.nth(index).setInputFiles(pdf(`document-${index + 1}.pdf`))
    }
    await page.getByRole('button', { name: 'Review application' }).click()
    await page.getByRole('button', { name: 'Submit application' }).click()
    await expect(page.getByText('Application submitted')).toBeVisible()
    const reference = await page.getByText(/Application number:/).textContent()
    const applicationNo = reference.replace(/^.*Application number:\s*/, '').trim()
    expect(applicationNo).not.toEqual('')
    await expectNoAxeViolations(page, 'application submitted')

    // Track it.
    await page.getByRole('link', { name: 'Track my application' }).click()
    await expect(page.getByText(applicationNo).first()).toBeVisible()
    await expectNoAxeViolations(page, 'application detail')
  })
}

test('a signed-out visitor who tries to apply is sent to sign in', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('yuvatha-language', 'en'))
  await page.goto('/student/applications')
  await expect(page).toHaveURL(/\/login/)
})
