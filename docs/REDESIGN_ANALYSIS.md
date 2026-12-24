# YUVATHA AP — Product, UX and Architecture Review

Date: 18 December 2026. Based on the current `new-branch-name` branch: `server/`, `Frontend/`, `client-student/`, `client-admin/`, `Backend/`, the README, and what we found while running and fixing the app.

---

## 1. Summary

The project already covers a lot. It has OTP login, role-scoped admin portals, a multi-level approval workflow, audit logs, Telugu and English, a PWA, private file storage, CSRF protection, two-factor login for senior admins, and automatic ITDA decisions. **The foundations are good.** The problems are mostly these:

1. **The project has too many copies of itself.** There are four frontends and two backends, and they have drifted apart.
2. **The frontend and the API don't agree on routes.** The demo works because of mock data, but the real app breaks on several admin pages.
3. **The UX lists data instead of guiding people.** Students see lists, not "what should I do next". Admins see tables, not a work queue with deadlines.
4. **Real-time features are thin.** Only notifications are pushed live. Dashboards, queues and application status need a page refresh.
5. **The visual design is generic.** The forest-and-saffron colours are a good start, but there is no real design system or identity yet.

Fix the foundation first (sections 3 and 4), then redesign (sections 5 to 7). If you redesign first, you'll be decorating pages that break against the real API.

---

## 2. Problems found in the current project

### 2.1 Architecture and code health

| # | Problem | Evidence | Impact |
|---|---|---|---|
| A1 | **4 frontends.** `Frontend/` (used by `npm run dev`), `client-student/` and `client-admin/` (used by Docker and CI builds), plus each one's own mocks and locales. | Root `package.json`: `dev` runs `Frontend` but `build` and `test` run `client-*`. `docker-compose.yml` builds `client-*`. | What you test locally is **not** what gets deployed. Every fix has to be made 2–3 times. |
| A2 | **2 backends.** `server/` (the real one) and `Backend/` (an older copy with its own seed and data). | Folder listing. `.dockerignore` excludes `Backend`. | Confusing, and someone could edit the wrong one. |
| A3 | **The frontend and API contracts don't match.** The Frontend admin pages call `/api/admin/applications`, `/api/admin/opportunities`, `/api/admin/master/itdas` and `/api/admin/master/mandals`. The server serves `/api/itda/applications`, `/api/state/applications`, `/api/super/itdas` and `/api/itda/locations/mandals`. `state/dashboard` returns 404. | Found while running against the real server. `server/src/routes/admin.js` has no `/admin/applications`. | Admin pages work only in mock mode. This is the biggest blocker to "fully functional". **Fixed on 18 Dec 2026:** about 25 missing routes were added (`server/src/routes/studentAccount.js`, `server/src/routes/adminWorkspace.js`) and checked against a real database. |
| A4 | **Mock data is maintained by hand** (`Frontend/src/mocks/handlers.js`, 1,457 lines) and drifts from the server. | Earlier we found wrong mock paths (`/admin/reports`, `/admin/audit-logs`) and wrongly shaped data (`{en,te}` objects that crashed React). | Mock mode hides bugs and real mode exposes them. |
| A5 | **There is no shared API schema.** Validation lives separately in express-validator on the server and zod in the client. | `server/src/validators`, `Frontend` zod schemas. | Field names and limits drift. For example, documents allow 5 MB on the profile but 2 MB on applications. |
| A6 | **Generic error messages.** Any status other than 401 or 429 shows "Please refresh the page or try again shortly." | `Frontend/src/services/apiErrors.js` | Users can't tell what went wrong (this is the upload bug you hit). |
| A7 | **Cron jobs run inside the API process** (scheme lifecycle, the 5-hour ITDA auto-decision). | `server/src/server.js` | Running two API instances means duplicate decisions and notifications. |
| A8 | **Two separate document systems.** There is a profile document locker (`YouthDocument`) and per-application `Document`, and they aren't linked. | Models folder. | Students upload the same Aadhaar or caste certificate again for every application. |
| A9 | **Test gaps.** `AdminLayout.test.jsx` is empty. Nothing tests the real API against the frontend's calls. | Vitest output. | Contract breaks (A3) aren't caught. |
| A10 | **Storage is a local folder** (`server/private-uploads`). The virus scanner is only a hook. | README "Upload and privacy controls". | This won't survive several servers or a disk failure, and production uploads stay blocked (503) until a scanner is plugged in. |

### 2.2 UX problems

