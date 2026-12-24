import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// Every story in Storybook is checked, in both themes, so a new story is covered without
// editing this file. Storybook's a11y addon also runs axe inside the page, so wait for it
// and retry if the two runs overlap.
const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const themes = ['light', 'dark']

// Components that must each have at least one story.
const requiredComponents = [
  'Button',
  'Input',
  'Select',
  'Combobox',
  'DatePicker',
  'FileDropzone',
  'Badge',
  'StatusPill',
  'Card',
  'Tabs',
  'Dialog',
  'Drawer',
  'Toast',
  'Tooltip',
  'Table',
  'Timeline',
  'Stepper',
  'EmptyState',
  'Skeleton',
  'CommandPalette',
  'LanguageSwitcher',
]

async function loadStories(request) {
  const response = await request.get('/index.json')
  expect(response.ok()).toBeTruthy()
  const { entries } = await response.json()
  return Object.values(entries).filter((entry) => entry.type === 'story')
}

async function analyze(page) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      return await new AxeBuilder({ page }).withTags(wcagTags).analyze()
    } catch (error) {
      if (!String(error.message).includes('Axe is already running')) throw error
      await page.waitForTimeout(250)
    }
  }
  throw new Error('axe could not start because another run did not finish.')
}

function describeViolations(violations) {
  return violations.map((violation) => ({
    id: violation.id,
    help: violation.help,
    nodes: violation.nodes.map((node) => node.target.join(' ')),
  }))
}

test('every required component has a story', async ({ request }) => {
  const stories = await loadStories(request)
  const titles = new Set(stories.map((story) => story.title.split('/').pop()))
  const missing = requiredComponents.filter((name) => !titles.has(name))
  expect(missing).toEqual([])
})

// States that only appear after interaction, so the story's first render does not show them.
const interactiveStates = [
  ['Tooltip open', 'feedback-tooltip--default', (page) => page.keyboard.press('Tab')],
  [
    'Combobox list open',
    'forms-combobox--preselected',
    async (page) => {
      await page.keyboard.press('Tab')
      await page.keyboard.press('ArrowDown')
    },
  ],
  [
    'Combobox inside Dialog with list open',
    'overlays-dialog--with-combobox',
    async (page) => {
      await page.getByRole('combobox', { name: 'Forward to ITDA' }).focus()
      await page.keyboard.press('ArrowDown')
    },
  ],
  ['CommandPalette filtered', 'overlays-commandpalette--open', (page) => page.keyboard.type('rep')],
  [
    'Table sorted descending',
    'data-table--sortable',
    async (page) => {
      const header = page.getByRole('button', { name: /Student name/ })
      await header.click()
      await header.click()
    },
  ],
]

for (const theme of themes) {
  for (const [name, storyId, interact] of interactiveStates) {
    test(`${name} has no WCAG 2.2 A/AA violations (${theme} theme)`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${storyId}&viewMode=story&globals=theme:${theme}`)
      await page.locator('#storybook-root > *').first().waitFor({ state: 'attached' })
      await interact(page)
      await page.waitForTimeout(250)
      const results = await analyze(page)
      expect(describeViolations(results.violations)).toEqual([])
    })
  }

  test(`every story has no WCAG 2.2 A/AA violations (${theme} theme)`, async ({
    page,
    request,
  }) => {
    test.setTimeout(10 * 60 * 1000)
    const stories = await loadStories(request)
    const failures = []

    for (const story of stories) {
      await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`)
      await page.locator('#storybook-root > *').first().waitFor({ state: 'attached' })
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      // Let fonts load and any opening transition settle before measuring contrast.
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(150)

      const results = await analyze(page)
      if (results.violations.length) {
        failures.push({ story: story.id, violations: describeViolations(results.violations) })
      }
    }

    expect(failures, JSON.stringify(failures, null, 2)).toEqual([])
  })
}
