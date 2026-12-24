# Changelog

All notable changes to YUVATHA AP. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and releases are tagged `vX.Y.Z`
(tags deploy to production; see [docs/runbook.md](docs/runbook.md#deploy)).

## [Unreleased]

### Added

- End-to-end tests for the student journey (sign in, find a scheme, apply, track) on phone and
  desktop, and an axe WCAG 2.2 AA scan of every student page.
- Per-role end-to-end accessibility scans of every ITDA, State and Super Admin page against the
  real API, with a check that one role cannot open another's pages; the role suites now run in
  CI against a MongoDB service.
- Visual regression tests for nine key student screens, with per-platform baselines and an
  "Update visual baselines" workflow.
- k6 load test for login, scheme list, application submit and reports (`load/`), run as a smoke
  test in CI.
- Lighthouse CI on ten student pages (at least 90 in every category, CLS at most 0.1).
- Bundle budgets (`bundle-budget.json`, `npm run check:bundle`).
- `LOAD_TEST_MODE` server flag: turns off sign-in rate limits for load tests; ignored in
  production.
- Demo seed: two sample applications, and an optional pool of load-test students
  (`SEED_LOAD_STUDENTS`).
- `robots.txt` for both sites (the admin site disallows everything).
- Documentation: architecture overview, ADRs, runbook, role guides, feature flags and rollback,
  generated API reference (`npm run docs:api`).

### Fixed

- The assistant button covered the Profile tab of the phone bottom navigation.
- The install banner pushed the page down after it loaded (layout shift 0.33 on first visits);
  it now floats.
- Sign-in, registration and "page not found" had two `main` landmarks.
- The phone Notifications tab's accessible name did not contain its visible label (WCAG 2.5.3).
- Empty and error states skipped a heading level.
- Every student page declared the home page as its canonical URL.
- nginx cached the service worker and other unhashed scripts as `immutable` for 30 days, so
  clients could keep an old release; hashed assets are now cached for a year, the service worker,
  manifest and `index.html` are revalidated, and text is gzipped. `/mockServiceWorker.js` is no
  longer served in production images.
- Web fonts no longer move text when they arrive late (`display=optional`).
- An unused function failed lint in the certificates page.
