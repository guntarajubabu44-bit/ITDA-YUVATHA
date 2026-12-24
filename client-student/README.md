# YUVATHA AP Frontend

Mobile-first React 18 + Vite frontend for the Andhra Pradesh Tribal Youth Opportunity Portal.

## Run locally

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open the local URL printed by Vite. The development API uses MSW sample responses by default (`VITE_USE_MOCK_API=true`) and keeps `VITE_API_URL=/api` so the service worker can intercept requests. To use a backend, set `VITE_USE_MOCK_API=false` and configure `VITE_API_URL`; `VITE_SOCKET_URL` is reserved for realtime features. Never put credentials or private keys in Vite environment variables.

## Public pages

- `/` — home, API-backed stats, latest opportunities, categories, ITDA preview, FAQs.
- `/itdas` and `/itdas/:slug` — searchable ITDA directory and detail pages.
- `/opportunities`, `/trainings`, `/jobs`, `/exams`, `/skills`, `/apprenticeships`, `/job-fairs` — shared search, filter, sort, and pagination experience. Search and filters are synchronized to the URL.
- `/opportunities/:id` and `/trainings/:id` — opportunity detail, eligibility, safe document links, share, and apply/login CTA.
- `/help` — FAQ and support contact form.
- `/styleguide` — reusable UI component preview.
- `/notifications` — signed-in inbox with filters and read/unread actions.
- `/notification-preferences` — signed-in delivery-channel and interest preferences, including optional browser push setup.
- `/admin/dashboard`, `/admin/youth`, `/admin/create`, `/admin/manage`, `/admin/applications`, `/admin/reports`, and `/admin/audit` — role-protected administration workspace. State-only routes: `/admin/masters` and `/admin/users`.

Routes are lazy-loaded. UI copy is translated in Telugu and English; the language selection persists in local storage. All directory records displayed by the UI come from the API.

## Redesigned student UI (feature flag)

A redesigned student experience lives in `src/next/`, built on `@yuvatha/ui` and the existing
endpoints. The classic UI in `src/app/router.jsx` is unchanged. Each UI is a separate lazy chunk.

Choosing the UI, in order of precedence:

1. `?ui=next` or `?ui=classic` in the URL (remembered on the device in `localStorage`, key
   `yuvatha-student-ui`). The redesigned footer also has a "Use the old design" button.
2. The choice remembered on the device.
3. `VITE_STUDENT_UI=next` at build time. The default is `classic`.

What it includes:

- `/` — hero, a logged-out Scheme Finder (five questions; calls `GET /api/schemes` and
  `GET /api/student/locations/districts`, evaluates eligibility in the browser with
  `@yuvatha/shared/eligibility`, and shows the match percentage and what is missing), a
  closing-soon strip, how it works, FAQ and helpline (`VITE_HELPLINE_NUMBER`; without it, the
  section links to the help form).
- `/home` — "Your next step", progress trail, matched schemes and latest alerts.
- `/profile` — five-step wizard with cascading district > mandal > village selects, an optional
  photo and an error summary. Drafts are saved to IndexedDB as you type. The server validates the
  whole profile, so it is sent once, from the last step (`PATCH /api/student/profile`).
- `/schemes` and `/schemes/:id/apply` — eligibility check, one upload per required document,
  review with a declaration, upload progress, retry, draft resume (files included) and a
  confirmation with the reference number (`POST /api/student/schemes/:id/applications`).
- `/applications` and `/applications/:id` — a timeline of `statusHistory` with plain-language
  explanations, automatic ITDA decisions labelled as such, and re-upload when more information is
  needed (`POST /api/student/applications/:id/documents`). With one document to fix, choosing the
  file sends it; with several, they are sent together because the first upload resubmits the
  application.
- `/alerts` — notifications with mark as read.
- Sign-in, registration (OTP) and help reuse the existing pages.

Languages: English is complete; Telugu and Hindi are scaffolded in `src/next/locales/` and fall
back to English. The redesigned UI starts in English; the classic UI keeps its Telugu default.

Offline and install: drafts are stored per student in IndexedDB and cleared on sign-out; an
offline banner appears when the connection drops; an "Install app" button appears when the browser
offers installation. A trusted-device sign-in option was not added because the server has no such
setting.

Checks for this UI: `npx vitest run src/next src/services/uiFlag.test.js` and
`npx playwright test e2e/next-flows.spec.js` (set `PLAYWRIGHT_CHANNEL=chrome` or `msedge` to use
an installed browser instead of the downloaded Chromium).

