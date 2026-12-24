# Frontend structure migration note

## Source-of-truth decision

`client-student/` and `client-admin/` are the canonical deployable applications. Their Dockerfiles
are the build contexts used by the existing Compose and deployment pipeline, and CI already builds
those packages. Root `npm run dev` was the outlier: it launched `Frontend/`, whose implementation
has not been proven equivalent to either deployable client.

Root development now launches the API and the two canonical clients: Admin on port 5173 and Student
on port 5174. API CORS defaults and the server development environment example use these same
origins.

`Frontend/` is deliberately retained as a legacy workspace. It remains in the unit-test and E2E
suites as a compatibility guard, but it is no longer the default development app or a Docker build
target. Do not remove it until route and behavior parity has been demonstrated by tests.

## Shared packages and tooling

- `packages/shared/` owns the exact existing application statuses and transition map, the State
  decision Zod schema, role/status constants, and public API types. The server workflow imports the
  shared transition function; existing status values, error text, and HTTP 409 behavior are covered
  by characterization tests.
- `packages/ui/` owns The Pathway's Forest, Turmeric, Terracotta, Cream, Ink, and Slate scales,
  semantic light/dark CSS variables, spacing, shape, elevation, type and motion tokens, a Tailwind
  preset, reusable components, keyboard tests, and Storybook stories.
- TypeScript is configured with `allowJs`; JavaScript remains the application source. Vitest and
  Testing Library cover the shared UI package. Playwright keyboard and axe checks exercise each
  component's Storybook story, in addition to the legacy app and both canonical clients.
- Dockerfiles include the shared workspace manifests for dependency installation; the API runtime
  includes `packages/shared/`, required by its workflow imports.

## Dependency justification

Added TypeScript and `eslint-plugin-jsx-a11y` for the requested gradual type-checking and accessibility lint setup; added Storybook with its a11y addon, `@axe-core/playwright`, and `@playwright/test` to document shared components and automate browser accessibility checks.

## Migration boundaries

No database schema, API path/method/response, authentication, authorization, cookie, CSRF, or
auto-decision rule is changed. The `Frontend/` application and its existing tests are not deleted or
rewritten. The new State decision schema mirrors current server rules but does not replace server
validation or change its error contract.

The requested `.github/copilot-instructions.md` was not present in the checkout when this migration
was prepared.
