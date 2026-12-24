# 0003. Ship separate student and administrator apps

- Status: Accepted
- Date: 2026-12-20

## Context

Students use low-end phones on slow mobile data, mostly in Telugu. Administrators use desktops
with maps, charts and bulk tools (MapLibre alone is over 1 MB). One app would make every student
download administrator code or depend on perfect code splitting.

## Decision

Two React 18 + Vite single-page apps on two hostnames: `client-student` (PWA, mobile first) and
`client-admin` (desktop first, `noindex`). Both use `packages/ui` for tokens and components and
`packages/shared` for rules. Every route is a lazy chunk.

## Consequences

- The student entry bundle stays near 147 KiB gzip regardless of administrator features;
  `bundle-budget.json` fails CI if it grows past its budget.
- Administrator routes can be served from an IP allowlist and a separate host.
- Shared UI changes must be checked in both apps (Storybook in `packages/ui`).

## Alternatives considered

- One app with role-based code splitting: one mistaken static import would ship administrator
  code to every student.
- Server-rendered pages: better first paint, but offline use and the live review queue favour an
  SPA; Lighthouse on the SPA is already above 90.
