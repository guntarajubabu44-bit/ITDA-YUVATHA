# 0010. Test at the level that catches each kind of failure

- Status: Accepted
- Date: 2026-12-20

## Context

The product has four roles, two languages, phone and desktop layouts, and public accessibility
obligations. Bugs have come from rule mismatches, role leaks, layout shifts and inaccessible
controls.

## Decision

| Level | Tool | Catches |
| --- | --- | --- |
| Unit | Vitest, node:test, Jest | Rules, components, routes with supertest |
| Student e2e | Playwright + MSW mock API | The student journey and every student page under axe (WCAG 2.2 AA), phone and desktop |
| Role e2e | Playwright + real API + throwaway MongoDB | Each administrator role's main flow, every page under axe, role isolation |
| Visual | Playwright screenshots, per-platform baselines | Unintended layout changes on key student screens |
| Performance | Lighthouse CI against Docker Compose; bundle budgets | Score below 90, CLS over 0.1, bundle growth |
| Load | k6 | Login, scheme list, submit and reports under peak load |

Visual baselines are stored per platform because fonts render differently; CI compares the
`linux` baselines inside the pinned Playwright image.

## Consequences

- A new route must be added to the all-pages accessibility spec of its app.
- An intended visual change updates the baselines in the same pull request.
