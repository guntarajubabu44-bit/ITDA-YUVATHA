# 0007. Use Socket.IO for live queues, with a Redis adapter for several instances

- Status: Accepted
- Date: 2026-12-20

## Context

Reviewers work the same queue at the same time, and students wait for decisions. Polling every
few seconds from every open desk would load the API and still show stale items.

## Decision

Socket.IO on the API process with rooms per student, ITDA, state and user
(`packages/shared/src/realtime.js`). With more than one API instance,
[`SOCKET_REDIS_ADAPTER`](../feature-flags.md#socket_redis_adapter) shares rooms through Redis.

## Consequences

- nginx proxies `/socket.io/` with upgrade headers on both hosts.
- Pages must still be correct after a reload without events; events only refresh queries.
