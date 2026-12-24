# Feature flags and rollback

Every switch that changes behaviour at runtime or build time, what it does, and how to turn it
back. Server flags are environment variables read once at start-up (`server/src/config/env.js`):
change the value in the environment file (`deploy/env/.env` for Docker Compose) and restart the
API. Client flags are baked in at build time: change the build argument and redeploy the image.

General rollback for any server flag:

```sh
# on the host, in DEPLOY_PATH
$EDITOR deploy/env/.env                       # set the flag back
docker compose -f docker-compose.production.yml up -d --force-recreate server
curl -fsS https://<site>/api/health           # HTTP 200 with "status":"ok" (503 if the database is down)
```

Rolling back a whole release (all flags at once) is in the [runbook](runbook.md#roll-back-a-release).

## Summary

| Flag | Where | Default | Safe to flip at any time? |
| --- | --- | --- | --- |
| [`VITE_STUDENT_UI`](#vite_student_ui-and-ui) | student build | `classic` | Yes |
| [`?ui=next` / `?ui=classic`](#vite_student_ui-and-ui) | student URL | none | Yes (per device) |
| [`WORKFLOW_EXTENSIONS_ENABLED`](#workflow_extensions_enabled) | server | `false` | Off → on yes; on → off needs the migration |
| [`MONGO_TRANSACTIONS`](#mongo_transactions) | server | `false` | Yes |
| [`SOCKET_REDIS_ADAPTER`](#socket_redis_adapter) | server | `false` | Yes |
| [`ITDA_AUTO_DECISION_HOURS`](#itda_auto_decision_hours) | server | `5` | Yes |
| [`VIRUS_SCAN_REQUIRED`](#virus_scan_required) | server | `true` in production | Do not turn off in production |
| [`OTP_MODE`](#otp_mode) | server | `disabled` | Yes (sign-in stops while disabled) |
| [`ADMIN_MFA_DISABLED`](#admin_mfa_disabled) | server | `false` | Development and test only |
| [`ADMIN_IP_ALLOWLIST`](#admin_ip_allowlist) | server | empty (all) | Yes |
| [`LOAD_TEST_MODE`](#load_test_mode) | server | `false` | Non-production only |
| [`VITE_FIREBASE_*`](#vite_firebase_-push-notifications) | both builds | unset (off) | Yes |
| [`VITE_USE_MOCK_API`](#vite_use_mock_api) | dev server | unset | Development only |

## VITE_STUDENT_UI and ?ui=

**What:** chooses the student interface: `classic` (the current site) or `next` (the redesign in
`client-student/src/next`). A visitor can override the build default with `?ui=next` or
`?ui=classic`, which is remembered on that device (`localStorage` key `yuvatha-student-ui`).
Precedence: URL, then the remembered choice, then the build default
(`client-student/src/services/uiFlag.js`). Each UI is its own lazy chunk, so visitors download
only the one they use. Both talk to the same API; no data differs.

**Turn on:** build with `VITE_STUDENT_UI=next` (Docker build argument) and deploy the student
image.

**Roll back:** rebuild with `VITE_STUDENT_UI=classic` (or leave it unset) and redeploy. Visitors
who chose a design with `?ui=` keep their choice until they pick the other one with the in-page
switch ("Use the old design") or clear site data; send them `https://<site>/?ui=classic` to reset
it. No server change.

**Verify:** `client-student/e2e/next-flows.spec.js` › "feature flag" covers both directions and
the remembered choice.

## WORKFLOW_EXTENSIONS_ENABLED

**What:** adds withdraw, appeal, return to ITDA, sanction, payment and grievances. While it is not
`"true"`, every route the extension adds answers 404 exactly like an unknown route, and the
grievance escalation job does not start. No existing route changes.

**Turn on:**

```sh
docker compose -f docker-compose.production.yml exec server \
  node scripts/migrations/workflowExtension.js up --dry-run   # review
docker compose -f docker-compose.production.yml exec server \
  node scripts/migrations/workflowExtension.js up             # indexes
# set WORKFLOW_EXTENSIONS_ENABLED=true and restart the server
```

**Roll back:** turning the flag off hides the new routes, but applications may already be in a
status the old screens do not know (for example `appealed` or `sanctioned`). Run the down
migration so the data is readable again, then turn the flag off:

```sh
docker compose -f docker-compose.production.yml exec server \
  node scripts/migrations/workflowExtension.js down --dry-run   # lists what will move
docker compose -f docker-compose.production.yml exec server \
  node scripts/migrations/workflowExtension.js down
# set WORKFLOW_EXTENSIONS_ENABLED=false and restart the server
```

`down` moves each application in a new status to the last status the old code knows and keeps
the exact status and history in `workflowExtensionBackup`; a later `up` restores them. It drops
the grievances collection only when it is empty (`--force` drops it regardless: do not use it
unless grievances may be lost). Both directions are idempotent, and an application the API
changes during the run is skipped and reported, not overwritten.

## MONGO_TRANSACTIONS

**What:** wraps workflow writes (status change plus history plus audit) in a MongoDB
transaction. Needs a replica set; `docker-compose.yml` runs one (`rs0`).

**Roll back:** set `MONGO_TRANSACTIONS=false` and restart. Writes then happen one after another
without a transaction, as before; no data migration. Turn it off at once if the database is moved
to a standalone server, because transactions fail there.

## SOCKET_REDIS_ADAPTER

**What:** shares Socket.IO rooms (live queue and tracker updates) across API instances through
Redis at `REDIS_URL`. Needed only when more than one API instance runs.

**Roll back:** set `SOCKET_REDIS_ADAPTER=false` and restart. With one API instance nothing
changes for users. With several, live updates reach only clients connected to the instance that
made the change until it is turned back on; pages still show the latest data on refresh.

## ITDA_AUTO_DECISION_HOURS

**What:** hours an application may wait for an ITDA decision before the job decides it
automatically. `0` turns the job off.

**Roll back:** set the previous number of hours (default `5`), or `0` to stop automatic
decisions, and restart. Applications already decided automatically stay decided; reverse one
through the normal review screens if needed (it is recorded in the audit log).

## VIRUS_SCAN_REQUIRED

**What:** uploads must pass the virus scan before they are stored. Always on when
`NODE_ENV=production`, whatever the variable says.

**Roll back:** not applicable in production. In development and CI it is `false` so uploads work
without a scanner.

## OTP_MODE

**What:** how student one-time codes are sent: `msg91` (SMS), `test` (the code is returned in
the API response; refused in production), or `disabled` (sign-in and registration answer 503).

**Roll back:** if the SMS provider fails, there is no safe fallback in production: set
`OTP_MODE=disabled` to show a clear "not configured" error instead of timeouts, fix the provider,
then set `msg91` again. Never use `test` in production.

## ADMIN_MFA_DISABLED

**What:** lets State and Super Admins sign in without the authenticator code. Configuration
validation refuses it outside development and test, so it cannot reach staging or production.

**Roll back:** set `ADMIN_MFA_DISABLED=false` (or remove it) and restart. Existing sessions keep
working until they expire (15-minute access token, 7-day refresh); sign them out by rotating
`JWT_REFRESH_SECRET` if needed.

## ADMIN_IP_ALLOWLIST

**What:** comma-separated IP addresses allowed to reach administrator routes. Empty allows all.

**Roll back:** restore the previous list, or empty it to allow all, and restart. If an
administrator is locked out because of a wrong list, edit the environment file on the host
(no administrator sign-in is needed) and restart.

## LOAD_TEST_MODE

**What:** turns off the per-IP sign-in and OTP rate limits so the k6 load test
(`load/k6`) can sign in hundreds of seeded students from one machine. Ignored when
`NODE_ENV=production`; the server logs a warning at start-up when it is on.

**Roll back:** set `LOAD_TEST_MODE=false` (or remove it) and restart, as soon as the load run
ends. Leaving it on in staging exposes staging to password guessing.

## VITE_FIREBASE_* (push notifications)

**What:** when all `VITE_FIREBASE_*` values are set at build time, the apps offer web push
notifications. Unset, the feature is absent; in-app notifications still work.

**Roll back:** rebuild without the values and redeploy. Browsers keep their registered push token
but receive nothing from the new build.

## VITE_USE_MOCK_API

**What:** serves the student app against the in-browser mock API (MSW) instead of the server.
Only honoured by the Vite development server (`import.meta.env.DEV`), never by a production
build, and nginx refuses `/mockServiceWorker.js` in production images.

**Roll back:** unset it and restart `npm run dev`.

## Adding a flag

1. Read it in one place (`server/src/config/env.js`, or a `services/*Flag.js` module on the
   client), with a default that keeps today's behaviour.
2. Add it to the table above with what it does, how to turn it on, and how to roll it back,
   including any data that must be migrated back first.
3. Test both values (see `server/src/config/loadTestMode.test.js` for a server flag and
   `client-student/src/services/uiFlag.test.js` for a client one).
4. Record the decision in an [ADR](adr/README.md) if it is more than a release toggle.
