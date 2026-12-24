# Operations runbook

This runbook describes the repository's Docker Compose environment. It is not evidence that a production environment is configured. Do not expose development Compose defaults to the internet.

## Environment reference

`Backend/.env.example` is the backend variable inventory; `Frontend/.env.example` lists build-time Vite settings. The backend validates required production values in `Backend/src/config/env.js`. Configure secrets in the deployment secret manager, not in source control. Before production, verify every variable in the examples against the deployed image and remove unused values. In particular set production MongoDB/Redis URLs, distinct JWT secrets, encryption key, CORS origins, provider credentials, storage settings, log level, and proxy configuration. The Compose file currently contains fallback development secrets and must not be used with those fallbacks for public production.

## Deploy

1. Confirm CI is green and the release sign-off in `RELEASE_READINESS.md` is complete.
2. Confirm database backup freshness and that the latest restore drill passed.
3. Build and scan immutable API/frontend artifacts; record image digests and the release commit.
4. Apply reviewed database migrations/seeds using the documented release procedure. Do not run the super-admin seeder with default credentials.
5. Deploy to staging first, then production using the platform's approved rollout mechanism.
6. Check `GET /api/v1/health`, authentication, public opportunity reads, one scoped admin read, and queue worker health. Confirm alerts and logs show no secrets or personal message content.
7. Watch error rate, latency, MongoDB/Redis health, queue depth/age, notification failures, and provider spend during rollout.

The repository currently has no automated production migration pipeline, image publication job, or explicit worker service in Compose. Resolve these deployment details with the operations owner before a pilot.

## Rollback

1. Stop further rollout and record release time, image digest, and incident symptoms.
2. Roll API and frontend back to the last known good immutable artifacts using the platform procedure.
3. Check schema compatibility before rolling application code back. Use a reviewed forward fix if a migration is not backward-compatible.
4. Verify health, login, scoped reads, queue processing, and provider delivery. Keep evidence and notify the incident owner.
5. Restore data only when the incident owner approves the recovery point and expected data loss; follow the tested restore procedure.

## Queue backlog

Track Redis availability, oldest queued job age, waiting/active/failed counts, retry rate, and dead-letter count. If age/depth rises, verify the worker process and provider health, then inspect failed jobs and `NotificationLog` failure status. Pause or rate-limit external fan-out if provider failures or spend caps are reached. Resume/replay only after confirming idempotency and recipient consent; record counts and avoid manually replaying unknown jobs.

The current Compose file defines only `api`, `mongo`, and `redis`; it does not define a dedicated worker, queue dashboard, or alert rules. The queue operating model and worker deployment must be supplied and exercised before pilot.

## Provider outage

1. Confirm outage and affected provider using health/error telemetry; do not log OTPs, tokens, recipient numbers, or message bodies.
2. Keep in-app notices available where possible. Respect consent, frequency limits, provider retry policy, and spend caps; disable the affected provider if retries could cause duplicate delivery or excess spend.
3. Notify the named operations and product owners through the approved incident channel and update support staff with a user-safe status.
4. After recovery, verify provider credentials/templates, send a controlled test to an authorized test recipient, and inspect dedupe/status records before resuming backlog processing.

## Monitoring and thresholds

The backend production checklist proposes polling `/api/v1/health` every 30 seconds and monitoring notification failure/dead-letter rates. Actual numeric SLOs, queue age/depth thresholds, provider spend thresholds, alert recipients, escalation coverage, and dashboards are **not configured in this repository**. The operations owner must set and test them before release; do not infer production thresholds from these notes.

## Backup and restore

Choose an approved encrypted database backup schedule, retention, RPO, and RTO with the data owner. Include MongoDB and any required uploaded files; Redis persistence alone is not a backup. Store backup credentials separately and restrict access. Restore into an isolated staging environment, validate record counts and application reads, and record the date, duration, recovery point, and approver. Repeat quarterly and after material storage changes. Current performance/production docs describe a recommended schedule but contain no completed restore evidence.
