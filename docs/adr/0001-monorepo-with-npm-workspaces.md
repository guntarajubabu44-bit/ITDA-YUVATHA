# 0001. Keep the platform in one repository with npm workspaces

- Status: Accepted
- Date: 2026-12-20

## Context

The API, the student site and the administrator site change together: a new application status
needs a server transition, a student tracker label and an administrator queue column in the same
release. Separate repositories let these drift, and the team is small.

## Decision

One repository with npm workspaces: `server`, `client-student`, `client-admin`,
`packages/shared` (rules and schemas) and `packages/ui` (design tokens and components). One
`package-lock.json`, one lint and format configuration, one CI workflow. `Frontend/` is the
earlier student app; it stays a workspace only so its tests keep running until it is removed.

## Consequences

- A change that spans the API and both clients is one pull request and one review.
- CI installs and tests everything on every change; keep the suites fast.
- Each workspace still builds its own Docker image, so they deploy separately.

## Alternatives considered

- Separate repositories with a published shared package: versioning overhead with no team to
  absorb it, and shared rules would lag behind the server.
- Turborepo or Nx: useful at larger scale; npm workspaces are enough today.
