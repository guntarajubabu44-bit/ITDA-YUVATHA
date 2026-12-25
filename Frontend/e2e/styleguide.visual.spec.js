import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

for (const language of ['en', 'te']) {
  for (const theme of ['light', 'dark']) {
    test(`styleguide visual: ${language} ${theme} low bandwidth`, async ({ page }) => {
      await page.addInitScript(({ language, theme }) => {
        localStorage.setItem('yuvatha-language', language)
        if (theme === 'dark') document.documentElement.classList.add('dark')
        document.documentElement.dataset.lowBandwidth = 'true'
      }, { language, theme })
      await page.goto('/styleguide')
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await expect(page.getByText('Abstract geometric divider. Community-reviewed motif placeholder.')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await expect(page).toHaveScreenshot(`styleguide-${language}-${theme}-low-bandwidth.png`, {
        fullPage: true,
        animations: 'disabled',
        maxDiffPixelRatio: 0.0025,
      })
    })
  }
}

for (const theme of ['light', 'dark']) {
  test(`styleguide ${theme} theme has no serious or critical axe violations`, async ({ page }) => {
    if (theme === 'dark') await page.addInitScript(() => document.documentElement.classList.add('dark'))
    await page.goto('/styleguide')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.filter(({ impact }) => ['serious', 'critical'].includes(impact))).toEqual([])
  })
}
