# @yuvatha/ui — The Pathway

Shared design tokens and accessible React components for the YUVATHA AP student and admin apps.

## Use it in an app

```js
// tailwind.config.js
import yuvathaPreset from '@yuvatha/ui/tailwind-preset'
export default {
  presets: [yuvathaPreset],
  content: ['./src/**/*.{js,jsx}', '../packages/ui/src/**/*.jsx'],
}
```

```js
// main.jsx
import '@yuvatha/ui/tokens.css'
import { Button, Combobox, Table } from '@yuvatha/ui'
```

Load the fonts once in `index.html`: Manrope (headings), Inter and Noto Sans (body), and Noto Sans Telugu and Noto Sans Devanagari (Telugu and Hindi text).

## Theming

`tokens.css` defines everything as CSS variables: the six colour scales (`--pathway-forest-600` and so on), semantic colours, spacing, radius, shadow and motion. Semantic colours switch to dark when an ancestor has `class="dark"` or `data-theme="dark"`. Tailwind's `dark:` variant follows the same selectors.

Use semantic classes (`bg-surface`, `text-text-primary`, `border-border-strong`, `bg-accent text-on-accent`) rather than raw scale colours, so components work in both themes. `test/tokens.test.js` checks that every text colour meets 4.5:1 contrast, and that control borders and the focus ring meet 3:1, in both themes.

## Line-art patterns

`patterns.js` exports three decorative SVGs (`pathway`, `sunrise`, `woven`). Use them only in `EmptyState` and `PageHeader`. They are always hidden from assistive technology.

## Checks

| Command             | What it checks                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`          | Unit and keyboard tests (Vitest), plus token contrast                                                                           |
| `npm run storybook` | Component docs and stories on port 6006, with a light/dark toolbar switch                                                       |
| `npm run test:e2e`  | axe (WCAG 2.2 A/AA) on every story in light and dark, plus open states (tooltip, combobox list, filtered palette, sorted table) |

`test:e2e` needs a Chromium browser: run `npx playwright install chromium` once. If that download is blocked, use an installed browser instead: `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e` (or `msedge`).
