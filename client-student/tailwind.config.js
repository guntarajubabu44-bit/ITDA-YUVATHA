/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: '1rem', sm: '1.5rem', lg: '2rem' },
      screens: { '2xl': '1280px' },
    },
    extend: {
      colors: {
        forest: { 50: '#eef7f1', 100: '#dcefe2', 200: '#b9dfc6', 300: '#8ac8a2', 400: '#51a978', 500: '#2c8a58', 600: '#146c43', 700: '#125738', 800: '#10462f', 900: '#0c3927' },
        saffron: { 50: '#fff8eb', 100: '#ffedc7', 200: '#ffdc91', 300: '#ffc45a', 400: '#f6a623', 500: '#e98912', 600: '#cb680b', 700: '#a94b0d' },
        ink: '#18241d',
        muted: '#66736b',
        canvas: '#f8faf8',
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Telugu"', 'sans-serif'],
        telugu: ['"Noto Sans Telugu"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 12px 32px rgba(22, 57, 37, 0.06)',
        soft: '0 4px 16px rgba(22, 57, 37, 0.08)',
      },
      borderRadius: { '4xl': '2rem' },
      minHeight: { touch: '44px' },
    },
  },
  plugins: [],
}
