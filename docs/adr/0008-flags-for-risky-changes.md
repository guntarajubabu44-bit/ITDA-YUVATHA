# 0008. Ship risky changes behind flags with a written rollback

- Status: Accepted
- Date: 2026-12-20

## Context

The redesigned student UI and the workflow extension each touch a large part of the product.
Releasing them at once with no way back would put the application season at risk.

## Decision

A change that alters what users see or what data is written ships behind a flag that defaults to
today's behaviour. Each flag is listed in [feature-flags.md](../feature-flags.md) with how to turn
it on and how to roll it back, including any data migration back
(`server/scripts/migrations/workflowExtension.js down`). Client flags are build arguments; server
flags are environment variables.

## Consequences

- Both values of a flag are tested.
- Flags are removed once the change is permanent, with an entry in the CHANGELOG.
