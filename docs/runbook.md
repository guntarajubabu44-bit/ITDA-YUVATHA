# Runbook

For whoever is on call for YUVATHA AP. Commands run on the application host in `DEPLOY_PATH`
unless they say otherwise. Background: [architecture](architecture.md),
[feature flags](feature-flags.md), [production checklist](../deploy/PRODUCTION_CHECKLIST.md).

Shorthand used below:

```sh
alias dc='docker compose -f docker-compose.production.yml'
```

## Health at a glance

| Check | Command | Healthy |
| --- | --- | --- |
| API and database | `curl -fsS https://yuvatha.example.gov.in/api/health` | HTTP 200, `"status":"ok"`; 503 means MongoDB is unreachable |
| Containers | `dc ps` | `server`, `student`, `admin` all `running (healthy)` |
| Student site | `curl -fsSI https://yuvatha.example.gov.in/` | 200, `Cache-Control: no-cache` |
| Hashed assets | `curl -fsSI https://yuvatha.example.gov.in/assets/<file>.js` | 200, `max-age=31536000, immutable` |
| Live updates | Admin site, Review desk header | "Live queue" shown, not "Reconnecting" |

## Logs

The API logs JSON lines to stdout (winston); Docker keeps them in rotating `json-file` logs
(10 MB per file).

```sh
dc logs --since 30m server                    # recent API logs
dc logs --since 30m server | grep '"level":"error"'
dc logs -f student admin                      # nginx access and error logs
```

Every administrator action is also in the audit log: Super Admin › Audit, or the `auditlogs`
collection.

## Deploy

Deployment is automatic: merging to `main` deploys staging; pushing a `v*` tag deploys
production (`.github/workflows/ci-deploy.yml`, job `publish-and-deploy`). The job only runs after
every check in `verify` passes.

1. Make sure `main` is green and staging has been checked (sign in as each role, submit one
   application).
2. Update `CHANGELOG.md`: move "Unreleased" under the new version.
3. Tag and push: `git tag v1.2.0 && git push origin v1.2.0`.
4. Approve the `production` environment in GitHub Actions if required.
5. Watch the health checks above for 15 minutes.

If the release has a database migration, run it before turning on the flag that needs it (see
[feature flags](feature-flags.md)). Never run a migration that has no `down`.

## Roll back a release

Images are immutable and tagged, so a rollback is redeploying the previous tag.

```sh
# on the host
export IMAGE_NAMESPACE=ghcr.io/<owner>
export IMAGE_TAG=v1.1.0                        # the last good release
dc pull && dc up -d --remove-orphans
curl -fsS https://yuvatha.example.gov.in/api/health
```

Or re-run the `publish-and-deploy` job of the last good tag in GitHub Actions.

Then:

- If the bad release ran a migration, run that migration's `down` from the restored server
  image only if the old code cannot read the new data (the [flags page](feature-flags.md) says
  which ones need it).
- If the bad release turned on a flag, turn it off with the flag's own rollback steps.
- Students get the old student site on their next visit: `index.html` and the service worker
  are never cached, so no cache purge is needed.
- Record what happened in the CHANGELOG under the rolled-back version.

## Common incidents

### Students cannot sign in ("verification code not received")

1. `dc logs --since 15m server | grep -i msg91` for provider errors.
2. Check MSG91 balance and template status in its dashboard.
3. If the provider is down, set `OTP_MODE=disabled` so students see a clear message instead of
   waiting, restart the server, and post the helpline number (`VITE_HELPLINE_NUMBER`). Revert when
   the provider recovers. Never use `OTP_MODE=test` in production.

### "Too many login attempts" for many users at once

Sign-in is limited to 5 attempts per IP per 15 minutes. Behind a shared NAT (a college lab) many
students share one IP. Check `TRUST_PROXY_HOPS=1` so the limiter sees real client addresses
rather than nginx's; if it is right, the limit resets after 15 minutes.

### An administrator is locked out

Five wrong passwords lock an account for 15 minutes. A Super Admin can reset an administrator's
password from Super Admin › Administrators. There is no screen to reset a lost authenticator
(TOTP): until one exists, a database administrator clears `totpEnabled` and
`totpSecretEncrypted` on that user in the `users` collection, recording who asked and why, and
the administrator enrols again at the next sign-in. Get a second person to approve it first.

