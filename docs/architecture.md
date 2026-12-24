# Architecture overview

YUVATHA AP connects tribal youth in Andhra Pradesh with government schemes, trainings and jobs.
Students apply online; ITDA (Integrated Tribal Development Agency) officers verify the
applications; State officers decide them; Super Admins run the platform. Decisions behind this
design are recorded as [ADRs](adr/README.md).

## System context

```mermaid
flowchart LR
  student([Student / youth<br/>phone browser, PWA])
  itda([ITDA officer])
  state([State officer])
  superAdmin([Super Admin])

  subgraph yuvatha[YUVATHA AP]
    studentSite[Student site<br/>yuvatha.example.gov.in]
    adminSite[Admin site<br/>admin.yuvatha.example.gov.in]
    api[API]
  end

  sms[MSG91<br/>SMS one-time codes]
  mail[SMTP<br/>e-mail]
  push[Firebase Cloud Messaging<br/>web push, optional]

  student --> studentSite
  itda --> adminSite
  state --> adminSite
  superAdmin --> adminSite
  studentSite --> api
  adminSite --> api
  api --> sms
  api --> mail
  api --> push
```

## Containers

```mermaid
flowchart TB
  browser[Browser]
  subgraph host[Application host]
    nginx[nginx on the host<br/>TLS, HSTS, routing<br/>deploy/nginx/yuvatha.conf]
    studentC[student container<br/>nginx + static build<br/>127.0.0.1:8081]
    adminC[admin container<br/>nginx + static build<br/>127.0.0.1:8082]
    apiC[server container<br/>Node 22, Express 5, Socket.IO<br/>127.0.0.1:5000]
    uploads[(private-uploads volume<br/>application documents)]
  end
  mongo[(MongoDB replica set)]
  redis[(Redis<br/>Socket.IO adapter)]

  browser -- "HTTPS /" --> nginx
  nginx -- "/" --> studentC
  nginx -- "admin host /" --> adminC
  nginx -- "/api, /socket.io" --> apiC
  apiC --> mongo
  apiC --> redis
  apiC --> uploads
```

- **Images** are built and pushed by `.github/workflows/ci-deploy.yml` (`yuvatha-server`,
  `yuvatha-student`, `yuvatha-admin`) and started on the host with
  `deploy/docker-compose.production.yml`. Pushes to `main` deploy to staging; `v*` tags deploy
  to production.
- **Local development** runs the same three services plus MongoDB (replica set `rs0`) and Redis
  with `docker-compose.yml`, or without Docker with `npm run dev`.

## Code layout

```mermaid
flowchart LR
  subgraph workspaces[npm workspaces]
    shared[packages/shared<br/>statuses, transitions,<br/>eligibility, Zod schemas]
    ui[packages/ui<br/>design tokens, components,<br/>Storybook]
    student[client-student<br/>React 18 + Vite, PWA]
    admin[client-admin<br/>React 18 + Vite]
    server[server<br/>Express 5 + Mongoose]
    legacy[Frontend<br/>earlier student app,<br/>kept for its tests]
  end
  student --> shared
  student --> ui
  admin --> shared
  admin --> ui
  server --> shared
```

