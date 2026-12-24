# GitHub Copilot prompt: YUVATHA AP redesign

## How to use this file

1. Open the repo in VS Code with **Copilot Chat in Agent mode** (or Copilot Edits).
2. Paste **Part A (master context)** once at the start of a new chat.
3. Then paste **one phase at a time** from Part B. Don't paste every phase at once.
4. After each phase, run the checks in Part C. Commit only when they pass.
5. Optional: copy Part A's "Non-negotiable rules" into `.github/copilot-instructions.md` so Copilot follows them in every chat.

Background and reasons for each change are in [REDESIGN_ANALYSIS.md](./REDESIGN_ANALYSIS.md).

---

## Part A: Master context (paste once)

```text
Act as a professional UI/UX designer and senior full-stack developer. I want you to design and develop a modern, attractive, fully functional, real-time website that looks and works like a real-world production application, not just a demo project.

You are improving an EXISTING production-bound codebase. Do not rewrite it from scratch. Make incremental, reviewable changes that keep every current feature working.

PRODUCT
- YUVATHA AP: a government opportunity and scheme portal for tribal youth (18–30) in Andhra Pradesh ITDA (Integrated Tribal Development Agency) areas.
- Users: students/youth (mostly on low-end Android phones, slow networks, Telugu-first, some low literacy), ITDA Admins (verify documents and applications for their ITDA), State Admins (final approve/reject, reports), Super Admins (accounts, masters, schemes, audit).
- Workflow (enforced by server/src/services/applicationWorkflow.js, keep it):
  submitted -> under_itda_review -> itda_verified | itda_rejected | more_info_needed
  itda_verified -> state_approved | state_rejected
  more_info_needed -> submitted
  If ITDA does not act within ITDA_AUTO_DECISION_HOURS (default 5), server/src/services/itdaAutoDecision.js forwards (all docs verified) or sets more_info_needed.

REPO LAYOUT (read before changing anything)
- server/: Express 5 + Mongoose API (the real backend). Routes in server/src/routes, models in server/src/models, services in server/src/services. Response envelope { success, message, data }. JWT access tokens + httpOnly refresh cookies, CSRF via GET /api/security/csrf-token and X-CSRF-Token header. Socket.io in server/src/socket.js (rooms user:<id>, role:<role>).
- Frontend/: the unified React 18 + Vite + Tailwind client used by `npm run dev` (port 5173, proxies /api to :5000). TanStack Query, Zustand (src/app/store.js), react-hook-form + zod, react-i18next (Telugu default, English toggle; src/locales/te.json and en.json), MSW mocks (src/mocks/handlers.js, enabled by VITE_USE_MOCK_API), lucide-react, recharts, PWA.
- client-student/ and client-admin/: older split clients still used by Docker/CI builds. Backend/: an older backend copy. Do not edit these unless a phase says so.
- README.md documents every API route. Treat it as the current contract.

NON-NEGOTIABLE RULES
1. Do not break existing behaviour. Before changing an API route or response shape, search for every caller (Frontend, client-*, tests) and update them in the same change. Prefer adding over renaming. If you must rename, keep the old route as a deprecated alias for one phase.
2. Keep all existing tests passing: `npm test -w server` (node:test + jest) and `npm --prefix Frontend test` (vitest). Add tests for new behaviour.
3. Security stays as it is or gets stronger: never weaken auth, RBAC scope checks, CSRF, rate limits, MFA (ADMIN_MFA_DISABLED must stay dev/test only), file signature checks, or Aadhaar masking. Never log secrets or full mobile numbers. Never put secrets in frontend code.
4. Every user-visible string goes through i18n, in both te.json and en.json. Telugu is the default language.
5. Mobile-first at 360 px for student screens. Touch targets of at least 44 px. WCAG 2.2 AA: semantic HTML, labels, visible focus, contrast, keyboard navigation, prefers-reduced-motion. Follow GIGW 3.0 / UX4G accessibility guidance.
6. Every data view has loading (skeleton), empty, and error states. Show the server's message for 4xx errors (see Frontend/src/services/apiErrors.js and documentErrorMessage in ProfilePage.jsx); use the generic message only for network errors and 5xx.
7. Mock handlers must match the real API exactly (same paths, same response shapes, localized strings already resolved). When you add or change an endpoint, update the mock in the same change.
8. Small steps: at most about 10 files per step. After each step, list the files changed, what to test manually, and any follow-up. Ask me before deleting folders, changing the database schema in a way that needs migration, or adding a paid service.
9. Code style: ESM, Prettier (single quotes, no semicolons, width 100), ESLint config at the repo root. No new dependency without saying why; prefer what is already installed.

DESIGN LANGUAGE "Forest and Saffron"
- Tokens as CSS variables in Frontend/src/styles/global.css, mapped in tailwind.config.js:
  primary forest (#146c43 base, existing forest scale), accent saffron (existing scale), earth neutrals clay #B5653A, sand #F4EDE2, charcoal #1E2420, plus semantic info/success/warning/danger. Light and dark themes (darkMode: 'class').
- Type: Noto Sans Telugu + Inter for body; 17–18 px base on mobile, line-height about 1.6 for Telugu. A defined scale (xs to 4xl).
- Spacing on a 4 px grid, radii 8/12/20, three elevation levels, motion 150–250 ms ease-out.
- Identity: a subtle abstract geometric line/dot/leaf pattern (not copied sacred art) for headers and empty states; warm, hopeful illustrations.
- Student UI: big friendly cards, bottom nav (Home, Explore, Applications, Alerts, Me), one main action per screen.
- Admin UI: compact collapsible sidebar, command palette (Ctrl+K), dense tables with sticky headers, side panels instead of page jumps, saved filters, charts that drill down to filtered lists.
- Accessible primitives (Radix UI or Headless UI) in a shadcn/ui style; showcase every component on the existing /styleguide page.

Confirm you understood by summarising the plan in 10 bullets and listing any files you need to read first. Do not write code yet.
```

