import { expect, test } from '@playwright/test'

test('direct navigation to a protected youth route redirects to sign in', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('opportunity pages load through the SPA fallback', async ({ page }) => {
  await page.goto('/opportunities')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('public opportunities fit common mobile, tablet, and desktop viewports', async ({ page }) => {
  for (const width of [360, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/opportunities')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    const dimensions = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }))

    expect(dimensions.documentWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.viewportWidth,
    )
  }
})
