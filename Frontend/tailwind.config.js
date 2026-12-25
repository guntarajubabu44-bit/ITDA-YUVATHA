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
        forest: Object.fromEntries([50,100,200,300,400,500,600,700,800,900].map((n) => [n, `var(--forest-${n})`])),
        saffron: Object.fromEntries([50,100,200,300,400,500,600,700,800,900].map((n) => [n, `var(--saffron-${n})`])),
        clay: Object.fromEntries([50,100,200,300,400,500,600,700,800,900].map((n) => [n, `var(--clay-${n})`])),
        sand: Object.fromEntries([50,100,200,300,400,500,600,700,800,900].map((n) => [n, `var(--sand-${n})`])),
        ink: { DEFAULT: 'var(--text)', ...Object.fromEntries([50,100,200,300,400,500,600,700,800,900].map((n) => [n, `var(--ink-${n})`])) },
        muted: 'var(--text-muted)', canvas: 'var(--surface)', surface: 'var(--surface)', 'surface-raised': 'var(--surface-raised)', border: 'var(--border)',
        primary: 'var(--primary)', 'primary-hover': 'var(--primary-hover)', 'on-primary': 'var(--on-primary)', accent: 'var(--accent)', 'on-accent': 'var(--on-accent)', success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)', 'on-danger': 'var(--on-danger)', info: 'var(--info)', 'focus-ring': 'var(--focus-ring)',
      },
      fontFamily: {
        sans: ['"Inter Variable"', '"Noto Sans Telugu Variable"', 'sans-serif'],
        telugu: ['"Noto Sans Telugu Variable"', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        soft: 'var(--shadow-soft)',
      },
      borderRadius: { '4xl': '2rem' },
      minHeight: { touch: '48px' },
    },
  },
  plugins: [],
}
