# 0005. Enforce role and scope on the server, at mount points

- Status: Accepted
- Date: 2026-12-20

## Context

An ITDA officer must never see another ITDA's applicants. Hiding links in the UI is not access
control.

## Decision

`server/src/app.js` mounts each audience's router behind its guards:
`adminIpAllowlist`, `authenticateAdmin`, `authorizeRoles(...)` and `scopeGuard`, which restricts
queries to the administrator's state or ITDA. Routes inside a router assume the guard ran and add
their own checks only for finer rules. The clients' `ProtectedRoute` only improves navigation.

## Consequences

- A new administrator route is protected by being mounted in the right router.
- The generated [API reference](../api/README.md#routes) lists each route's access and guards and
  fails if a new mount point is added without an access entry.
- `client-admin/e2e/roles/accessibility-all-pages.spec.js` checks that one role cannot open
  another role's pages.

## Alternatives considered

- Per-route checks everywhere: easy to forget on one route.