### API answers 503

`/api/health` returns 503 when MongoDB is unreachable. Check the database provider's status and
the host's egress IP in the database allowlist, then `dc restart server`.

### Live queues stop updating

Check `dc logs server | grep -i socket`. With `SOCKET_REDIS_ADAPTER=true`, check Redis is
reachable at `REDIS_URL`. As a stopgap set `SOCKET_REDIS_ADAPTER=false` if only one API instance
runs; pages still update on refresh.

### Uploads rejected

In production every upload must pass the virus scan (`VIRUS_SCAN_REQUIRED` is forced on). Check
the scanner, not the flag.

## Seed data

`server/seed/yuvatha.js` creates demo data for local development and staging: the AP state, two
districts, the Paderu and Nellore ITDAs, one administrator per role, sample mandals and villages,
two schemes (one open, one draft), two students with complete profiles, and two applications
(one forwarded to the State, one waiting for the ITDA). It upserts, so it is safe to run again.

```sh
SEED_ADMIN_PASSWORD='<12+ chars>' SEED_STUDENT_PASSWORD='<12+ chars>' \
  npm run seed:demo -w server
# with a pool of load-test students (loadtest00001@yuvatha.example, ...):
SEED_LOAD_STUDENTS=200 SEED_ADMIN_PASSWORD=... SEED_STUDENT_PASSWORD=... npm run seed:demo -w server
```

| Account | Sign in with |
| --- | --- |
| Super Admin | `+919999990001` |
| State Admin | `+919999990002` |
| Paderu ITDA Admin | `+919999990003` |
| Nellore ITDA Admin | `+919999990004` |
| Students | `student1@yuvatha.example`, `student2@yuvatha.example` |

Re-running with `SEED_LOAD_STUDENTS` deletes the pool's applications so a load run can submit
again. The seed refuses to create the pool when `NODE_ENV=production`; never run the demo seed
against production.

Real location data (ITDA mandals and villages) is imported separately: see
[server/seed/README.md](../server/seed/README.md) and `npm run seed:paderu -w server`.

## Visual baselines

`client-student/e2e/visual` compares key student screens against stored screenshots, one set per
platform (`__screenshots__/linux`, `__screenshots__/win32`, ...). CI uses `linux`.

After an intended visual change, or to create the `linux` set the first time:

1. In GitHub Actions run **Update visual baselines** (`visual-baselines.yml`) on your branch.
2. Download its `visual-baselines` artifact and unzip it into
   `client-student/e2e/visual/__screenshots__/linux/`.
3. Look at every changed image, then commit them in the same pull request.

Locally (Windows or macOS) refresh your own platform's set with
`npm run test:visual:update -w @yuvatha/client-student`.

## Performance targets

| Path | p95 | Error rate | Checked by |
| --- | --- | --- | --- |
| `GET /api/schemes` | < 400 ms | < 1% | k6 |
| Student login (`/api/auth/login` and `/otp/verify`) | < 800 ms each | < 1% | k6 |
| `POST /api/student/schemes/:id/applications` | < 1.5 s | < 1% | k6 |
| `GET /api/reports` | < 1.5 s | < 1% | k6 |
| Student pages | Lighthouse ≥ 90 in every category, CLS ≤ 0.1 | | Lighthouse CI |
| Student first load | ≤ 160 KiB JS, ≤ 14 KiB CSS (gzip) | | `npm run check:bundle` |

## Load testing

Scripts and profiles are described in [load/README.md](../load/README.md). CI runs the `smoke`
profile on every change. Before an application season, run the `load` profile against staging:

```sh
# staging server environment: OTP_MODE=test, LOAD_TEST_MODE=true (turn it off afterwards)
SEED_LOAD_STUDENTS=500 ... npm run seed:demo -w server
k6 run -e PROFILE=load -e API_URL=https://staging.yuvatha.example.gov.in \
  -e STUDENT_ORIGIN=https://staging.yuvatha.example.gov.in \
  -e ADMIN_ORIGIN=https://admin.staging.yuvatha.example.gov.in \
  -e LOAD_STUDENTS=500 -e SEED_STUDENT_PASSWORD=... -e SEED_ADMIN_PASSWORD=... \
  load/k6/yuvatha.js
```

Never run a load test against production.
