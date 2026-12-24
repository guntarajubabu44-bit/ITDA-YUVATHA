# YUVATHA AP – MERN Backend Master Prompt (Phase-wise)

Paste the **Master Context** first in your AI IDE, then feed one phase at a time. Wait for each phase to run and be tested before moving to the next.

---

## MASTER CONTEXT (paste this first, once)

```
You are a senior MERN backend architect. Build the backend for "YUVATHA AP – Tribal Youth Opportunity Portal".

GOAL
Tribal youth aged 18–30 in Andhra Pradesh ITDA areas register once. Whenever an ITDA/State admin publishes a training, coaching, job, or exam notification, ONLY eligible youth (matched by ITDA, age, qualification, interests) receive it, in real time, on web and mobile.

TECH STACK
Node.js (LTS), Express.js, MongoDB Atlas + Mongoose, JWT (access + refresh), Socket.io, Firebase Cloud Messaging (push), SMS provider (MSG91/Twilio abstraction), Email (Nodemailer), WhatsApp Business API (abstraction), BullMQ + Redis for queues, Multer + Cloudinary/S3 for PDFs, Zod/Joi validation, Helmet, CORS, rate-limit, Winston logging, Jest + Supertest, Swagger docs.

ARCHITECTURE RULES
- MVC + service layer: routes → controllers → services → models. No business logic in controllers.
- Folder structure: src/{config,models,controllers,services,routes,middlewares,validators,queues,sockets,utils,jobs,seeders,tests}
- Centralized error handler, async wrapper, consistent response format { success, message, data, errors }.
- ES modules, environment config via .env with .env.example, no hardcoded secrets.
- Pagination, filtering, sorting on all list APIs.
- API versioned under /api/v1.
- Mobile-friendly: lightweight JSON, device-token registration, FCM support, CORS for web + mobile app.

ROLES
1. youth  2. itda_admin (scoped to ONE ITDA only)  3. state_admin  4. super_admin

SECURITY
- Hash passwords (bcrypt), OTP via mobile with expiry + attempt limits.
- Aadhaar is optional; if stored, encrypt at rest and never return in API responses.
- ITDA admins must never read/write data outside their ITDA (enforce in middleware + queries).
- Audit log for all admin actions.

WORKING STYLE
After each phase: list files created, how to run, sample curl/Postman requests, and tests. Do not move to the next phase until I say "next phase".
```

---

## PHASE 1: Project setup and foundation

```
Phase 1: Initialize the project.
- Create folder structure, package.json, scripts (dev, start, test, seed).
- Setup Express app, MongoDB connection with retry, env validation, Winston logger, Helmet, CORS, rate limiter, global error handler, 404 handler.
- Health check route GET /api/v1/health.
- Create .env.example with all variables (Mongo, JWT secrets, Redis, FCM, SMS, SMTP, Cloudinary).
- Add ESLint + Prettier.
Deliver: running server + health check verified.
```

## PHASE 2: Master data (ITDA / District / Mandal / Village)

```
Phase 2: Location master data.
Models: District, Itda, Mandal, Village with proper references (Village → Mandal → Itda → District).
- CRUD APIs (super_admin/state_admin write, public read for registration dropdowns).
- Cascading dropdown APIs: GET /itdas, /itdas/:id/mandals, /mandals/:id/villages.
- Seeder with starter ITDAs: Paderu, Parvathipuram, Seethampeta, Rampachodavaram, Chintur, K.R. Puram, Srisailam, Nellore. Mark mandal/village mapping as editable since it must be verified with the Tribal Welfare Department.
- Indexes on name and parent references.
```

## PHASE 3: Authentication and user registration

```
Phase 3: Auth and youth registration.
User model: fullName, dob, age (computed), gender, mobile (unique), email, password/OTP-login, caste/stCertificate {number, verified}, aadhaar (optional, encrypted, select:false), itda, district, mandal, village, educationQualification (enum), interestedTrainings[], interestedJobs/exams[], skills[], experience, deviceTokens[], notificationPreferences {web, sms, whatsapp, email, push}, language (te/en), role, isActive, isVerified.
- Registration with age validation 18–30 (calculated from DOB, server-side).
- Mobile OTP send/verify (hashed OTP, 5 min expiry, max attempts, resend cooldown).
- Login, refresh token rotation, logout, forgot/reset flow.
- Profile APIs: GET/PUT /me, update notification preferences, register/remove FCM device token.
- Auth + role + ITDA-scope middlewares.
- Tests for age rule, OTP, and role guards.
```

## PHASE 4: Admin and role management