- **Students start from a list, not a goal.** After profile completion, the dashboard should answer three questions: *What am I eligible for? What's due soon? What do I need to do now?*
- **The profile is long and done in one go.** Low-literacy, low-bandwidth users need short steps, autosave and a visible progress bar.
- **Application status is a word, not a journey.** Students need a delivery-tracking-style timeline: *Submitted → ITDA review → Verified → State decision*, with dates, who acted, and what to do if more information is needed.
- **Admins have no work queue.** ITDA staff need "my pending items, oldest first, with time left before the 5-hour auto-decision". Today the auto-decision is invisible to them.
- **Document review is clumsy.** Reviewers need to see the document and the student's details side by side, with one-key verify or reject and preset rejection reasons.
- **There is no assisted mode.** Many tribal youth don't have smartphones. Field staff and village secretariat volunteers need to register and apply *on behalf of* a youth, with consent recorded.
- **There is no grievance or help desk with tracking.** A help page exists, but there are no tickets and no SLA.
- **Dashboards are not actionable.** The charts show counts, but nothing links from a number to the filtered list behind it.

### 2.3 Visual and design problems

- The design is mostly Tailwind defaults with a few custom colours. One `components/ui/index.jsx` file (337 lines) is the whole component library.
- There is no defined type scale, spacing rhythm, elevation, motion or dark mode, even though `darkMode: 'class'` is configured.
- Student and admin screens share the same look, but they need different densities: big and friendly on mobile for students, compact data screens for admins.
- Nothing visual says "Andhra Pradesh tribal youth". It could be any portal.

---

## 3. What similar real-world products do well

This comes from my knowledge of these products, not from live browsing. Check the details before you copy any pattern exactly.