---

## Part B: Phases (paste one at a time)

### Phase 0.1: Audit the API contract (no code changes)
```text
Phase 0.1. Produce docs/API_CONTRACT_AUDIT.md: a table of every HTTP call made by Frontend/src (search the api.js files and any axios usage) with method, path, the file that calls it, and whether a matching route exists in server/src/routes (consider the mount prefixes in server/src/app.js). Mark each MATCH, MISSING_ON_SERVER, or SHAPE_MISMATCH (compare the fields the component reads with what the route returns). Also list server routes that no client uses. Known mismatches to confirm: /api/admin/applications, /api/admin/opportunities, /api/admin/master/itdas, /api/admin/master/mandals, state dashboard. Do not change code in this step.
```

### Phase 0.2: Fix the contract
```text
Phase 0.2. Using docs/API_CONTRACT_AUDIT.md, make every Frontend page work against the real server. For each MISSING_ON_SERVER item, choose the option with the smaller blast radius and explain your choice: (a) point the frontend at the existing role route (/api/itda/*, /api/state/*, /api/super/*), choosing by the signed-in role, or (b) add a thin server route that reuses existing services and the same scope checks. Never widen a role's data scope. Update the matching MSW handlers so mock and real responses have identical shapes. Add a server test for every new route (including a 403 for the wrong role) and a vitest test for every changed client function. Finish with a checklist of pages I should open as each role.
```

### Phase 0.3: Errors and upload consistency
```text
Phase 0.3. (1) Centralise error display: extend Frontend/src/services/apiErrors.js so every 4xx shows the server message (translated where a key exists), 5xx and network errors show the generic message, and 422/400 validation errors map to form fields in react-hook-form. Replace one-off handlers like documentErrorMessage with the shared helper. (2) Make the document upload limit one config value (UPLOAD_MAX_BYTES, default 5 MB) used by both server/src/routes/youth.js and the studentPortal multer uploads, and show it in the UI from one constant. Update the README upload section. Add tests.
```

### Phase 0.4: One frontend (plan first)
```text
Phase 0.4. Compare client-student/src and client-admin/src with Frontend/src. Write docs/FRONTEND_CONSOLIDATION.md listing anything that exists only in client-* (components, routes, tests, env vars, Dockerfile needs). Propose how to build the separate student and admin deployments from Frontend/ alone (a Vite multi-entry build or a VITE_APP_TARGET flag), including the Dockerfile and docker-compose.yml and root package.json script changes. Do not delete anything; wait for my approval, then implement the build change only.
```

