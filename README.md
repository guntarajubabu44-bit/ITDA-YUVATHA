# Yuvatha

Yuvatha is an npm-workspaces monorepo with a Node/Express/Mongoose API, a student-facing portal, and a separately hosted administrator portal.

Documentation: [architecture](docs/architecture.md) · [decision records](docs/adr/README.md) · [runbook](docs/runbook.md) · [feature flags and rollback](docs/feature-flags.md) · [role guides](docs/roles/README.md) · [API reference](docs/api/README.md) (generated) · [load tests](load/README.md) · [changelog](CHANGELOG.md).

## Architecture

```mermaid
flowchart LR
  Student[Student browser<br/>HTTPS yuvatha.example.gov.in] -->|static app| Edge[Nginx TLS reverse proxy]
  Admin[Admin browser<br/>HTTPS admin.yuvatha.example.gov.in<br/>unlisted DNS] -->|static app| Edge
  Edge -->|student app :8081| StudentWeb[Student React/Vite image]
  Edge -->|admin app :8082| AdminWeb[Admin React/Vite image]
  Edge -->|/api and /socket.io :5000| API[Express API<br/>JWT, RBAC, CSRF]
  StudentWeb -. local Compose API proxy .-> API
  AdminWeb -. local Compose API proxy .-> API
  API --> Atlas[(MongoDB Atlas<br/>TLS + backups)]
  API --> PrivateFiles[(Private upload volume<br/>scanner required in production)]
  API --> Providers[SMS / SMTP adapters]
  CI[GitHub Actions] -->|verify, build, publish, SSH deploy| Registry[GitHub Container Registry]
  Registry --> Edge
```

The admin hostname is intentionally not linked from the student site. Its unlisted DNS name is not an authorization control: admin APIs still require server-side role, scope, MFA, and session checks. The production Nginx template uses one trusted proxy hop to preserve client IPs for rate limiting and optional admin allowlisting.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- MongoDB (local or hosted)

## Setup

1. Copy `server/.env.example` to `server/.env` and set MongoDB, JWT, OTP, TOTP encryption, SMS, SMTP, client URL, and initial Super Admin values.
2. Install workspace dependencies from the repository root:

   ```sh
   npm install
   ```

3. Start the API and both production-source clients:

   ```sh
   npm run dev
   ```

   Both portals are served from one origin, `http://localhost:5173`, by a small dev gateway (`scripts/dev-gateway.mjs`). It sends `/admin`, `/super-admin`, `/state-admin` and `/itda-admin` pages to the admin Vite server (port 5175, base `/__admin/`), `/api` to the API, and everything else to the student Vite server (port 5174).
   - API: `http://localhost:5000`
   - Student portal: `http://localhost:5173/`
   - Student sign-in: `http://localhost:5173/student/login`
   - State/ITDA Admin sign-in: `http://localhost:5173/admin/login`
   - Super Admin sign-in: `http://localhost:5173/super-admin/login`

   For this setup set both `CLIENT_ADMIN_URL` and `CLIENT_STUDENT_URL` in `server/.env`, and `VITE_CLIENT_STUDENT_URL` in `client-admin/.env`, to `http://localhost:5173`. To run the clients on their own ports instead (admin 5173, student 5174), use `npm run dev:separate` and set those URLs back to the matching origins. To start one process, run `npm run dev -w server`, `npm run dev -w client-admin`, or `npm run dev -w client-student`.

4. Visit `http://localhost:5000/api/health` to check API and database status.

## Demo data

The server includes a repeatable seed for sample states, districts, ITDAs, mandals, villages, schemes, administrator accounts, and students. Set `SEED_ADMIN_PASSWORD` and `SEED_STUDENT_PASSWORD` in `server/.env` to unique passwords of at least 12 characters, then run:

```sh
npm run seed:demo -w server
```