## Mock API and backend contract

Feature API modules call the shared Axios client. MSW intercepts those requests only in development when `VITE_USE_MOCK_API=true`; production builds always use the configured API. Sample opportunities, stats, and ITDAs are marked as demo data; verify notices with the responsible office. The worker is `public/mockServiceWorker.js`.

The frontend expects these endpoints (with the API base URL ending in `/api`):

| Method | Endpoint | Response |
| --- | --- | --- |
| GET | `/stats` | `{ registeredYouth, activeTrainings, itdasCovered, isDemo? }` |
| GET | `/opportunities` | `{ items, pagination: { page, pageSize, total, totalPages }, isDemo? }`; accepts `q`, `type`, `category`, `itda`, `qualification`, `mode`, `lastDate`, `status`, `sort`, `page`, `limit` |
| GET | `/opportunities/:id` | Opportunity object with title, summary, dates, eligibility, ITDA, and optional document links |
| GET | `/itdas` | `{ items, pagination, isDemo? }`; accepts `q`, `page`, `limit` |
| GET | `/itdas/:slug` | ITDA object with `about`, `mandals`, `activeTrainings`, and `contactOfficer` |
| POST | `/support` | `{ received: true }` |
| GET | `/notifications?page=1&limit=50` | `{ items, unreadCount, pagination, isDemo? }`; items include `id`, `title`, `body`, `type`, `isRead`, `createdAt`, and optional ITDA/eligibility/deep-link fields |
| PATCH | `/notifications/:id/read` and `/notifications/:id/unread` | `{ updated: true }` |
| PATCH | `/notifications/read-all` | `{ updated: true, unreadCount: 0 }` |
| DELETE | `/notifications/:id` | `{ deleted: true }` |
| GET/PATCH | `/youth/notification-preferences` | `{ channels: { dashboard, sms, whatsapp, email, push }, categories }` |
| POST/DELETE | `/notifications/push-token` | Register or remove `{ token }` for the signed-in user |
| GET | `/admin/overview` | KPI values and chart series; scoped to the signed-in administrator |
| GET | `/admin/youth` and `/admin/youth/:id` | Searchable youth records and profile details |
| GET/POST/PATCH/DELETE | `/admin/opportunities` | Manage trainings and notifications; multipart create accepts optional PDF and targeting |
| POST | `/admin/recipient-estimate` | `{ count }` for the submitted eligibility targeting |
| GET | `/admin/opportunities/:id/delivery-report` | Sent, delivered, and failed counts per channel |
| GET/PATCH | `/admin/applications` and `/admin/applications/bulk-status` | Applicant lists and bulk status updates |
| GET | `/admin/reports` | ITDA employment/training statistics |
| GET/POST/PATCH | `/admin/master/itdas`, `/admin/master/mandals` | State-admin ITDA and mandal directory management |
| GET/POST/PATCH | `/admin/users` | State-admin officer invitations and account status |
| GET | `/admin/audit-logs` | Scoped administrative audit events |

List and detail requests send `Accept-Language` for Telugu/English localization. API errors are classified in `src/services/apiErrors.js` and shown with localized, non-server-provided messages. Do not send sensitive identity or certificate information through this public support form.

The backend implementation is not included in this workspace (`Backend/` currently contains only placeholder HTML). Registration, login, and OTP endpoints/payloads are not specified here. Do not treat the mock `/auth/demo-youth` endpoint as production authentication. Confirm the backend's OpenAPI contract before wiring those flows or claiming end-to-end authentication coverage.

## Real-time and push notifications

Access tokens and notification content are kept in memory, not browser storage. The app removes notification-cache keys written by earlier builds. Only non-sensitive preferences (language, low-bandwidth mode, and notification sound) may be persisted locally. For live events, configure `VITE_SOCKET_URL`; the Socket.IO server should authenticate the access token from `socket.handshake.auth.token`, accept `join` with `{ userId }`, and emit `notification:new` with a notification object. Do not rely on the client-provided user ID for authorization.

Web push is optional and requires a Firebase web app configuration plus its Web Push certificate key in the `VITE_FIREBASE_*` variables in `.env`. These are public client configuration values, not service-account credentials. The backend must keep Firebase service credentials private and send push messages to tokens registered through `/notifications/push-token`. Push permission is requested only after the user reads the benefit and taps Enable. Production web push requires HTTPS.

## Admin access and scope

