# 0006. Define statuses, transitions and eligibility once, in packages/shared

- Status: Accepted
- Date: 2026-12-20

## Context

The student tracker, the ITDA desk, the State board and the server all reason about the same
statuses. When each kept its own list, a status could be valid on the server and missing from a
screen.

## Decision

`packages/shared/src/application.js` holds `applicationStatuses` and `applicationTransitions`;
`eligibility.js` holds the eligibility rules; `schemas/` holds Zod request schemas. The server
validates with them and the clients render from them. Characterisation tests freeze the original
lists; the workflow extension adds to them without changing them.

## Consequences

- A new status is added in one file and every consumer sees it.
- The eligibility checker on the student site gives the same answer the server enforces.
