# YUVATHA AP – MERN Frontend Master Prompt (Phase-wise)

How to use: paste the GLOBAL CONTEXT into your AI IDE first (Antigravity / Cursor / Copilot). Then give one phase at a time. Run and test each phase before moving to the next.

---

## GLOBAL CONTEXT (paste once, first)

```
You are a senior React frontend engineer. Build the frontend of "YUVATHA AP – Tribal Youth Opportunity Portal".

PRODUCT
- Tagline: "Every Tribal Youth. Every Opportunity. One Platform."
- Audience: tribal youth aged 18–30 in Andhra Pradesh ITDA areas (Paderu, Parvathipuram, Seethampeta, Rampachodavaram, Chintur, K.R. Puram, Srisailam, Nellore, etc. – list must come from the API, never hardcode).
- Core idea: youth register once (ITDA, mandal, village, age, qualification, interests). Admins post trainings, coaching (Group 1/2/3/4, UPSC, APPSC, SSC, Banking), skill courses (AI/ML, Python, Java, MERN), jobs, apprenticeships, job fairs. Matching notifications are delivered only to eligible youth, in real time.

TECH STACK
- React 18 + Vite, JavaScript (or TypeScript if I say so), Tailwind CSS
- React Router v6, Axios, TanStack Query (server state), Zustand or Context (auth/UI state)
- React Hook Form + Zod (validation)
- Socket.io-client (real-time notifications)
- react-i18next (Telugu + English, Telugu default toggle)
- vite-plugin-pwa (installable, offline shell)
- Firebase Cloud Messaging (web push) – wire up later in its phase
- Recharts (admin charts), lucide-react (icons)

NON-NEGOTIABLE RULES
1. MOBILE-FIRST. Most users are on low-end Android phones with slow networks. Design at 360px first, then scale up. Touch targets >= 44px. Lazy-load routes, compress images, skeleton loaders everywhere.
2. Every visible string goes through i18n (te/en). No hardcoded text. Use a Telugu-friendly font (Noto Sans Telugu) with proper line-height.
3. Accessibility: semantic HTML, labels, focus states, color contrast AA, keyboard navigable.
4. Every API call has loading, empty, and error states. Show friendly Telugu/English error messages.
5. Folder structure (feature-based):
   src/
     app/ (router, providers, store)
     components/ui/ (Button, Input, Select, Modal, Badge, Card, Skeleton, Toast, Pagination)
     components/layout/ (Navbar, Footer, Sidebar, MobileBottomNav)
     features/ (auth, youth, itda, trainings, jobs, exams, notifications, applications, admin)
     hooks/  services/ (axios instance + per-feature api files)  utils/  locales/  assets/
6. Never put secrets in the frontend. All config via import.meta.env (VITE_API_URL, VITE_SOCKET_URL, VITE_FIREBASE_*).
7. Use a clean design system: primary green (tribal/forest feel) + warm accent (saffron/orange), rounded cards, generous spacing. Build reusable components first.
8. Aadhaar and caste/ST certificate fields are sensitive: show a privacy note, never store in localStorage, never log them, mask on display.
9. Write clean, commented, reusable code. After each phase, give: files created, how to run, and what to test.

Confirm you understood, then wait for Phase 1.
```

---

## PHASE 1 – Setup, Design System, Layout

```
PHASE 1: Project foundation.

1. Scaffold React + Vite + Tailwind with the folder structure above. Install all listed libraries.
2. Configure Tailwind theme: colors, Noto Sans Telugu + Inter fonts, container sizes, dark-mode ready.
3. Set up react-i18next with locales/te.json and locales/en.json, plus a LanguageToggle (తెలుగు | EN) saved in localStorage.
4. Build reusable UI components in components/ui: Button (variants/sizes/loading), Input, PasswordInput, Select, MultiSelect, Textarea, Checkbox, RadioGroup, DatePicker, Modal, Drawer, Badge, Card, Tabs, Skeleton, Toast, EmptyState, ErrorState, Pagination, ConfirmDialog.
5. Build layout: responsive Navbar (logo "YUVATHA AP", links, language toggle, login/register or profile menu, notification bell with unread count), Footer (Tribal Welfare Dept links, help, contact), and a MobileBottomNav (Home, Opportunities, Notifications, Dashboard, Profile).
6. Set up React Router with lazy-loaded routes, a ProtectedRoute (role-based: youth / itda_admin / state_admin), a 404 page, and an error boundary.
7. Create services/axios.js with baseURL, JWT attach, refresh-token handling, and global error interceptor.
8. Create a /styleguide route showing all components.

Deliver: working app shell running on npm run dev.
```

