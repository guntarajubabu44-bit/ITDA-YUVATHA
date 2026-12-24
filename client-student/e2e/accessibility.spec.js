import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('public opportunities page has no WCAG 2.2 A/AA violations', async ({ page }) => {
  await page.goto('/opportunities')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()

  expect(results.violations).toEqual([])
})
