export default {
  stories: ['../src/**/*.stories.@(js|jsx|ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  // Components use the automatic JSX runtime and do not import React. Without this,
  // Storybook compiles JSX to React.createElement and every story fails to render.
  async viteFinal(config) {
    return {
      ...config,
      esbuild: { ...config.esbuild, jsx: 'automatic', jsxImportSource: 'react' },
    }
  },
}