## PHASE 2 – Public Pages (Home & Discovery)

```
PHASE 2: Public pages (no login needed).

1. Home page: hero ("Every Tribal Youth. Every Opportunity. One Platform." + Register / Login CTAs), live stats strip (registered youth, active trainings, ITDAs covered – from API), "How it works" in 3 steps, latest opportunities carousel, category tiles (Group 1-4, UPSC/APPSC, Banking, Skill Development, Jobs, Apprenticeships, Job Fairs, Sports & Leadership), ITDA map/grid section, FAQ, final CTA.
2. ITDA Directory page: grid of all ITDAs with search, ITDA detail page (about, mandals list, active trainings, contact officer).
3. Training Programs list page: filter sidebar/drawer (ITDA, category, qualification, mode online/offline, last date, status), search, sort, pagination, URL-synced filters.
4. Training detail page: title, ITDA, eligibility (age/qualification), location, dates, seats, description, documents (PDF download), Apply button (redirect to login if not authenticated), share button (WhatsApp share link).
5. Reuse the same list/detail pattern for: Job Notifications, Competitive Exams, Skill Development, Apprenticeships & Job Fairs (generic OpportunityCard + OpportunityFilters + OpportunityDetail components driven by a "type" prop).
6. Help & Support page: FAQ accordion + contact form.
7. Use mock data via a services layer with MSW (or JSON server) so it works before backend is ready; swap to real API by changing one env flag.
```

## PHASE 3 – Auth & Youth Registration

```
PHASE 3: Authentication and registration.

1. Multi-step Registration wizard with progress bar and per-step validation (React Hook Form + Zod), draft saved in sessionStorage (EXCLUDE Aadhaar/certificate numbers from storage):
   Step 1 Basic: Full name, DOB (auto-calc age, block if not 18–30 with a friendly message), gender, mobile, email.
   Step 2 Location: District -> ITDA -> Mandal -> Village (cascading dropdowns from API).
   Step 3 Education & Skills: qualification, specialization, skills (tags), experience.
   Step 4 Interests: training categories, job types, competitive exams (multi-select chips).
   Step 5 Documents (optional): ST certificate number/upload, Aadhaar (optional, masked, with privacy notice and consent checkbox).
   Step 6 Notification preferences: channels (Dashboard, SMS, WhatsApp, Email, Push), language preference, consent checkboxes.
   Step 7 Review & Submit.
2. OTP verification screen for mobile (6-digit input, auto-focus, resend timer, auto-read via WebOTP API if supported).
3. Login: mobile + OTP, plus optional password login. Forgot/reset flow.
4. Auth store: access token in memory, refresh via httpOnly cookie, auto-logout, session-expired modal.
5. Separate Admin Login page (/admin/login) for state admin and ITDA admin.
6. Role-based redirects after login.
```

## PHASE 4 – Youth Dashboard

```
PHASE 4: Logged-in youth experience.

1. My Dashboard: profile completeness meter, "Recommended for you" opportunities (matched by ITDA, age, qualification, interests), upcoming deadlines, application status summary, unread notifications.
2. My Profile: view/edit all registration data, change ITDA/mandal, update interests, manage notification preferences, change language, delete account request.
3. My Applications: table/cards with status badges (Applied, Under Review, Shortlisted, Selected, Rejected), timeline view per application, withdraw option, download acknowledgement PDF.
4. Apply flow: eligibility pre-check (shows clearly why not eligible), confirmation modal, uploads, success screen.
5. Saved/Bookmarked opportunities.
6. Resume Builder (basic): form -> live preview -> download PDF.
7. AI Eligibility Checker widget (UI only now): "Am I eligible?" input -> calls /api/ai/eligibility, shows result.
```

## PHASE 5 – Real-time Notifications