| Path | What lives there |
| --- | --- |
| `server/src/routes` | One router per audience: `auth` (student sign-in), `adminAuth`, `studentPortal`, `itda`, `state`, `super`, `reports`, `public` |
| `server/src/models` | Mongoose models; generated field list in the [API reference](api/README.md#data-models) |
| `server/src/services` | Workflow, eligibility, reporting, notifications, scheduled jobs |
| `packages/shared/src` | Application statuses and allowed transitions, eligibility rules, request schemas: used by the server and both clients so they cannot disagree |
| `client-student/src/app/router.jsx` | Classic student UI routes; `src/next` is the redesign behind a [flag](feature-flags.md#vite_student_ui-and-ui) |
| `client-admin/src/app/admin-router.jsx` | Routes per administrator role |
| `client-*/src/mocks` | MSW mock API used by unit tests and the student e2e suite |

## Roles and scope

| Role | Home | Sees | Can |
| --- | --- | --- | --- |
| Student (`student`, legacy `youth`) | `/dashboard` | Own profile and applications | Apply, upload documents, track, respond to "more information needed" |
| ITDA Admin (`itda_admin`) | `/itda-admin/review` | Applications from its own ITDA only | Verify documents, forward to the State, reject, ask for more information |
| State Admin (`state_admin`) | `/state-admin/board` | All ITDAs in its state | Approve or reject verified applications, manage masters and users, reports |
| Super Admin (`super_admin`) | `/super-admin/command` | Everything | Manage administrators, locations, schemes; audit log |

Scope is enforced on the server, not in the UI: `authenticateAdmin` checks the token,
`authorizeRoles` checks the role at each mount point in `server/src/app.js`, and `scopeGuard`
limits queries to the administrator's state or ITDA. Role guides: [docs/roles](roles/README.md).

## Application workflow

Statuses and transitions are defined once in `packages/shared/src/application.js`.

```mermaid
stateDiagram-v2
  [*] --> submitted: student applies
  submitted --> under_itda_review: ITDA opens it
  submitted --> withdrawn: student withdraws
  under_itda_review --> itda_verified: documents verified, forwarded
  under_itda_review --> itda_rejected
  under_itda_review --> more_info_needed: document re-upload requested
  more_info_needed --> submitted: student responds
  more_info_needed --> withdrawn
  itda_verified --> state_approved: State approves
  itda_verified --> state_rejected
  state_approved --> [*]
  itda_rejected --> [*]
  state_rejected --> [*]
  withdrawn --> [*]
```

With [`WORKFLOW_EXTENSIONS_ENABLED`](feature-flags.md#workflow_extensions_enabled) the extension
adds appeals after a rejection, return to ITDA, sanction and payment, and grievances that escalate
ITDA → State → Super Admin on a schedule.

## Key request flows

### Student sign-in

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant S as MSG91
  B->>A: POST /api/auth/login {identifier, password}
  A->>A: bcrypt check, lockout after 5 failures
  A->>S: send one-time code
  A-->>B: {challengeId}
  B->>A: GET /api/security/csrf-token
  A-->>B: csrf cookie + token
  B->>A: POST /api/auth/otp/verify {challengeId, code} + X-CSRF-Token
  A-->>B: {accessToken (15 min)} + httpOnly refresh cookie (7 or 30 days)
```

Administrators sign in at `/api/admin-auth/login`; State and Super Admins then enter an
authenticator (TOTP) code. ITDA Admins sign in with password only, from addresses allowed by
`ADMIN_IP_ALLOWLIST`.

### Apply and decide

```mermaid
sequenceDiagram
  participant St as Student
  participant A as API
  participant I as ITDA desk
  participant S as State board
  St->>A: POST /api/student/schemes/:id/applications (documents)
  A->>A: profile complete? eligible? not applied before? scan + store files
  A-->>St: 201 {applicationNo: YUV-2026-000123}
  A-)I: Socket.IO: new item in the live queue
  I->>A: verify each document, forward
  A-)S: Socket.IO: awaiting decision
  S->>A: PATCH /api/state/applications/:id/decision
  A-)St: notification + tracker update
```

## Cross-cutting concerns

- **Security:** helmet headers, CORS limited to `CLIENT_STUDENT_URL` and `CLIENT_ADMIN_URL`,
  double-submit CSRF tokens, input sanitising, rate-limited sign-in, account lockout, private
  file storage outside the web root, audit log of administrator actions. See
  [security-checklist.md](security-checklist.md).
- **Offline and caching:** the student site is a PWA. The service worker precaches the shell and
  public pages, serves `offline.html` when navigation fails, and keeps public API responses
  (`/api/opportunities`, `/api/itdas`, `/api/stats`) stale-while-revalidate for a day. nginx caches
  hashed `/assets/` for a year and revalidates `index.html`, the service worker and the manifest
  on every load.
- **Languages:** Telugu (default) and English, with Hindi scaffolded for the redesign.
- **Real time:** Socket.IO rooms per ITDA, state and student; Redis adapter when the API runs on
  more than one instance.
- **Scheduled jobs:** scheme opening and closing, opportunity publishing, ITDA auto-decision
  after `ITDA_AUTO_DECISION_HOURS`, grievance escalation.

## Quality gates

| Gate | Command | Runs in CI |
| --- | --- | --- |
| Lint and format | `npm run lint`, `npm run format:check` | yes |
| Unit tests | `npm test` | yes |
| End-to-end, mock API (student journey, every student page under axe) | `npm run test:e2e` | yes |
| End-to-end, real API, per administrator role | `npm run test:e2e:roles` | yes (MongoDB service) |
| Visual regression, key student screens | `npm run test:visual` | yes (Playwright container) |
| Bundle budgets | `npm run check:bundle` | yes |
| API reference up to date | `npm run docs:api:check` | yes |
| Lighthouse ≥ 90 on student pages | `npx @lhci/cli autorun --config=lighthouserc.cjs` | yes (against Docker Compose) |
| Load smoke test | `npm run load:smoke` | yes (against Docker Compose) |
| Full load test | `k6 run -e PROFILE=load load/k6/yuvatha.js` | manually, on staging |
