# Architecture decision records

Each record states one decision: the context that forced it, what was decided, and what follows
from it. Records are never rewritten after they are accepted; a later record supersedes an
earlier one and both stay. Write a new one with [template.md](template.md).

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-monorepo-with-npm-workspaces.md) | One repository with npm workspaces and a shared package | Accepted |
| [0002](0002-express-and-mongodb.md) | Node.js with Express 5 and MongoDB (Mongoose) for the API | Accepted |
| [0003](0003-separate-student-and-admin-apps.md) | Separate student and administrator single-page apps | Accepted |
| [0004](0004-token-sessions-csrf-and-mfa.md) | Short access tokens, refresh cookies, double-submit CSRF, TOTP for senior admins | Accepted |
| [0005](0005-role-scope-enforced-on-the-server.md) | Role and scope enforced on the server at mount points | Accepted |
| [0006](0006-shared-workflow-definition.md) | One definition of statuses, transitions and eligibility shared by server and clients | Accepted |
| [0007](0007-realtime-with-socketio-and-redis.md) | Socket.IO for live queues, with a Redis adapter for several instances | Accepted |
| [0008](0008-flags-for-risky-changes.md) | Risky changes ship behind flags with a written rollback | Accepted |
| [0009](0009-pwa-and-caching.md) | Student site as a PWA; hashed assets cached for a year | Accepted |
| [0010](0010-test-strategy.md) | Test pyramid: unit, mock-API e2e, real-API role e2e, visual, Lighthouse, load | Accepted |
| [0011](0011-container-deployment.md) | Docker images built in CI and deployed with Compose behind host nginx | Accepted |
| [0012](0012-telugu-first.md) | Telugu first, English second | Accepted |