```
Phase 4: Admin system.
- Super admin seeder.
- Create/disable ITDA admins and officers (state_admin/super_admin only), each bound to one itdaId.
- ITDA-scope middleware injecting itda filter automatically.
- Admin APIs: list youth (filters: ITDA, mandal, age, qualification, gender), view youth, registered count per ITDA, export CSV/Excel.
- AuditLog model + middleware logging who did what, when.
```

## PHASE 5: Training, jobs, and exam content

```
Phase 5: Opportunities module.
Model Opportunity (type: training | coaching | job | exam | apprenticeship | internship | jobfair | skill_course):
title (te/en), description, category (Group1-4, UPSC, APPSC, SSC, Banking, AI/ML, Python, Java, MERN, Computer, Electrical, Mechanical, Sports, Dance, Leadership, English), itda (or "all"), location, eligibility {minAge, maxAge, qualifications[], gender, interests[]}, startDate, lastDate, applyLink, attachments[] (PDF), status (draft/published/closed), createdBy.
- CRUD with role + ITDA scope, PDF upload, auto-close after lastDate (cron job).
- Public/youth listing APIs with filters, search, and "recommended for me" endpoint based on profile.
```

## PHASE 6: Eligibility matching engine

```
Phase 6: Eligibility matching service.
- Build a reusable service getEligibleYouth(opportunity) that queries registered, active youth by: ITDA match (or all), age range (computed from DOB at current date), qualification, gender, interests.
- Use MongoDB aggregation/indexes so it scales to lakhs of users; process in batches/cursors.
- Preview API for admin: "how many youth will receive this?" before publishing.
- Unit tests with edge cases (age 17, 18, 30, 31; different ITDA; no qualification match).
```

## PHASE 7: Notification system (core feature)

```
Phase 7: Multi-channel notifications.
Models: Notification (per user, in-app), NotificationLog (opportunityId, userId, channel, status: queued/sent/failed/delivered/read, error, timestamps).
- On publish: matching service → create in-app notifications → enqueue jobs in BullMQ per channel (push, sms, email, whatsapp) respecting each user's preferences.
- Channel providers behind a common interface (sendPush, sendSms, sendEmail, sendWhatsapp) so providers can be swapped.
- Retry with exponential backoff, dead-letter handling, dedupe (never send twice to the same user for the same opportunity).
- Youth APIs: GET /notifications, unread count, mark read/all read.
- Admin APIs: delivery report per notification (sent/failed/read counts), resend failed.
- Scheduled reminders: 3 days and 1 day before lastDate.
```

## PHASE 8: Real-time and mobile support

```
Phase 8: Real-time.
- Socket.io with JWT handshake auth; rooms per user, per ITDA, and per role.
- Emit "notification:new" to eligible online users instantly on publish; emit live counters to admin dashboards.
- FCM push for offline/mobile users, device token cleanup on invalid tokens.
- Confirm all APIs are mobile-ready (compact payloads, pagination, ETag/caching where useful) and document how a React Native/PWA client connects.
```

## PHASE 9: Applications and tracking

```
Phase 9: Applications.
Model Application: user, opportunity, status (applied/shortlisted/selected/rejected/withdrawn), remarks, statusHistory[].
- Youth: apply (duplicate prevention + eligibility re-check), view my applications, withdraw.
- Admin: list applicants per opportunity (ITDA-scoped), bulk status update, export report.
- Trigger a notification to the youth whenever status changes.
```

## PHASE 10: Dashboard and reports

```
Phase 10: Analytics.
- Admin dashboard APIs: registered youth per ITDA, age/gender/qualification distribution, active opportunities, applications funnel, notification delivery rates, ITDA-wise employment/placement statistics.
- Download reports as CSV/Excel/PDF.
- Cache heavy aggregates with Redis.
```

## PHASE 11: Support, i18n, and hardening

```
Phase 11: Final polish.
- Help & Support tickets (create/track/respond).
- Telugu + English response messages (i18n middleware).
- Input sanitization (NoSQL injection, XSS), request size limits, file type validation.
- Swagger/OpenAPI docs, Postman collection export.
- Jest + Supertest coverage for critical flows.
- Dockerfile + docker-compose (api, mongo, redis), production checklist, backup and monitoring notes.
```

---

## Tips

- Keep the age check server-side only, computed from DOB so it stays correct over time.
- Phases 6 and 7 are the heart of the project, so test them thoroughly before moving on.
- Start with Firebase push + email (free or cheap), and add SMS/WhatsApp later since those cost money per message.
- Confirm the official ITDA list and mandal mapping with the Tribal Welfare Department before going live.