| Product | Pattern worth borrowing |
|---|---|
| **myScheme.gov.in** (Government of India) | Eligibility-first discovery: answer a few questions and see only the schemes you qualify for, with plain-language benefits and documents needed. |
| **National Scholarship Portal** | Multi-level verification (institute → district → state) with a visible status at each level, much like ITDA → State here. |
| **DigiLocker** | Upload or fetch a document once and reuse it everywhere, with a "verified" badge. This fixes A8. |
| **UMANG / AP Grama-Ward Sachivalayam services** | Assisted service delivery through a local office or volunteer, plus service request tracking numbers. |
| **National Career Service portal / Internshala / LinkedIn Jobs** | Opportunity cards with key facts (deadline, location, stipend), "saved", "recommended for you", and one-tap apply when the profile is complete. |
| **GOV.UK Design System** | "One thing per page" forms, task-list pages for long applications, and clear error summaries. These are strong patterns for low-literacy users. |
| **UX4G (India's government design system) and GIGW 3.0** | The Indian government's UI and accessibility guidelines. Following them helps with approval and audits for an official portal. |
| **Linear / Zendesk (for admins)** | Keyboard-driven queues, SLA timers, bulk actions, and saved filters. |

---

## 4. Recommended architecture

### 4.1 One frontend codebase
- Keep **one** app (`Frontend/` is the most complete) with role modules: `features/student`, `features/itda`, `features/state`, `features/super`, `features/public`.
- If you still need separate student and admin hostnames, build **two entry points from the same code** (a Vite multi-page build or a `VITE_APP_TARGET` flag). Don't keep separate copies.
- Retire `client-student/`, `client-admin/` and `Backend/` only after you check they hold nothing unique. Archive them on a branch first.

### 4.2 A contract-first API
- Write an **OpenAPI 3.1 spec** (`shared/openapi.yaml`) or **shared zod schemas** in `shared/`, used by both server validation and the client.
- Generate the typed API client and the **MSW mock handlers from the same schema**, so mocks can't drift (fixes A3 and A4).
- Add a contract test that calls every client endpoint against the real server in CI.
- Decide on admin URLs: either add a `/api/admin/*` facade that routes by role, or point the frontend at the existing `/api/itda`, `/api/state` and `/api/super` routes. Pick one and delete the other.

### 4.3 Real time
- Socket.io events beyond `notification:new`: `application:updated`, `queue:changed` (ITDA/State), `scheme:published`, `dashboard:stats`.
- On the client, a socket listener invalidates the matching TanStack Query keys, so screens update without polling.
- Use a Redis adapter for Socket.io if you run more than one API instance.

### 4.4 Background work
- Move cron jobs (auto-decision, scheme closing, reminders) to a **job queue** (BullMQ + Redis, or Agenda on MongoDB) with locking, so only one worker runs each job.
- Add a notification **outbox** collection: write the notification and the outbox row in one transaction, then a worker sends SMS, email and push with retries.

### 4.5 Files
- S3-compatible object storage (AWS S3, MinIO, or Cloudflare R2), short-lived signed URLs, and ClamAV scanning before a file is marked usable.
- **One document model**: a student's locker documents can be *attached* to applications, and an ITDA verification carries over between applications.
- One upload limit everywhere (5 MB), set in config.

### 4.6 Quality
- Use a TypeScript or JSDoc type check on shared code.
- Playwright end-to-end tests for each role's main journey, run against the real API with a seeded database.
- Track errors with Sentry or self-hosted GlitchTip. Use structured logs with request IDs, which you already have with winston.

---

## 5. Missing features, by priority

**P0: needed to be "fully functional"**
1. Fix every frontend-to-API mismatch (A3). The real backend must work on every page.
2. A single source of truth for the frontend (A1).
3. Real error messages for every 4xx response (A6).
4. A visible ITDA SLA countdown, and the auto-decision shown in the timeline as "Auto-decided by system".
5. Consistent upload limits and document reuse (A8).

**P1: the core experience**
6. Student "For you" home: eligible schemes, deadlines this week, pending actions.
7. A step-by-step profile wizard with autosave and offline drafts (IndexedDB).
8. An application timeline tracker with a reference number (for example `YUV-2026-000123`).
9. An ITDA work queue: filters, bulk verify, side-by-side document viewer, preset reasons, keyboard shortcuts.
10. Live dashboards with drill-down (click a number to open the list behind it).
11. A grievance and help-desk ticket system with SLA tracking and escalation.
12. A notification centre with categories, "mark all read", and per-channel preferences (already partly done).

**P2: differentiators**
13. **Assisted mode**: field staff register and apply on behalf of a youth, with OTP consent and an audit trail.
14. SMS/WhatsApp status updates and a missed-call or IVR status check in Telugu.
15. Telugu voice input and text-to-speech on forms, for low-literacy users.
16. A deadline calendar with reminders and an `.ics` export.
17. A public transparency dashboard: aggregate counts per ITDA, with no personal data.
18. Success stories and alumni (with consent), to build trust and motivation.
19. Downloadable, QR-verifiable eligibility and approval certificates (`EligibilityCertificate` already exists).
20. Camps and events: ITDA job fairs and registration camps with RSVPs.

---

## 6. Design direction: "Forest and Saffron"

**Personality:** warm, trustworthy, local, hopeful. Official but not bureaucratic.

- **Colour:** keep `forest` (primary) and `saffron` (accent). Add earth neutrals (clay `#B5653A`, sand `#F4EDE2`, charcoal `#1E2420`) and fixed status colours (info, success, warning, danger) checked for WCAG AA contrast. Add a dark mode from the same tokens.
- **Typography:** Noto Sans Telugu with Inter, or Mukta Malar / Anek Telugu for headings. Telugu needs about 1.6 line height and a slightly larger base size (17–18 px on mobile).
- **Motif:** a subtle *geometric line pattern* inspired by regional folk-art rhythm (dots, lines, leaves) in section headers and empty states. **Use abstract geometry, not copies of a specific community's sacred art**, and ideally review it with ITDA staff or community members.
- **Illustration:** friendly flat illustrations of young people studying, training and working in hill and forest settings for empty states and onboarding.
- **Student UI:** mobile-first, large cards, a bottom navigation bar (Home, Explore, Applications, Alerts, Me), one main action per screen, skeleton loaders, and a low-bandwidth mode (already present, so make it a first-class setting).
- **Admin UI:** a compact left sidebar, a command palette (Ctrl+K), dense tables with sticky headers, saved filters, side panels instead of page jumps, and charts that drill down.
- **Motion:** 150–250 ms ease-out transitions, respecting `prefers-reduced-motion`.
- **Components:** build on accessible primitives (Radix UI or Headless UI) in the shadcn/ui style, with tokens as CSS variables, documented on the existing `/styleguide` page.

---

## 7. Phased roadmap

| Phase | Goal | Done when |
|---|---|---|
| 0. Stabilise (1–2 weeks) | One frontend, contract fixed, errors visible | Every page works against the real API; e2e tests pass for 4 roles |
| 1. Design system (1–2 weeks) | Tokens, components, styleguide, dark mode | `/styleguide` shows every component in te/en and light/dark |
| 2. Student journey (2–3 weeks) | For-you home, profile wizard, timeline, document locker | A new user can register, complete a profile and apply in under 10 minutes on a 360 px phone |
| 3. Admin productivity (2–3 weeks) | ITDA queue with SLA, reviewer split view, State drill-down | An ITDA reviewer can clear 20 applications without mouse-heavy navigation |
| 4. Real time and reliability (1–2 weeks) | Socket events, job queue, outbox, object storage | Two API instances run without duplicate jobs; screens update live |
| 5. Differentiators (ongoing) | Assisted mode, grievances, SMS/WhatsApp, transparency | Feature by feature |

The step-by-step AI prompt for this plan is in [COPILOT_REDESIGN_PROMPT.md](./COPILOT_REDESIGN_PROMPT.md).