It also creates two sample applications (one forwarded to the State, one waiting for the ITDA), and with `SEED_LOAD_STUDENTS=<n>` a pool of load-test students; accounts are listed in the [runbook](docs/runbook.md#seed-data).

The seed uses sample contact details under `yuvatha.example`, only stores the final four Aadhaar digits, and requires a configured `MONGO_URI`. Do not use the demo accounts or sample data in production.

## Repository layout

- `server/` is the Express/Mongoose API.
- `client-student/` and `client-admin/` are the canonical student and administrator applications used by development, Docker, and deployment CI.
- `packages/shared/` contains shared roles, application statuses/transitions, Zod request schemas, and API types.
- `packages/ui/` contains The Pathway design tokens, Tailwind preset, accessible components, keyboard/axe tests, and Storybook.
- `Frontend/` is retained as a legacy unified client while its behavior is compared against the canonical applications. It remains in the workspace and test suite, but is not used by root development, Docker builds, or deployed images. Do not remove it until its required functionality has parity tests in the canonical applications.
- `shared/` continues to hold geographic data modules; it is separate from `packages/shared/`.

The shared component catalog is available at `http://localhost:6006` after running `npm run storybook`. The package covers the Forest, Turmeric, Terracotta, Cream, Ink, and Slate scales; semantic light/dark colors; and common portal form, navigation, overlay, feedback, and data-display patterns.

## Production builds and checks

```sh
npm run build
npm test
npm run lint
npm run format:check
npm run typecheck
npm run test:e2e            # student journey + axe on every page (mock API), admin sign-in pages
npm run test:e2e:roles      # per-role admin flows + axe on every admin page (needs local MongoDB)
npm run test:visual         # screenshot comparison of key student screens
npm run check:bundle        # bundle budgets (after build)
npm run docs:api            # regenerate docs/api/README.md
```

CI also runs Lighthouse (at least 90 on student pages, `lighthouserc.cjs`) and a k6 load smoke test against the Docker Compose stack. Set `PLAYWRIGHT_CHANNEL=chrome` to run the Playwright suites with an installed Chrome instead of downloaded browsers.

Build and deploy `client-student` and `client-admin` independently. Set `VITE_API_URL` in each frontend to the deployed API base URL (including `/api`), and set `VITE_CLIENT_STUDENT_URL` in the admin app to the public student portal URL. Configure `CLIENT_STUDENT_URL` and `CLIENT_ADMIN_URL` on the API for credentialed CORS. The student portal has no admin entry link; the admin portal uses the configured student URL for its portal-return action. Run `npm run storybook` to develop shared UI components.

The environment example enables test OTP mode for local development. Use a configured SMS provider in production; the API refuses to run with test OTP mode in production.

## Docker and deployment

The Docker Compose file is for local development and includes MongoDB. Copy the development template to the ignored runtime env file, replace the four secrets with independent random values, then start the services:

```sh
cp deploy/env/development.env.example deploy/env/.env
docker compose up --build
```

Docker Compose keeps separate Admin (`http://localhost:5173`) and Student (`http://localhost:5174`) containers. MongoDB runs as a single-node replica set (`rs0`, initiated by its healthcheck) so the API can use transactions, and a Redis service backs the Socket.IO adapter. From the host, connect to MongoDB with `mongodb://127.0.0.1:27017/yuvatha?directConnection=true`. Both client images take `VITE_SOCKET_URL` as a build arg; Compose sets it to each site's own origin because the bundled Nginx proxies `/socket.io/` to the API. An admin image built without it still works, but without live updates. For the single-client npm development setup described above, use `npm run dev`, which serves all login flows on port 5173. The API health check is at `http://localhost:5000/api/health`. MongoDB and private uploads use named volumes. Do not copy the development environment into staging or production.

`server/Dockerfile` packages the API; each client Dockerfile builds static assets in a Node stage and serves them with Nginx. `deploy/docker-compose.production.yml` runs the three images against MongoDB Atlas and binds app ports to loopback. `deploy/nginx/yuvatha.conf` terminates HTTPS for `yuvatha.example.gov.in` and the separate, unlisted `admin.yuvatha.example.gov.in` host. Before enabling it, provision valid TLS certificates and install Nginx on the deployment host. Replace the example domains if the government DNS names differ.

### Deploy the API on Render

The repository-root `Dockerfile` builds the API with the repository root as its Docker build context, which is required for npm workspaces. In Render, create or update a Web Service with **Root Directory** blank (repository root), **Language** set to Docker, and **Dockerfile Path** set to `./Dockerfile`; set the health-check path to `/api/health`. Alternatively, use `./server/Dockerfile` as the Dockerfile path while keeping the root directory blank. Do not set the root directory to `server`, because the Docker build needs the root package lockfile and workspace manifests.

Set production secrets in Render's Environment settings, not in a committed `.env` file. At minimum configure `MONGO_URI`, independent random values for `JWT_SECRET`, `JWT_REFRESH_SECRET`, `OTP_PEPPER`, and `TOTP_ENCRYPTION_KEY`, and the deployed `CLIENT_STUDENT_URL` and `CLIENT_ADMIN_URL`. Configure a production OTP provider before accepting student registrations. Keep the Render `PORT` value platform-managed. Private uploads require a configured storage provider and production virus-scanning adapter.

Environment templates live under `deploy/env/`. Copy the appropriate template to a private runtime `.env`; keep Atlas credentials, JWT/OTP/TOTP secrets, SMS/SMTP credentials, and bootstrap Super Admin values in a secret manager. Staging and production must use separate Atlas clusters, keys, SMS credentials, DNS, and deployment hosts. Cookies use Secure/SameSite=None outside development. Set `TRUST_PROXY_HOPS=1` only when the API receives requests through the single configured Nginx proxy.

For a PM2-managed non-container API, install PM2 on the host and run from the repository root:

```sh
npm install --global pm2
pm2 start server/ecosystem.config.cjs --env production
pm2 save
pm2 startup
npm install --global pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 5
pm2 set pm2-logrotate:compress true
```

Create `server/.env` from the production template before starting PM2. Keep one API instance while cron jobs run in-process; introduce a dedicated scheduler/leader election before scaling to multiple instances. Docker deployments cap each container's JSON logs to five 10 MB files.

On the deployment host, copy `deploy/docker-compose.production.yml` into `DEPLOY_PATH` and copy `deploy/env/production.env.example` to `DEPLOY_PATH/.env`. Replace every placeholder in the private `.env`, including Atlas, OTP, SMTP, and bootstrap Super Admin values; set appropriate file permissions, and complete GHCR access before the first deployment. Install `deploy/nginx/yuvatha.conf` as an Nginx site and `deploy/nginx/logrotate.conf` as `/etc/logrotate.d/yuvatha-nginx` (adjust the log owner/group for the host OS).

The GitHub Actions workflow runs lint, formatting, tests, and both client builds before publishing images and deploying over SSH. Pushes to `main` target the protected `staging` environment; version tags such as `v1.2.0` target `production`. Configure each GitHub Environment with `STUDENT_SITE_URL`, `ADMIN_SITE_URL`, `STUDENT_SOCKET_URL`, `ADMIN_SOCKET_URL` (usually the admin site's own origin), `DEPLOY_PATH` variables and `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` secrets. Ensure the deployment host has read access to GHCR packages and a prepared `.env` plus `docker-compose.production.yml`.

The scheduled GitHub Actions monitor checks the configured `API_HEALTH_URL` every five minutes and optionally posts failures to `HEALTH_ALERT_WEBHOOK`. Configure Atlas alerts independently. Follow [the production deployment checklist](./deploy/PRODUCTION_CHECKLIST.md) for Atlas point-in-time recovery, snapshot retention, restore drills, TLS, log rotation, and launch acceptance.

## Authentication API

Student routes use `/api/auth/*`; administrator authentication is separate under `/api/admin-auth/*`. Student registration creates an account using the name, mobile number, optional email, and password, then requires mobile OTP verification. Successful registration returns the user to login without creating a session; after login, users without a complete profile are sent to `/profile`, where profile data is stored separately from account credentials. Completing the profile opens the student dashboard. The first Super Admin can be provisioned at server startup with `SUPER_ADMIN_NAME`, `SUPER_ADMIN_MOBILE`, and `SUPER_ADMIN_PASSWORD`, or registered once at `/super-admin/register` using a `SUPER_ADMIN_SETUP_TOKEN` of at least 32 random bytes. The one-time registration closes after an account exists or the setup token is claimed. Only an authenticated Super Admin can create administrator accounts; all new Super Admins must enroll in TOTP at first sign-in. State and ITDA admins are registered through separate Super Admin pages. New administrator accounts receive unique `SUP-`, `STA-`, or `ITD-` Login IDs; at startup, existing admins without an ID are assigned one. Admin login accepts Login ID, email, or mobile and still enforces the selected role on the server. Admin and student JWTs use separate `aud` claims, and refresh cookies are separate, httpOnly, and scoped to their auth route. In production the cookies are Secure and SameSite=None for the separate client origins.

To enable the one-time registration route, set `SUPER_ADMIN_SETUP_TOKEN` in `server/.env` and restart the API. Generate a private token with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`; do not commit it or share it. This route is disabled when the token is unset or a Super Admin already exists.

If administrators cannot sign in and no Super Admin can access the admin-management tools, run `npm run admin:reset-passwords -- --dry-run` from the repository root to verify the configured database and account counts. To reset only one role, pass `--role super_admin`, `--role state_admin`, or `--role itda_admin`; for example, `npm run admin:reset-passwords -- --role super_admin`. Without a role filter, the command targets every existing Super Admin, State Admin, and ITDA Admin account. It prompts for unique passwords without echoing them, requires an explicit confirmation, clears failed-login locks, revokes sessions, and preserves TOTP and account status. Confirm `server/.env` points to the intended database before running it; this affects all accounts in the selected role(s).

Passwords are hashed with bcrypt (12 rounds). Five failed password checks lock the account for 15 minutes; login and OTP endpoints also have per-IP rate limits. Student and administrator OTP password reset revoke existing sessions; administrator reset requires a verified recovery code. Super Admins and State Admins must enroll in an authenticator app and use TOTP for sign-in; their TOTP secrets are encrypted with `TOTP_ENCRYPTION_KEY`. Admin sessions expire after 30 minutes of inactivity by default; Remember Me sessions allow up to seven days of inactivity and use a 30-day refresh cookie. `ADMIN_IP_ALLOWLIST` optionally restricts admin routes to comma-separated IP addresses. Admin role and scope checks are server-side, and administrator login/MFA events are written to the audit log.

The API uses credentialed CORS for exactly the configured student and admin origins. Cookie-backed authentication actions require a signed CSRF token: first call `GET /api/security/csrf-token`, then send its `csrfToken` as `X-CSRF-Token` together with the cookie. The browser clients do this automatically. JSON and URL-encoded bodies are capped at 1 MB; text request bodies are capped at 2 MB.

All paths below are relative to the API origin:

| Method | Path                                       | Purpose                                                                                         |
| ------ | ------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| GET    | `/api/security/csrf-token`                 | Set/read the signed CSRF token for the current client origin.                                   |
| POST   | `/api/auth/register`                       | Register a student and send a verification OTP.                                                 |
| POST   | `/api/auth/otp/verify`                     | Verify a registration OTP or verify a login OTP and establish a student session.                |
| POST   | `/api/auth/login`                          | Student password check; starts OTP verification.                                                |
| POST   | `/api/auth/otp/retry`                      | Resend an active student OTP challenge.                                                         |
| POST   | `/api/auth/forgot-password`                | Request a password-reset OTP; response does not confirm whether the mobile exists.              |
| POST   | `/api/auth/reset-password`                 | Reset using `mobile`, `code`, and `newPassword`; revokes existing refresh session.              |
| POST   | `/api/auth/refresh`                        | Rotate the student refresh cookie and issue a new access token.                                 |
| POST   | `/api/auth/logout`                         | Revoke the student refresh session and clear its cookie.                                        |
| GET    | `/api/auth/me`                             | Return the authenticated student.                                                               |
| POST   | `/api/admin-auth/login`                    | Administrator password login; records an AuditLog entry.                                        |
| POST   | `/api/admin-auth/forgot-password`          | Request an administrator recovery OTP without confirming whether an account exists.             |
| POST   | `/api/admin-auth/reset-password`           | Reset an administrator password with `identifier`, `code`, and `newPassword`; revokes sessions. |
| POST   | `/api/admin-auth/2fa/setup`                | Return the first-time authenticator secret and enrollment URI.                                  |
| POST   | `/api/admin-auth/2fa/enable`               | Verify first-time TOTP enrollment and establish the session.                                    |
| POST   | `/api/admin-auth/2fa/verify`               | Verify TOTP at sign-in and establish the session.                                               |
| POST   | `/api/admin-auth/refresh`                  | Rotate the administrator refresh cookie.                                                        |
| POST   | `/api/admin-auth/logout`                   | Revoke the administrator refresh session and clear its cookie.                                  |
| GET    | `/api/admin-auth/me`                       | Return the authenticated administrator.                                                         |
| POST   | `/api/admin-auth/admins`                   | Super Admin only; create a `state_admin` or `itda_admin` with a unique Login ID.                |
| GET    | `/api/admin-auth/super-admin-setup-status` | Report whether protected first-run Super Admin registration is available.                       |
| POST   | `/api/admin-auth/super-admin-setup`        | Create the first Super Admin with the private `SUPER_ADMIN_SETUP_TOKEN`.                        |
| GET    | `/api/admin-auth/super-admins`             | Super Admin only; list Super Admin accounts with masked mobile numbers.                         |
| POST   | `/api/admin-auth/super-admins`             | Super Admin only; create an additional Super Admin account.                                     |

Example student login body:

```json
{ "mobile": "9876543210", "password": "your-student-password" }
```

Example State or ITDA Admin creation body (the Login ID is generated by the server):

```json
{
  "name": "ITDA Administrator",
  "email": "admin@example.org",
  "mobile": "9876543211",
  "password": "a-unique-password-of-12-chars",
  "role": "itda_admin",
  "itdaId": "paderu"
}
```

For a `state_admin`, send a valid `stateId` instead of `itdaId`. Admin-only paths under `/api/admin/*` reject student tokens; student profile/notification routes reject administrator tokens. Protected requests send the access token as `Authorization: Bearer <accessToken>` and refresh/logout requests must include credentials so the browser sends the httpOnly cookie.

## Upload and privacy controls

Student PDF/JPG/PNG uploads are limited to 2 MB, checked against both declared MIME type and file signature, assigned random UUID filenames, and stored outside the public web root in `server/private-uploads/`. The API never serves that directory statically; student and ITDA file reads use authenticated, scoped routes. A virus-scanning adapter hook is available through `configureVirusScanner`. In production, uploads fail closed with HTTP 503 until a scanner is integrated; development can use the hook without a scanner. The CSV location import is size/type/UTF-8 checked and processed in memory.

The system never stores a full Aadhaar number. Student accounts can see their own full mobile number; ITDA staff see mobile numbers only for students in their assigned area to support local application processing. State Admin application responses mask student mobile numbers. See [the security checklist and RBAC matrix](./docs/security-checklist.md) for role coverage and validation commands.

## Student scheme portal

The public student site has a Government Schemes section on its landing page and in desktop/mobile navigation. It shows active schemes, evaluates eligibility from the signed-in student's profile, and supports scheme applications and status tracking. Scheme applications are available under the signed-in portal at `/student/applications`; regular opportunity applications remain under `/applications`.

| Method      | Path                                                   | Purpose                                                                                            |
| ----------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| GET         | `/api/schemes`                                         | List currently active schemes with optional `q`, `department`, and `category` filters.             |
| GET         | `/api/schemes/:id`                                     | Read active scheme details and eligibility rules.                                                  |
| GET         | `/api/student/locations/districts`                     | List active districts for the profile form.                                                        |
| GET         | `/api/student/locations/districts/:districtId/mandals` | List mandals belonging to a district.                                                              |
| GET         | `/api/student/locations/mandals/:mandalId/villages`    | List villages belonging to a mandal.                                                               |
| GET / PATCH | `/api/student/profile`                                 | Read or update the authenticated student's profile. Profile photos are optional.                   |
| GET         | `/api/student/profile/photo`                           | Read the authenticated student's private profile photo.                                            |
| POST        | `/api/student/schemes/:schemeId/applications`          | Submit an eligible scheme application with its required PDF/JPG documents (2 MB maximum per file). |
| GET         | `/api/student/applications`                            | List the authenticated student's scheme applications.                                              |
| GET         | `/api/student/applications/:id`                        | Read application status history, document verification states, and remarks.                        |
| POST        | `/api/student/applications/:id/documents`              | Replace requested documents when the application needs more information.                           |
| GET         | `/api/student/applications/:id/documents/:docId/file`  | Read one of the authenticated student's private application files.                                 |

Uploaded profile photos and application documents are stored outside the public web root in `server/private-uploads/`; the directory is git-ignored. File reads require student ownership or the corresponding scoped ITDA Admin authorization. Aadhaar full numbers are not collected or stored in the student portal.

## Super Admin

The Super Admin UI is intentionally not linked from the regular admin portal. Open `/super-admin/login` directly. Both the UI and all `/api/super/*` APIs require an authenticated `super_admin` token; state and ITDA administrators are denied. After sign-in, the fixed responsive sidebar provides separate State Admin and ITDA Admin registration pages, account management, reports, notifications, and ITDA administration.

| Method               | Path                                   | Purpose                                                                      |
| -------------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| GET / POST           | `/api/super/admins`                    | Search/paginate all admins or create a State/ITDA Admin.                     |
| GET / PATCH / DELETE | `/api/super/admins/:id`                | Read, edit, or delete an administrator (cannot delete the last Super Admin). |
| PATCH                | `/api/super/admins/:id/status`         | Block or unblock an administrator; protects the last active Super Admin.     |
| POST                 | `/api/super/admins/:id/reset-password` | Reset password, clear login locks, and revoke existing sessions.             |
| GET                  | `/api/super/states`                    | List active states for assignment forms.                                     |
| GET / POST           | `/api/super/districts`                 | List or create districts.                                                    |
| PATCH / DELETE       | `/api/super/districts/:id`             | Edit or delete an unused district.                                           |
| GET / POST           | `/api/super/itdas`                     | List or create ITDA areas.                                                   |
| PATCH / DELETE       | `/api/super/itdas/:id`                 | Edit or delete an unused ITDA area.                                          |
| GET / POST           | `/api/super/mandals`                   | List or create mandals with their ITDA mapping.                              |
| PATCH / DELETE       | `/api/super/mandals/:id`               | Edit or delete an unused mandal.                                             |
| GET / POST           | `/api/super/schemes`                   | List or create schemes with eligibility, documents, and dates.               |
| PATCH / DELETE       | `/api/super/schemes/:id`               | Edit, activate/close, or delete an unused scheme.                            |
| POST                 | `/api/super/schemes/:id/publish`       | Activate a scheme and notify verified students (safe to retry).              |
| GET                  | `/api/super/analytics`                 | Return student totals, application breakdowns, and monthly trend.            |
| GET                  | `/api/super/audit-logs`                | Filter and paginate audit events.                                            |
| GET                  | `/api/super/audit-logs/export.csv`     | Export up to 10,000 filtered audit events as CSV.                            |

Creating an administrator uses `name`, `email`, `mobile`, `password`, `role`, `status`, and either `stateId` or the matching `stateId`, `districtId`, and `itdaId`. Passwords must be at least 12 characters. Login IDs are generated uniquely and are not caller-controlled. Scheme publication creates student notifications.

## State Admin

State Admins sign in at `/admin/login`; after login they are redirected to the restricted `/state-admin/dashboard`. State Admin APIs require an administrator token with the `state_admin` role and always derive the assigned state from that account. District filters outside the assigned state are rejected.

| Method | Path                                   | Purpose                                                                                                   |
| ------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| GET    | `/api/state/overview`                  | State-scoped dashboard KPIs.                                                                              |
| GET    | `/api/state/schemes`                   | Schemes with applications in the assigned state.                                                          |
| GET    | `/api/state/applications`              | Filter and paginate applications using `scheme`, `district`, `status`, `from`, `to`, `page`, and `limit`. |
| GET    | `/api/state/applications/:id`          | Full application, student profile, documents, ITDA remarks, and history.                                  |
| PATCH  | `/api/state/applications/:id/decision` | Approve or reject an ITDA-verified application; rejection requires a remark.                              |
| GET    | `/api/state/reports/district-wise`     | District-by-status application counts.                                                                    |
| GET    | `/api/state/reports/district-wise.csv` | Download the district report as CSV.                                                                      |
| GET    | `/api/state/reports/district-wise.pdf` | Download the district report as PDF.                                                                      |
| POST   | `/api/state/notifications`             | Notify all state students, one district, or applicants to a scheme.                                       |

Decision example:

```json
{ "decision": "reject", "remark": "The submitted document does not meet the eligibility criteria." }
```

Notification examples:

```json
{ "scope": "all", "title": "Application update", "message": "Applications close soon." }
{ "scope": "district", "districtId": "507f1f77bcf86cd799439011", "title": "District camp", "message": "Visit the district office for help." }
{ "scope": "scheme", "schemeId": "507f1f77bcf86cd799439012", "title": "Scheme update", "message": "Your application is being reviewed." }
```

Each State decision is conditional on the current `itda_verified` status, appends application history and an audit log, and creates a student notification. Student recipients for announcements are verified and active accounts in the State Admin's assigned area. In the Admin UI, choose **Notifications** → **Applicants to a scheme**, select the scheme, write the title and message, and send. This creates an in-app notification and attempts email, SMS, and WhatsApp only for students who opted in to each configured channel.

## ITDA Admin

ITDA Admins sign in at `/admin/login` and are redirected to `/itda-admin/dashboard`. The `/api/itda/*` APIs require an authenticated `itda_admin` token and use only the ITDA assigned to that account; caller-supplied ITDA identifiers cannot widen the scope.

The dashboard's Applications Work Queue uses the role-scoped `GET /api/admin/applications` endpoint. Optional `q`, `status`, `from`, `to`, `sort`, `opportunityId`, `page`, and `limit` query parameters filter or order the existing response; ITDA scope is still applied by the server. The queue also shows current ITDA application totals and refreshes on authenticated application-change events. Decisions continue through the existing application workflow and audited ITDA APIs.

| Method | Path                                        | Purpose                                                                                 |
| ------ | ------------------------------------------- | --------------------------------------------------------------------------------------- |
| GET    | `/api/itda/overview`                        | ITDA KPIs and application counts grouped by mandal and village.                         |
| GET    | `/api/itda/locations/mandals`               | Mandals in the assigned ITDA for filters.                                               |
| GET    | `/api/itda/locations/villages?mandalId=:id` | Villages for one assigned mandal.                                                       |
| GET    | `/api/itda/schemes`                         | Schemes with applicants in the assigned ITDA.                                           |
| GET    | `/api/itda/youth`                           | Search youth with `q`, `mandalId`, `villageId`, `page`, and `limit`.                    |
| GET    | `/api/itda/applications`                    | Paginated ITDA applications and mandal/village count groups; supports `q` and `status`. |
| GET    | `/api/itda/applications/:id`                | Application, profile, documents, and status history.                                    |
| PATCH  | `/api/itda/documents/:docId/verify`         | Mark an ITDA-owned document `verified` or `rejected`; rejection requires a remark.      |
| PATCH  | `/api/itda/applications/:id/forward`        | Forward a complete application, request information, or reject it.                      |
| GET    | `/api/itda/beneficiaries`                   | Paginated State-approved beneficiaries and their status timelines.                      |
| POST   | `/api/itda/notifications`                   | Notify students across the ITDA or applicants to an ITDA scheme.                        |

Forwarding requires every submitted document to be verified:

```json
{ "action": "forward" }
```

Other supported application actions require remarks:

```json
{ "action": "more_info_needed", "remark": "Please submit a clearer income certificate." }
{ "action": "itda_rejected", "remark": "The application does not meet the scheme criteria." }
```

Local notifications:

```json
{ "scope": "area", "title": "ITDA camp", "message": "Visit the office for application assistance." }
{ "scope": "scheme_applicants", "schemeId": "507f1f77bcf86cd799439012", "title": "Scheme update", "message": "Your documents are being reviewed." }
```

Document decisions and application actions are audited. Application actions append status history and notify the student. Announcement recipients are restricted to active, verified student accounts in the assigned ITDA. In the Admin UI, choose **Local notifications** → **Applicants to a local scheme**, select the scheme, write the title and message, and send. Email, SMS, and WhatsApp are attempted only when each applicant opted in and the provider is configured.

## Role-scoped reports

The shared reporting API is available only to authenticated Super Admins, State Admins, and ITDA Admins. The server applies the role's assigned scope before running the MongoDB aggregation pipelines; callers cannot widen that scope.

| Method | Path                       | Purpose                                                                      |
| ------ | -------------------------- | ---------------------------------------------------------------------------- |
| GET    | `/api/reports`             | Status breakdowns by district, mandal, ITDA, and scheme, plus monthly trend. |
| GET    | `/api/reports/export.csv`  | Export all status breakdowns as CSV.                                         |
| GET    | `/api/reports/export.xlsx` | Export status breakdowns and monthly trend as an Excel workbook.             |
| GET    | `/api/reports/export.pdf`  | Export status breakdowns and monthly trend as PDF.                           |

Use optional `from` and `to` query parameters in `YYYY-MM-DD` format; both dates are inclusive, and the maximum range is ten years. When omitted, the API reports the previous year through the current UTC date. Aggregated results are cached in-process for 60 seconds; exported files and report responses remain private and are not browser-cached.

## Application workflow and notifications

Application status changes are enforced by the server workflow service. Allowed transitions are:

```text
submitted -> under_itda_review
under_itda_review -> itda_verified | itda_rejected | more_info_needed
itda_verified -> state_approved | state_rejected
more_info_needed -> submitted (after document re-upload)
```

An invalid or concurrent transition returns HTTP 409. Each status change records `statusHistory`, an `AuditLog` entry, and an in-app student notification. Application submission, document re-upload, and ITDA review start also create their corresponding audit/notification events.

Email and SMS delivery are optional and only sent when the student has enabled that channel in notification preferences. Email uses the configured SMTP credentials. MSG91 SMS notifications require `MSG91_NOTIFICATION_TEMPLATE_ID` in addition to the MSG91 key; configure that template with `VAR1` for the title and `VAR2` for the message. Provider adapters are isolated in `server/src/services/notificationAdapters.js`.

WhatsApp delivery is also opt-in per student and uses the Meta WhatsApp Cloud API with an approved template containing two body parameters (title and message). Configure `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, and `WHATSAPP_GRAPH_API_VERSION` only in the server environment; optionally set `WHATSAPP_TEMPLATE_LANGUAGE` (defaults to `en`). Students can enable or disable email, SMS, and WhatsApp on the notifications page. Credentials are never sent to the browser.

Administrators must add the official scheme URL and source name, then confirm that dates and eligibility were checked against that source before publishing. Changes to scheme details require re-confirmation. The student scheme details page shows whether the source was checked and when. There is no single government API that covers all schemes; automatic imports should only be added for documented official APIs/feeds after their owners and update rules are confirmed. Until then, administer and verify scheme details in the scheme manager rather than scraping government pages.

The server runs a daily UTC lifecycle job: it closes active schemes whose end date has passed and sends a deduplicated reminder three calendar days before each active scheme's end date. The cron job stops during graceful server shutdown.

## Repository layout

```text
.
  package.json
  eslint.config.js
  .prettierrc.json
  README.md
server/
  .env.example
  package.json
  src/
    app.js
    server.js
    socket.js
    config/       Environment and MongoDB setup
    controllers/  Health controller
    middleware/   Authentication, uploads, error handling, API envelope
    models/       Mongoose models
    routes/       Auth, admin, Super Admin, youth, locations, and health routes
    services/     Email, SMS, locations, and CSV import
    utils/        Async wrapper, API responses, logger, and auth helpers
    validators/   Auth request validation
client-student/
  index.html
  vite.config.js
  src/
    app/          Student routes, auth, and app providers
    components/   Student layout and shared UI
    features/     Opportunities, youth, ITDA, and notifications
    pages/        Public portal and authentication pages
    services/     API client and runtime configuration
client-admin/
  index.html
  vite.config.js
  .env.example
  src/
    app/          Admin routes, role guards, and app providers
    components/ui/
    features/admin/ Admin dashboards and management pages
    features/state-admin/ State Admin review, reporting, and notification pages
    features/itda-admin/ ITDA youth, document review, beneficiary, and notification pages
    features/itda/ Location API and selectors
    features/youth/api.js  Demo login helper used by the shared login component
    pages/        Admin login and not-found pages
    services/     API client and runtime configuration
    test/         Admin feature tests and setup
shared/           Shared public data files
```

`Frontend/` is the unified local development client for student and administrator roles. The `client-student/` and `client-admin/` workspaces remain available for their independent build and test commands.

## Real-time updates

The API pushes changes over Socket.IO so that open pages update without a refresh. A socket authenticates with the access token in `auth.token`. The server verifies the token and the account (active, verified, same role and session version), then joins rooms derived only from that account. Room names a client sends are ignored, and the server disconnects a socket when its token expires; clients reconnect with a fresh token.

| Room               | Who joins                   | Receives                                                            |
| ------------------ | --------------------------- | ------------------------------------------------------------------- |
| `student:<userId>` | that student                | their own application, document and notification events             |
| `itda:<itdaId>`    | that ITDA's administrators  | applications and documents of that ITDA                             |
| `state:<stateId>`  | that State's administrators | status changes once an application reaches `itda_verified` or later |
| `super`            | Super Admins                | all application and document events                                 |
| `user:<userId>`    | every socket, privately     | notifications and `report.ready`                                    |

The workflow service emits events only after the write has committed, inside a transaction when `MONGO_TRANSACTIONS=true`. The events are `application.created`, `application.status_changed`, `document.verified` (sent for both verified and rejected documents), `notification.created` and `report.ready` (after a report export). Payloads carry ids, statuses and timestamps only, never names, mobile numbers or remarks; clients refetch for the details. The contract lives in `packages/shared/src/realtime.js`.

The older events `application:changed`, `notification:new` and `admin:accounts:changed`, and the rooms `state:admin` and `role:super_admin`, are still emitted for older clients and are deprecated.

Both apps use one shared hook, `useRealtimeSocket` from `@yuvatha/ui`. It reconnects with jittered backoff from 1 to 30 seconds and refreshes the token when the server refuses it. After a reconnect it refetches, because events sent while offline are lost. Events patch or invalidate TanStack Query caches. The student app also shows a toast and updates the bell badge, and both apps show a connection indicator (`ConnectionStatus`). Set `VITE_SOCKET_URL` for each app; without it, the apps work as before and only the live updates are off.

To run several API instances, set `SOCKET_REDIS_ADAPTER=true` and `REDIS_URL`. Each instance can then deliver events emitted by any other. `server/jest/realtimeRedis.jest.js` proves this with two instances; it runs when `REDIS_URL` is set (for example `docker compose up redis`, then `REDIS_URL=redis://127.0.0.1:6379 npm run test:jest -w server`) and is skipped otherwise.

Tests:

- `server/jest/realtime.jest.js` connects real sockets and checks that a student, or another ITDA's administrator, cannot receive another ITDA's events, even when asking for rooms by name.
- `npx playwright test -c playwright.realtime.config.js` in `client-student` starts the real API and the student app against a local MongoDB. It drops and re-seeds `yuvatha_e2e_realtime` (override with `E2E_MONGO_URI`; the name must contain `_e2e`). The ITDA then requests more information through the API, and the test checks that the open tracker updates without a reload.

## Environment

See `server/.env.example`. Never commit `.env` files or real credentials. Production must use long, unique JWT secrets and HTTPS for both client origins.
