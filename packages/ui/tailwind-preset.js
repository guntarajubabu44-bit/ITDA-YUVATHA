import { designTokens } from './src/tokens.js'

export default {
  // Matches the theme selectors in tokens.css, so `dark:` utilities and the semantic
  // CSS variables always switch together.
  darkMode: ['variant', ['&:is(.dark *)', '&:is([data-theme="dark"] *)']],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: '1rem', sm: '1.5rem', lg: '2rem' },
      screens: { '2xl': '1280px' },
    },
    extend: designTokens,
  },
}