### Phase 1: Design system
```text
Phase 1. Build the design system in Frontend/:
- Define tokens as CSS variables (light + dark) in src/styles/global.css; map them in tailwind.config.js. Keep existing class names working (forest-*, saffron-*, ink, muted, canvas) as aliases.
- Split src/components/ui/index.jsx into one file per component under src/components/ui/ and keep index.jsx re-exporting them, so existing imports still work.
- Components: Button (variants, sizes, loading), IconButton, Input, Textarea, Select, Combobox (searchable, for long location lists), Checkbox, Radio, Switch, DatePicker, FileDrop (shows the limit and allowed types, progress, error), Card, StatCard (clickable for drill-down), Badge/StatusPill (one colour per workflow status), Tabs, Dialog, Drawer/SidePanel, Toast, Tooltip, Skeleton, EmptyState (with illustration slot), ErrorState (retry), Pagination, DataTable (sorting, sticky header, row selection, responsive card view below md), Timeline, Stepper, ProgressBar, Avatar, CommandPalette, ThemeToggle.
- All accessible (keyboard, aria, focus ring), all i18n-ready, all respect prefers-reduced-motion.
- Show every component, in both languages and both themes, on /styleguide.
- Add vitest + Testing Library tests for keyboard and aria behaviour of Dialog, Combobox, DataTable, FileDrop.
Do not restyle feature pages yet.
```

### Phase 2.1: Student shell and "For you" home
```text
Phase 2.1. Redesign the student shell and dashboard (Frontend/src/components/layout/*, src/features/youth/DashboardPage.jsx) with the new components:
- Mobile bottom nav (Home, Explore, Applications, Alerts, Me) with unread badge; desktop top nav.
- Home sections: greeting + profile completion ring with "continue" action; "Action needed" (more_info_needed applications, missing documents); "Eligible for you" (use src/features/youth/matching.js and existing eligibility data); "Closing this week" deadlines; recent notifications.
- Every section has skeleton, empty, and error states. Low-bandwidth mode (src/hooks/useLowBandwidth.js) hides images and charts.
Keep all existing routes and data calls; only change presentation unless an API is missing (then tell me).
```

### Phase 2.2: Profile wizard
```text
Phase 2.2. Turn src/features/youth/ProfilePage.jsx into a step-by-step wizard (Personal, Location, Education, Interests, Documents, Review) using Stepper. Rules: one topic per step; autosave each step to the existing profile PATCH endpoint; keep an offline draft in IndexedDB (or localStorage if small) and sync when online; show a progress bar; validate per step with zod; show an error summary at the top linked to fields (GOV.UK pattern). The Documents step uses the existing /api/youth/documents routes and the FileDrop component. Keep existing tests passing and update them for the new flow.
```

### Phase 2.3: Application tracker and document reuse
```text
Phase 2.3. (1) Application detail: show a vertical Timeline from statusHistory (status, date, actor role, remark), with automatic decisions labelled "Decided automatically by the system" (look for remarks or audit actions from itdaAutoDecision.js). Add a human-readable reference number if the model lacks one (propose the schema change first). For more_info_needed, show exactly what is needed and a re-upload action. (2) Document reuse: when applying, let the student attach a document from their profile locker (YouthDocument) instead of uploading again. Propose the server change (copy or reference the stored file, then create the application Document), keep file checks and ownership checks, and add tests.
```

### Phase 3.1: ITDA work queue
```text
Phase 3.1. Build the ITDA Admin work queue on top of /api/itda/applications:
- Default view: pending items (submitted, under_itda_review) oldest first, with an SLA countdown to the auto-decision (use ITDA_AUTO_DECISION_HOURS; expose it to the client through a small config endpoint if needed). Colours: green over 2 h left, amber under 2 h, red under 30 min.
- Filters (status, mandal, village, scheme, search), saved filters in localStorage, DataTable with row selection.
- Review split view: document viewer (PDF and image, zoom, rotate) on the left, student and application details on the right; Verify / Reject (with preset reasons + free text) per document; Forward / Request info / Reject per application using the existing routes. Keyboard shortcuts: J/K next/previous, V verify, R reject, F forward, ? help.
- Bulk verify only where every rule allows it; never bypass server checks.
Add tests for the countdown calculation and the keyboard handlers.
```

