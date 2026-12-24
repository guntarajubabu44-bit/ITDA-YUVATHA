// Lighthouse CI for the student site. CI runs it against the Docker Compose stack after the demo
// seed, so pages render real data (see the "lighthouse" step in .github/workflows/ci-deploy.yml).
// Locally: docker compose up, seed, then `npx @lhci/cli@0.18.0 autorun --config=lighthouserc.cjs`.
// Override the origin with LHCI_BASE_URL (default http://localhost:5174).
const base = process.env.LHCI_BASE_URL || 'http://localhost:5174'

const studentPages = [
  '/',
  '/schemes',
  '/opportunities',
  '/trainings',
  '/jobs',
  '/itdas',
  '/itdas/paderu',
  '/login',
  '/register',
  '/help',
]

module.exports = {
  ci: {
    collect: {
      url: studentPages.map((path) => `${base}${path}`),
      numberOfRuns: 3,
      settings: {
        // Mobile emulation with simulated slow 4G and a 4x CPU slowdown (Lighthouse defaults).
        chromeFlags: '--headless=new --no-sandbox',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
        'categories:accessibility': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
        'categories:best-practices': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
        'categories:seo': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
        'cumulative-layout-shift': [
          'error',
          { maxNumericValue: 0.1, aggregationMethod: 'median-run' },
        ],
      },
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci' },
  },
}
