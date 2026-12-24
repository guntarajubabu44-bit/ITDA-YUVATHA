import { defineConfig, devices } from '@playwright/test'
import baseConfig from './playwright.config.js'

// Visual regression for the key student screens. Fonts render differently on each operating
// system, so baselines are stored per platform ({platform} in the path). CI compares against the
// linux baselines inside the mcr.microsoft.com/playwright image pinned in
// .github/workflows/ci-deploy.yml; refresh them with the "Update visual baselines" workflow
// (docs/runbook.md#visual-baselines).
export default defineConfig({
  ...baseConfig,
  testDir: './e2e/visual',
  testIgnore: [],
  fullyParallel: true,
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{projectName}/{arg}{ext}',
  expect: {
    ...baseConfig.expect,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' },
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: baseConfig.use.channel } },
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1366, height: 900 },
        channel: baseConfig.use.channel,
      },
    },
  ],
})