### Phase 3.2: State and Super Admin dashboards
```text
Phase 3.2. Redesign State Admin and Super Admin dashboards with StatCards and recharts:
- An application funnel (submitted → ITDA verified → state approved), district and ITDA comparison, monthly trend, SLA breaches (auto-decided count).
- Every number and chart segment drills down to the filtered list (put the filters in the URL query so links are shareable).
- Date range picker wired to the existing from/to parameters of /api/reports.
- Export buttons using the existing CSV/XLSX/PDF endpoints.
- Super Admin: a settings page to view (and, if I approve a server change, edit) ITDA_AUTO_DECISION_HOURS, with an audit log entry.
Use the dataviz rules: accessible colours, labelled axes, tooltips, and a table fallback for screen readers.
```

### Phase 4: Real time
```text
Phase 4. Extend real time without polling:
- Server: emit `application:updated` to user:<studentId> and to the reviewing ITDA/State room on every transition (hook into transitionApplication in applicationWorkflow.js, not into each route); emit `queue:changed` to the ITDA room when an application enters or leaves its queue; emit `scheme:published` to students. Check room membership against the same scope rules as the REST routes.
- Client: one socket hook that maps events to TanStack Query invalidations (applications list/detail, queue, dashboard stats, notifications). Show a small "Updated just now" indicator. Reconnect with backoff and refetch on reconnect.
- Tests: a server test that a transition emits to the correct rooms only; a client test that an event invalidates the right query keys.
```

### Phase 5: Reliability (plan first, then implement on approval)
```text
Phase 5. Write docs/RELIABILITY_PLAN.md, then implement only the parts I approve:
- Move node-cron jobs (scheme lifecycle, ITDA auto-decision) to a locked job runner (Agenda on MongoDB is preferred because it needs no new infrastructure) so several API instances never run a job twice.
- A notification outbox (write in the same transaction as the notification; a worker sends SMS, email and push with retries and idempotency).
- An object storage adapter (S3-compatible) behind the existing privateFiles.js interface, with the local disk kept for development, plus a ClamAV scanner adapter for configureVirusScanner.
- Socket.io Redis adapter, optional, behind an env flag.
```

### Phase 6: Differentiating features (one at a time)
```text
Phase 6.<n>. Implement <feature> end to end (model, routes with RBAC, audit log, notifications, mocks, UI, i18n, tests). Propose the data model and screens first and wait for my approval. Features:
1. Grievance / help-desk tickets with categories, SLA, escalation ITDA → State, and student-visible status.
2. Assisted mode: an ITDA field user registers or applies for a youth after OTP consent from the youth's phone; every action is marked "assisted by <staff>" in audit and history.
3. A deadline calendar with reminders and .ics export.
4. A public transparency dashboard (aggregates per ITDA only, no personal data, cached).
5. QR-verifiable eligibility and approval certificates using the existing EligibilityCertificate model.
6. Camps and events (job fairs and registration camps) with RSVPs and reminders.
7. Telugu text-to-speech "read this aloud" on scheme details and form help (Web Speech API, progressive enhancement).
```

---

## Part C: Checks after every phase

Run these from the repository root:

```sh
npm test -w server
npm --prefix Frontend test
npm run lint
npm --prefix Frontend run build
```

Then, manually:

- Start `npm run dev` with the **real backend** (`VITE_USE_MOCK_API` off) and open every page for each role: student, ITDA Admin, State Admin, Super Admin.
- Repeat in mock mode. It must look and behave the same.
- Check at 360 px width, in Telugu and English, and in light and dark mode.
- Use the keyboard only on one main flow per role.
- Run Lighthouse on the student home. Aim for 90 or more on performance and accessibility on mobile.

Tip: if Copilot proposes deleting folders, changing auth or security code, or changing the database schema, stop and review that step yourself before you accept it.
