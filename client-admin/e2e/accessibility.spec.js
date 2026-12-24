import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// Pages an administrator sees before signing in. Signed-in pages are scanned per role in
// e2e/roles/accessibility-all-pages.spec.js (real API).
for (const path of ['/admin/login', '/super-admin/login', '/admin/activate']) {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 1000 },
  ]) {
    test(`${path} at ${viewport.width}px has no WCAG 2.2 A/AA violations`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()

      expect(
        results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((n) => n.target) })),
      ).toEqual([])
    })
  }
}