```
PHASE 5: Notification system (the most important feature).

1. Socket.io client provider: connects after login, joins room by userId, auto-reconnect with backoff, connection-status indicator.
2. Notification bell in Navbar: live unread count, dropdown with latest 5, "View all".
3. My Notifications page: tabs (All, Trainings, Jobs, Exams, Alerts), mark read/unread, mark all read, delete, infinite scroll or pagination, filter by ITDA/date, deep-link to the opportunity.
4. Toast popup for new real-time notification with sound toggle.
5. Firebase Cloud Messaging: permission prompt UI (explain the benefit first, then ask), service worker (firebase-messaging-sw.js), token registration to backend, foreground + background handling.
6. Notification card design: "New" badge, title, ITDA, eligibility chips (18–30, Degree), last date countdown, Apply CTA.
7. Preferences screen: toggle channels (dashboard/SMS/WhatsApp/email/push) and categories of interest.
8. Offline handling: cache last 50 notifications; show them when offline.
```

## PHASE 6 – Admin Panel (State Admin + ITDA Admin)

```
PHASE 6: Admin dashboard (separate layout, sidebar navigation, responsive).

Roles: state_admin sees all ITDAs; itda_admin sees ONLY their ITDA (enforce in UI by hiding other-ITDA options, and backend enforces too).

1. Overview: KPI cards (registered youth, ITDA-wise counts, active trainings, applications, notifications sent) + Recharts (ITDA-wise registrations, age distribution, qualification split, applications funnel, monthly trend).
2. Youth Management: searchable/filterable data table (ITDA, mandal, age, qualification, gender), view profile drawer, export CSV/Excel.
3. Create Notification/Training (multi-step form): title, type, description, PDF upload, dates, seats, and the ELIGIBILITY TARGETING builder: ITDA(s), mandal(s), age range slider (18–30), qualification(s), interests, gender (optional). Show a LIVE "Estimated recipients: N youth" counter as filters change. Channel checkboxes (Dashboard/SMS/WhatsApp/Email/Push), schedule now or later, preview, confirm and send.
4. Manage Trainings/Notifications: list, edit, close, duplicate, delete, view delivery report (sent/delivered/failed per channel from notificationLogs).
5. Applications Management: per-training applicant table, bulk Shortlist/Select/Reject, status change with remarks, notify applicants of status change.
6. Reports: ITDA-wise employment/training statistics, downloadable PDF/Excel.
7. ITDA & Mandal master management (state admin only), Admin user management (create ITDA officers, activate/deactivate).
8. Audit log viewer.
```

## PHASE 7 – PWA, Performance, i18n Polish

```
PHASE 7: Mobile and performance hardening.

1. PWA: manifest, icons, installable prompt ("Add to Home Screen" banner), service worker caching (app shell + API stale-while-revalidate), offline fallback page.
2. Performance: route-level code splitting, image lazy-loading + WebP, bundle analysis, Lighthouse target >= 90 on mobile, reduce JS for the public pages.
3. Low-bandwidth mode: reduce images/animations toggle.
4. Complete Telugu translation audit: find missing keys, check text overflow in Telugu, number/date formatting (en-IN).
5. Voice search (Web Speech API, te-IN): mic button in search bar to search opportunities by speaking Telugu, with graceful fallback.
6. Accessibility audit and fixes.
7. SEO basics: meta tags, Open Graph for sharing opportunities on WhatsApp.
```

## PHASE 8 – Integration, Testing, Deployment

```
PHASE 8: Finalize.

1. Replace all mock services with real API calls (env flag), align request/response shapes with the backend, centralize API error codes.
2. Tests: Vitest + React Testing Library for registration validation, eligibility pre-check, notification list; Playwright for the main flows (register -> OTP -> dashboard -> apply; admin create notification -> youth receives it).
3. Security pass: sanitize rendered HTML, no sensitive data in storage/logs, CSP-friendly, protected routes verified.
4. Deployment: Vercel/Netlify config, env setup, _redirects for SPA routing, README with setup steps, folder map, and a screenshot checklist.
5. Final QA checklist for mobile (360px, 390px), tablet, desktop.
```

---

## Tips

- Do not give all phases in one prompt; quality drops. Go phase by phase.
- Phase 5 real-time needs the backend Socket.io rooms (userId, ITDA) ready. Keep it in sync with your backend master prompt.
- ITDA list and mandals must come from the API/Admin Panel. Verify the official list with the Tribal Welfare Department.
o
