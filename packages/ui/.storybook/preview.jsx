import { useEffect } from 'react'
import '../src/tokens.css'
import '../src/preview.css'

function ThemeRoot({ theme, children }) {
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return <div className="min-h-screen bg-surface p-6 font-sans text-text-primary">{children}</div>
}

export default {
  tags: ['autodocs'],
  globalTypes: {
    theme: {
      description: 'The Pathway colour theme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, context) => (
      <ThemeRoot theme={context.globals.theme || 'light'}>
        <Story />
      </ThemeRoot>
    ),
  ],
  parameters: {
    layout: 'fullscreen',
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    a11y: { test: 'error' },
  },
}
