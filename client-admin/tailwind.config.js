/** @type {import('tailwindcss').Config} */
import yuvathaPreset from '@yuvatha/ui/tailwind-preset'

export default {
  presets: [yuvathaPreset],
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}', '../packages/ui/src/**/*.{js,jsx}'],
  plugins: [],
}
