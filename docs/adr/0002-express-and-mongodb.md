# 0002. Build the API with Node.js, Express 5 and MongoDB

- Status: Accepted
- Date: 2026-12-20

## Context

Records vary by scheme (each scheme asks for different documents and eligibility rules) and by
location level (ITDA, mandal, panchayat, village). The team writes JavaScript across the stack.

## Decision

Node.js 22 with Express 5 and Mongoose on MongoDB. MongoDB runs as a replica set so workflow
writes can use transactions ([`MONGO_TRANSACTIONS`](../feature-flags.md#mongo_transactions)).
Uploaded documents are stored as files outside the web root (`server/private-uploads`) and served
only through authorised routes.

## Consequences

- Schemes and profiles can gain fields without migrations; indexes and validation live in the
  Mongoose models (`server/src/models`), and the generated [API reference](../api/README.md)
  lists them.
- Reports are aggregation pipelines (`server/src/services/reporting.js`); heavy reports must keep
  their indexes (`applicationSchema.index(...)`).
- Cross-document consistency needs transactions or conditional updates; the workflow code uses
  conditional updates on the expected status so concurrent reviewers cannot overwrite each other.

## Alternatives considered

- PostgreSQL: stronger relational guarantees, but the location hierarchy and per-scheme document
  lists were changing weekly when the project started.
- A serverless backend: Socket.IO live queues and scheduled jobs fit a long-running process.