The admin area uses a separate responsive layout. `state_admin` accounts can view all ITDAs and access the master-directory and officer-management routes; `itda_admin` accounts receive only their assigned ITDA in UI filters and requests. The backend must derive the administrator role and ITDA assignment from the authenticated session and enforce that scope for every admin endpoint; query parameters from a browser are not authorization. Admin exports contain confidential youth information and should be handled securely. Reports can be exported as CSV for Excel or printed/saved to PDF.

## PWA, performance, and discovery

The production build precaches the public app shell, manifest, 192px/512px PNG install icons, and `public/offline.html`. Workbox serves the offline page when a navigation fails and uses stale-while-revalidate for same-origin, unauthenticated GETs to the public opportunities, ITDA, and stats endpoints only. Cached API entries are separated by `Accept-Language`; do not extend this rule to authenticated or personal endpoints. The install banner appears only when the browser emits `beforeinstallprompt`; browsers without that event can still use their own Add to Home Screen menu.

Routes are lazy-loaded. Run `npm run analyze-bundle` from `Frontend/` to build and report raw/gzip sizes for every JavaScript chunk. No content images are currently used; if images are added, use WebP/AVIF with dimensions and `loading="lazy"` below the fold. The low-bandwidth preference persists on this device and disables decorative effects and motion.

Opportunity search uses the Web Speech API in `te-IN` when supported; browser microphone permission and an internet connection may be required. Typed search remains available as a fallback. Opportunity detail pages update title, description, canonical, and Open Graph metadata client-side. For rich WhatsApp previews from crawlers that do not execute JavaScript, the production server must render or rewrite per-opportunity metadata.

Telugu/English resources are audited for key parity, and dates/numbers use `te-IN` or `en-IN` formatting. The mobile Lighthouse goal is 90+ for Performance and Accessibility; verify against a production preview on representative mobile network/device settings because dev-server and local-machine scores are not representative.

## Project map

```text
src/
  app/                 Providers, router, auth store, route guards
  components/
    layout/            Navbar, footer, mobile navigation, language toggle
    ui/                Reusable accessible controls and feedback
  features/             Home, opportunities, ITDA directory, support
  locales/              Telugu and English translation resources
  mocks/                Sample data and MSW handlers
  pages/                Home, auth, style guide, and shell pages
  services/             Axios API client
  test/                 Vitest setup and provider helpers
  styles/               Tailwind and global styles
e2e/                    Playwright browser checks
```

## Checks

- `npm run build`
- `npm run analyze-bundle`
- `npm test` — Vitest and React Testing Library checks.
- `npm run test:e2e` — Playwright browser checks (install Chromium with `npx playwright install chromium`).
- Open `/`, `/itdas`, `/itdas/paderu`, `/exams`, an opportunity detail page, and `/help`.
- Toggle తెలుగు / EN and reload; confirm language selection persists.
- Try opportunity search and filters; verify results and URL update, then test pagination and empty/error states.
- Confirm Apply links direct signed-out users to `/login`; submit the help form.
- Test keyboard focus and layout at 360px and 390px; there should be no horizontal overflow.
- Check tablet (768px and 1024px) and desktop (1280px+) layouts, including admin navigation.

## Deployment

Deploy `Frontend/` as the project root. Vercel uses `vercel.json` for SPA navigation and security headers. Netlify uses `public/_redirects` and `public/_headers`; the API must be hosted separately or proxied with an explicit backend rule.

Set these build-time variables in the host dashboard; never add credentials or private keys to `VITE_*` variables:

| Variable | Production value |
| --- | --- |
| `VITE_API_URL` | HTTPS backend URL ending in `/api` |
| `VITE_SOCKET_URL` | HTTPS/WSS Socket.IO backend URL, if enabled |
| `VITE_USE_MOCK_API` | `false` |
| `VITE_FIREBASE_*` | Public Firebase web-app configuration only, if push is enabled |

The supplied CSP permits HTTPS/WSS connections so a separately hosted API can be configured. Tighten `connect-src` to the exact API, Socket.IO, and Firebase origins used by the deployment. The `style-src 'unsafe-inline'` allowance is needed by existing React inline style properties; scripts do not allow inline execution.

### Screenshot checklist

- [ ] Public home and opportunity list at 360px, 390px, tablet, and desktop widths.
- [ ] Opportunity detail in Telugu and English, including social preview metadata.
- [ ] Signed-out login/register screens and any agreed OTP flow.
- [ ] Youth dashboard, profile, application form, and notification filters.
- [ ] Admin dashboard, create/manage notification, and application status controls.
- [ ] Keyboard focus, mobile navigation, install prompt, offline fallback, and low-bandwidth mode.
