# YUVATHA AP audit — Phase 0

**Scope:** read-only product/backend review plus tests/tooling added for the Phase 0 safety net. No application behavior is intentionally changed in this phase. The repository does not contain `.github/copilot-instructions.md` (checked root and nested paths), so this audit uses the user's pasted engineering instructions as the project rules. Findings describe the current working tree, including pre-existing uncommitted changes; do not treat its diff as an isolated Phase 0 diff.

## Top 10 risks

1. **P1 — Refresh-token handling conflicts with the required cookie model.** The frontend keeps `refreshToken` in the in-memory Zustand store and sends it in JSON to refresh/logout. Backend login and refresh return tokens in the JSON response. Move refresh tokens to an httpOnly, Secure, SameSite cookie before production signoff. See `Frontend/src/app/store.js`, `Frontend/src/services/axios.js`, `Frontend/src/features/auth/api.js`, `Backend/src/services/auth.service.js`, `Backend/src/controllers/auth.controller.js`.
2. **P1 — Aadhaar/ST certificate collection lacks product/legal approval.** Registration accepts Aadhaar and caste/ST certificate numbers; Aadhaar is encrypted using `ENCRYPTION_KEY` or, when absent, the JWT access secret; the caste certificate number is stored as a normal string. Remove collection unless an authorized flow is approved; use issuer verification. See `Backend/src/validators/auth.validator.js`, `Backend/src/services/auth.service.js`, `Backend/src/utils/crypto.js`, `Backend/src/models/User.model.js`.
3. **P1 — Registration OTP is optional on the backend.** `registerYouthSchema.otp` is optional, and `registerYouth` creates the account without OTP verification when omitted. The UI requires an OTP, but clients can bypass that UI. Decide whether verified mobile is mandatory and enforce it server-side. See `Backend/src/validators/auth.validator.js`, `Backend/src/services/auth.service.js`, `Frontend/src/pages/AuthPage.jsx`.
4. **P1 — OpenAPI is incomplete and differs from mounted routes.** Auth, user profile/preferences, stats, public contact, some notification mutations, application detail, and location detail routes are missing from `Backend/src/docs/openapi.js`. This prevents the API document from being a reliable contract source. See `Backend/src/docs/openapi.js`, `Backend/src/routes/index.js`, and route files.
5. **P1 — Production API and MSW demo API are different contracts.** Frontend wrappers adapt some endpoints, but current mock handlers still expose older `/admin/*`, `/support`, `/youth/*`, and push-token paths. Demo behavior can mask production integration gaps. See `Frontend/src/mocks/handlers.js`, `Frontend/src/features/*/api.js`, `Frontend/README.md`.
6. **P1 — Several visible features deliberately have no backend implementation.** Saved opportunities, account deletion request, application-document upload, opportunity duplication, and scheduled/channel campaign behavior reject or are unsupported in `Frontend/src/features/youth/api.js` and `Frontend/src/features/admin/api.js`. Hide/disable or implement these only after product/privacy decisions and contract tests.
7. **P1 — Some youth dashboard links have no frontend route.** `/saved` and `/resume` links are rendered but no matching routes exist; they reach the catch-all 404. See `Frontend/src/features/youth/DashboardPage.jsx`, `Frontend/src/app/router.jsx`.
8. **P1 — FCM token contract is duplicated.** Backend exposes both `/notifications/device-tokens` and `/users/me/device-tokens`; OpenAPI documents the former while the frontend calls the latter. Choose one canonical contract and keep a tested adapter/deprecation path. See `Backend/src/routes/notification.routes.js`, `Backend/src/routes/user.routes.js`, `Backend/src/docs/openapi.js`, `Frontend/src/features/notifications/api.js`.
9. **P1 — ITDA, mandal, eligibility and notice-source policy needs owner confirmation.** Mock/master data is not authoritative and no live-source verification process is established. Never treat demo records as official eligibility or notice data. See `Frontend/src/mocks/data.js`, `Backend/src/seeders/itdaMaster.seed-data.js`, `Backend/src/services/eligibility.service.js`.
10. **P1 — CI and browser baselines were absent.** This phase adds CI and visual snapshot tests; screenshots still require a compatible browser install and review/update policy. Backend integration tests require MongoDB. See `.github/workflows/ci.yml`, `Frontend/playwright.config.js`, `Frontend/e2e/visual.spec.js`.

## 1a. Frontend route inventory

All page components declared with `lazy(() => import(...))` in `Frontend/src/app/router.jsx` are lazy. `MainLayout`, `ProtectedRoute`, `RouteFallback`, and `ErrorBoundary` are eagerly loaded. “Data hooks” lists page-level query/mutation hooks and the API wrapper they use.

| Path | Component | Guard / role | Lazy | Data hooks / API wrappers |
|---|---|---|---|---|
| `/` | `HomePage` | public | yes | `useQuery`: `fetchHomeStats`, `fetchLatestOpportunities`, `fetchHomeItdas` |
| `/opportunities` | `OpportunityListPage` | public | yes | `useQuery`: `fetchOpportunities`, `fetchItdas`; URL-backed filters |
| `/opportunities/:id` | `OpportunityDetailPage` | public | yes | `useQuery`: `fetchOpportunity` |
| `/trainings` | `OpportunityListPage(type=training)` | public | yes | same opportunity/ITDA queries |
| `/trainings/:id` | `OpportunityDetailPage` | public | yes | `fetchOpportunity` |
| `/jobs`, `/exams`, `/skills`, `/apprenticeships`, `/job-fairs` | `OpportunityListPage(type=...)` | public | yes | `fetchOpportunities`, `fetchItdas` |
| `/itdas` | `ItdaDirectoryPage` | public | yes | `useQuery`: `fetchItdas` |
| `/itdas/:slug` | `ItdaDetailPage` | public | yes | `useQuery`: `fetchItda` (ITDA + mandals + training opportunities) |
| `/styleguide` | `StyleguidePage` | public | yes | local component state only |
| `/login`, `/register` | `AuthPage` | public | yes | `useMutation`: sign-in, registration OTP, register, demo sign-in; registration `useQuery(fetchItdas)` |
| `/help`, `/contact` | `HelpPage` | public | yes | `useMutation(submitSupportMessage)` |
| `/privacy` | `SectionPage` | public | yes | translation content only |
| `/notifications`, `/notification-preferences` | `NotificationsPage`, `NotificationPreferencesPage` | access token + roles `youth`, `itda_admin`, `state_admin` | yes | inbox/preference queries; read/unread/delete mutations; push token registration |
| `/dashboard`, `/profile`, `/applications`, `/applications/:id`, `/apply/:id` | youth pages | access token + `youth` | yes | profile/dashboard/application queries; profile, withdraw, apply mutations |
| `/404`, `*` | `NotFoundPage` / redirect to `/404` | public | yes | none |
| `/admin` | `AdminLayout` then redirect to dashboard | access token + `itda_admin`, `state_admin`, `super_admin` | yes | scoped layout state; child query listed below |
| `/admin/dashboard` | `AdminDashboardPage` | admin roles above | yes | `useQuery(fetchAdminOverview)` |
| `/admin/youth` | `AdminYouthPage` | admin roles above | yes | `useQuery(fetchAdminYouth)` and youth detail; see admin API wrappers |
| `/admin/create` | `AdminOpportunityFormPage` | admin roles above | yes | ITDA/mandal/recipient queries; create mutation |
| `/admin/manage` | `AdminManagePage` | admin roles above | yes | opportunities query; update/delete/duplicate/report mutations |
| `/admin/applications` | `AdminApplicationsPage` | admin roles above | yes | opportunity/applicant queries; bulk-status mutation |
| `/admin/reports` | `AdminReportsPage` | admin roles above | yes | `useQuery(fetchAdminReports)` |
| `/admin/audit` | `AdminAuditPage` | admin roles above | yes | `useQuery(fetchAdminAuditLogs)` |
| `/admin/masters` | `AdminItdaMasterPage` | `state_admin`, `super_admin` | yes | ITDA/district queries; create/update/delete ITDA mutations |
| `/admin/itda-master` | redirect to `/admin/masters` | state-level admin parent guard | yes (redirect element) | none |
| `/admin/users` | `AdminUsersPage` | `state_admin`, `super_admin` | yes | staff/ITDA queries; create/status mutations |

## 1b. Frontend API call inventory

Calls below are issued by feature API modules through `Frontend/src/services/axios.js`; the Axios client adds `Accept-Language`, credentials, and the in-memory access token. Base URL defaults to `/api`; configure `VITE_API_URL` to the backend `/api/v1` origin for production. Backend success envelope is `{ success, message, data, errors }`; list services generally return `data.items` plus `data.pagination` (`page`, `limit`, `total`, `totalPages`, `hasNextPage`, `hasPrevPage`).

| Module / wrapper | Method + path | Params / payload | Expected frontend result |
|---|---|---|---|
| `home/api.js:fetchHomeStats` | GET `/stats` | none | `{registeredYouth, activeTrainings, itdasCovered}` |
| `home/api.js:fetchLatestOpportunities` | GET `/opportunities` | `page=1, limit=6, sort=-publishedAt` | `{items: normalizedOpportunity[], pagination}` |
| `home/api.js:fetchHomeItdas` | GET `/itdas` | `page=1, limit=8` | `{items, pagination}` |
| `auth/api.js:signIn` | POST `/auth/login` | `{identifier,password}` | session `{accessToken,refreshToken,user}` |
| `auth/api.js:requestRegistrationOtp` | POST `/auth/otp/send` | `{mobile,purpose:'register'}` | OTP delivery metadata |
| `auth/api.js:registerYouth` | POST `/auth/register` | registration form values (`fullName,dob,gender,mobile,email?,password,itda,educationQualification,otp,language`) | session `{accessToken,refreshToken,user}` |
| `auth/api.js:signInAsDemoYouth` | POST `/auth/demo-youth` | none | session; mock-only endpoint |
| `auth/api.js:signOut` | POST `/auth/logout` | `{refreshToken}` | logout result |
| `services/axios.js` refresh interceptor | POST `${baseURL}/auth/refresh-token` | `{refreshToken}` | `{accessToken,refreshToken,user?}` |
| `opportunities/api.js:fetchOpportunities` | GET `/opportunities` | UI filters; maps `q→search`, aliases for type/qualification/category/sort | `{items: normalizedOpportunity[],pagination}` |
| `opportunities/api.js:fetchOpportunity` | GET `/opportunities/:id` | encoded ID | one normalized opportunity |
| `itda/api.js:fetchItdas` | GET `/itdas` | `page/limit/q` etc. | `{items,pagination}`; validates `items` array |
| `itda/api.js:fetchItda` | GET `/itdas/:slug` | encoded slug/ID | ITDA; then calls mandals and training opportunities |
| `itda/api.js:fetchItda` detail request 2 | GET `/itdas/:id/mandals` | `limit=100` | `{items,pagination}` |
| `itda/api.js:fetchItda` detail request 3 | GET `/opportunities` | `itda, type=training, limit=6` | `{items,pagination}` |
| `support/api.js:submitSupportMessage` | POST `/support/contact` | `{name,email,message}` | `{received/ticket metadata}` |
| `youth/api.js:fetchYouthProfile` | GET `/users/me` | none | user profile normalized to FE fields |
| `youth/api.js:updateYouthProfile` | PATCH `/users/me` | mapped profile fields (`dob,itda,mandal,educationQualification,interests,skills,notificationPreferences`) | updated profile |
| `youth/api.js:fetchYouthDashboard` | GET `/opportunities/recommended` | `limit=6` | `{items: opportunities}` |
| `youth/api.js:fetchYouthDashboard` | GET `/notifications/unread-count` | none | `{count}` or `{unreadCount}` |
| `youth/api.js:fetchApplications` | GET `/applications/me` | none | `{items,pagination}` |
| `youth/api.js:fetchApplication` | GET `/applications/me/:id` | encoded application ID | application |
| `youth/api.js:withdrawApplication` | PATCH `/applications/me/:id/withdraw` | `{}` | application |
| `youth/api.js:submitApplication` | POST `/applications/opportunities/:opportunityId` | `{remarks}`; refuses non-empty `documents` locally | application |
| `youth/api.js:checkEligibility` | GET `/opportunities` | `search,limit=100` | `{items}`; local title lookup, not backend eligibility result |
| `notifications/api.js:fetchNotifications` | GET `/notifications` | `{page,limit,filters}` | `{items,unreadCount,pagination}`; localizes/mutates item shape |
| `notifications/api.js:markNotificationRead` | PATCH `/notifications/:id/read` | none | updated notification |
| `notifications/api.js:markNotificationUnread` | PATCH `/notifications/:id/unread` | none | updated notification |
| `notifications/api.js:markAllNotificationsRead` | PATCH `/notifications/read-all` | none | `{modifiedCount}` |
| `notifications/api.js:deleteNotification` | DELETE `/notifications/:id` | none | `{deleted:true}` |
| `notifications/api.js:fetchNotificationPreferences` | GET `/users/me` | none | `{channels,categories}` adapted from profile |
| `notifications/api.js:updateNotificationPreferences` | PATCH `/users/me/notification-preferences` | `{web,sms,whatsapp,email,push}` | channel prefs, then separately PATCH profile interests |
| `notifications/api.js:updateNotificationPreferences` | PATCH `/users/me` | `interestedTrainings`, `interestedJobs`, `interestedExams` | updated profile |
| `notifications/api.js:registerPushToken` | POST `/users/me/device-tokens` | `{token}` | registration result |
| `notifications/api.js:unregisterPushToken` | DELETE `/users/me/device-tokens` | Axios `data:{token}` | removal result |
| `admin/api.js:fetchAdminOverview` | GET `/analytics/dashboard` | scoped `itda` for ITDA admin | analytics mapped to KPI/chart fields |
| `admin/api.js:fetchAdminYouth` | GET `/admin/youth` | search + filters + pagination; `q→search`, scoped `itda` | `{items,pagination}` normalized names/IDs |
| `admin/api.js:fetchAdminYouthMember` | GET `/admin/youth/:id` | encoded ID, scoped `itda` | profile normalized name/ID |
| `admin/api.js:fetchAdminOpportunities` | GET `/opportunities/admin` | filters + scoped `itda` | `{items,pagination}` normalized opportunities |
| `admin/api.js:createAdminOpportunity` | POST `/opportunities` | multipart form: JSON title/description/eligibility, type/category/ITDA/dates/status, optional PDF | created opportunity |
| `admin/api.js:updateAdminOpportunity` | PATCH `/opportunities/:id` | values + scoped `itda` | updated opportunity |
| `admin/api.js:deleteAdminOpportunity` | DELETE `/opportunities/:id` | scoped `itda` | delete result |
| `admin/api.js:fetchAdminDeliveryReport` | GET `/notifications/admin/opportunities/:id/report` | scoped `itda` | channel delivery report |
| `admin/api.js:estimateAdminRecipients` | POST `/opportunities/preview-eligibility` | ITDA + targeting eligibility | eligible recipient counts/breakdown |
| `admin/api.js:fetchAdminApplications` | GET `/applications/opportunities/:opportunityId` | opportunity ID + filters + scoped ITDA | `{items,pagination}`; youth/opportunity names adapted |
| `admin/api.js:updateAdminApplications` | PATCH `/applications/opportunities/:opportunityId/bulk-status` | status update values + scoped ITDA | update counts |
| `admin/api.js:fetchAdminReports` | GET `/analytics/placements` | `from,to` (derived from period) + ITDA | placement items mapped to report stats |
| `admin/api.js:fetchAdminItdas` | GET `/itdas` | `limit=100` + scoped params | `{items,pagination}` |
| `admin/api.js:updateAdminItda` | PATCH `/itdas/:id` | mapped values (`active→isActive`) | updated ITDA |
| `admin/api.js:fetchAdminMandals` | GET `/mandals` | filters (`itdaId→itda`) + scope | `{items,pagination}` |
| `admin/api.js:createAdminMandal` | POST `/mandals` | `{name,itda}` | created mandal |
| `admin/api.js:fetchAdminUsers` | GET `/admin/staff` | `limit=100` | `{items,pagination}` mapped to UI fields |
| `admin/api.js:createAdminUser` | POST `/admin/staff` | `{fullName,mobile,email,password,role,itda}` | created user |
| `admin/api.js:updateAdminUser` | PATCH `/admin/staff/:id/status` | `{isActive}` | updated user |
| `admin/api.js:fetchAdminAuditLogs` | GET `/admin/audit-logs` | filters + ITDA scope | **currently returns raw Axios `response.data` envelope**, while page consumers expect a list — verify/fix adapter |
| `admin/api.js:fetchItdaMaster` | GET `/itdas` | UI search/status/verification filters | `response.data.data` |
| `admin/api.js:fetchItdaMasterRecord` | GET `/itdas/:id` | encoded ID | `response.data.data` |
| `admin/api.js:createItdaMaster` | POST `/itdas` | ITDA form values | `response.data.data` |
| `admin/api.js:updateItdaMaster` | PUT `/itdas/:id` | ITDA form values | `response.data.data` |
| `admin/api.js:deleteItdaMaster` | DELETE `/itdas/:id` | encoded ID | `response.data.data` |
| `admin/api.js:fetchDistrictOptions` | GET `/districts` | `limit=100` | `response.data.data.items` |

Functions that intentionally make **no request** because backend support is absent: `requestAccountDeletion`, `fetchSavedOpportunities`, `saveOpportunity`, `removeSavedOpportunity`, `duplicateAdminOpportunity`, `createAdminItda` (see wrappers in `Frontend/src/features/youth/api.js` and `Frontend/src/features/admin/api.js`).

## 1c. Backend endpoint inventory

Base prefix is `env.apiPrefix` (default `/api/v1`) in `Backend/src/config/env.js`; routers are mounted in `Backend/src/routes/index.js`. OpenAPI is served at `GET /api/v1/docs.json`. The spec omits several implemented paths; **route files below are authoritative for this inventory**. `ADMIN_ROLES` means `itda_admin`, `state_admin`, `super_admin`; `STATE_LEVEL_ROLES` means `state_admin`, `super_admin`.

| Route file / full path(s) | Auth / role | ITDA scope |
|---|---|---|
| `health.routes.js`: GET `/health` | public | n/a |
| `auth.routes.js`: POST `/auth/register`, `/auth/otp/send`, `/auth/otp/verify`, `/auth/login`, `/auth/login/otp`, `/auth/refresh-token`, `/auth/forgot-password`, `/auth/reset-password` | public + validation; logout below | n/a |
| `auth.routes.js`: POST `/auth/logout` | authenticated | current user session |
| `user.routes.js`: GET/PUT/PATCH `/users/me`; PATCH `/users/me/notification-preferences`; POST/DELETE `/users/me/device-tokens` | authenticated | own user only |
| `district.routes.js`: GET `/districts`, `/:id`, `/:id/itdas` | public | n/a |
| `district.routes.js`: POST/PUT/PATCH/DELETE district paths | state-level roles | state-wide master data |
| `itda.routes.js`: GET `/itdas`, `/search`, `/:id`, `/:id/mandals` | public | n/a |
| `itda.routes.js`: POST/PUT/PATCH/DELETE ITDA paths | state-level roles | state-wide master data |
| `mandal.routes.js`: GET `/mandals`, `/:id`, `/:id/villages` | public | n/a |
| `mandal.routes.js`: POST/PUT/PATCH/DELETE mandal paths | state-level roles | state-wide master data |
| `village.routes.js`: GET `/villages`, `/:id` | public | n/a |
| `village.routes.js`: POST/PUT/PATCH/DELETE village paths | state-level roles | state-wide master data |
| `opportunity.routes.js`: GET `/opportunities`, `/:id` | public | n/a |
| `opportunity.routes.js`: GET `/opportunities/recommended` | authenticated youth role enforced in controller/service | own profile |
| `opportunity.routes.js`: GET `/opportunities/admin`, `/admin/:id`; POST `/preview-eligibility`; GET `/:id/eligibility-preview`; POST/PUT/PATCH/PATCH `/:id/status`; POST `/:id/attachments`; DELETE attachment and opportunity paths | authenticated `ADMIN_ROLES` | `enforceItdaScope`; service rechecks opportunity scope |
| `notification.routes.js`: POST/DELETE `/notifications/device-tokens`; GET `/notifications`, `/unread-count`; PATCH `/read-all`, `/:id/read`, `/:id/unread`; DELETE `/:id` | authenticated; per-user ownership | own user; admin reports below |
| `notification.routes.js`: GET `/notifications/admin/opportunities/:id/report`; POST `.../resend-failed` | `ADMIN_ROLES` | `enforceItdaScope` and service recheck |
| `application.routes.js`: POST `/applications/opportunities/:opportunityId`; GET `/applications/me`, `/me/:id`; PATCH `/me/:id/withdraw` | authenticated `youth` | own user; application ownership rechecked |
| `application.routes.js`: GET `/applications/opportunities/:opportunityId`, `/export`; PATCH `/opportunities/:opportunityId/bulk-status`, `/:id/status` | `ADMIN_ROLES` | `enforceItdaScope`, service validates opportunity/application ITDA |
| `analytics.routes.js`: GET `/analytics/dashboard`, `/youth-demographics`, `/opportunities`, `/applications-funnel`, `/notification-rates`, `/placements`, `/reports/export` | `ADMIN_ROLES` | router-wide `enforceItdaScope` |
| `admin.routes.js`: POST/GET `/admin/staff`, GET `/staff/:id`, PATCH `/staff/:id`, `/:id/status` | state-level roles | state-level by design |
| `admin.routes.js`: GET `/admin/youth`, `/youth/counts-by-itda`, `/youth/export`, `/youth/:id`, `/audit-logs` | `ADMIN_ROLES` | `enforceItdaScope` and query/service scope |
| `support.routes.js`: POST `/support/contact` | public + validation | global rate limit only |
| `support.routes.js`: POST `/support/tickets`; GET `/tickets/me`, `/tickets/me/:id`; POST `/tickets/me/:id/responses` | authenticated (ticket ownership) | own user |
| `support.routes.js`: GET `/tickets/admin`, `/tickets/admin/:id`; POST `/tickets/admin/:id/respond`; PATCH `/tickets/admin/:id/status` | `ADMIN_ROLES` | `enforceItdaScope` and service check |
| `stats.routes.js`: GET `/stats` | public | n/a |
| `docs.routes.js`: GET `/docs.json`, `/docs/postman.json`; GET `/docs/*` Swagger UI | public | n/a |

**OpenAPI gaps:** spec includes health, districts list/create, ITDA list/cascade subset, opportunity subset, notification list/read/device token/admin report, application subset, analytics subset, admin subset, support ticket subset. It omits auth/user routes, stats, ITDA detail/search/write routes, mandal/village routes, support public contact and ticket detail/reply/status, notification unread/delete/unread, application detail/status, and opportunity admin detail/status/attachment routes. See `Backend/src/docs/openapi.js` versus `Backend/src/routes/*.routes.js`.

## 1d. Contract mismatch table

Status “match” means a corresponding Express route exists, not that every payload is verified. API paths below are relative to the configured base URL.

| Frontend call | Backend endpoint | Differences / risk | Recommended adapter or change |
|---|---|---|---|
| All frontend API calls; `API_BASE_URL` | Default backend prefix `/api/v1` | Frontend defaults `/api`; works for MSW, not same-origin backend unless proxy/base is configured. | Set `VITE_API_URL` to `/api/v1` or backend origin ending `/api/v1`; test config in production preview. |
| POST `/auth/login` | POST `/auth/login` | Path and `{identifier,password}` match; backend response is enveloped `{data:{user,accessToken,refreshToken}}`. | Keep `normalizeSession`; add contract test against OpenAPI. |
| POST `/auth/otp/send`, `/auth/register` | Same paths | Main fields match. Frontend always requires OTP; backend schema/service permit missing OTP. Age bounds enforced server-side at 18–30, not client-side. | Require verified OTP server-side if policy confirms; test four age boundaries and OTP bypass. |
| POST `/auth/demo-youth` | **MISSING** in production backend | Available only as MSW demo handler; only displayed while `USE_MOCK_API`. | Keep explicitly demo-only; never call in production. |
| POST `/auth/refresh-token`, `/auth/logout` | Same paths | Frontend sends refresh token in JSON; backend accepts body token and returns tokens in JSON. Project security instructions require httpOnly Secure SameSite cookie. | Align backend cookie issuance/rotation/clear and frontend `withCredentials`; never keep refresh token in store. Requires behavior change after Phase 0. |
| GET `/stats` | GET `/stats` | Route exists in current tree but missing OpenAPI; response fields align. | Add endpoint/schema to OpenAPI and test. |
| GET `/opportunities` home/list/detail | GET `/opportunities`, `/:id` | Pagination backend uses `limit`; MSW uses `pageSize`. FE adapts nested envelope but does not normalize pagination keys. UI only reads page/totalPages now. Filter aliases/search and `status=open|closing|closed` require validator contract tests. | Standardize `pagination.limit` or adapter to `pageSize`; document filter enums and aliases. |
| GET `/opportunities/recommended` | Same path | Auth is required; response data shape expected `{items}`. Not currently in OpenAPI's documented path coverage review. | Add to OpenAPI and test roles/output. |
| GET `/itdas`, `/itdas/:id`, `/:id/mandals` | Current route files have list, detail, mandals routes | Paths exist; spec omits detail and most query details. Frontend treats ID/slug as interchangeable and maps office data to `about/contactOfficer`. | Document schema and use canonical ID; add response-adapter tests. |
| POST `/support/contact` | Same path in current route file; spec only documents `/support/tickets` | Shape `{name,email,message}` differs from authenticated ticket schema. Public tickets are anonymous. | Add public contact operation and request/response schema to OpenAPI; owner decide spam/contact retention. |
| GET `/applications/me`, GET `/applications/me/:id`, PATCH `/applications/me/:id/withdraw`, POST `/applications/opportunities/:id` | Same route files | List/detail/apply shapes are standard envelope; detail is absent from OpenAPI. Frontend rejects document selection because backend has no private application-document contract. | Add docs and contract tests; decide secure private file upload before exposing UI upload. |
| GET/PATCH `/users/me` | Same route file | Profile field aliases (`dob`, `educationQualification`, `itda`) are adapted in frontend. OpenAPI omits these. | Publish user/profile schemas and test round-trip mappings. |
| PATCH `/users/me/notification-preferences` | Same path in `user.routes.js` | Frontend uses `{dashboard,sms,whatsapp,email,push,categories}` UI shape, backend schema uses `{web,sms,whatsapp,email,push}` and separate profile interests. Frontend makes two non-atomic requests and maps `dashboard↔web`. | Document both; define category semantics; consider one transactional endpoint. |
| POST/DELETE `/users/me/device-tokens` | Same path in `user.routes.js`; OpenAPI advertises `/notifications/device-tokens`; notification router also has those routes | Duplicate equivalent endpoint contracts and docs/frontend disagree. | Choose canonical path; retain old alias with deprecation docs/tests. |
| GET `/notifications`; PATCH read/unread/read-all; DELETE `/:id` | Same route files | Most match; unread/delete missing in OpenAPI. Backend uses `_id`, FE maps `id`. | Add OpenAPI schemas and owner-scoped integration tests. |
| GET/PATCH `/analytics/dashboard`, `/analytics/placements` | GET same paths | Admin wrapper expects `demographics`, `applicationsFunnel`, `opportunities`, `notificationRates`; backend dashboard returns those aggregates under its documented service schema. Frontend discards monthly trend (sets empty). | Test actual route response; remove empty chart or expose documented trend; align report filters. |
| GET `/admin/youth`, `/admin/youth/:id` | Same paths | FE sends `search`; backend accepts `search`; scope is enforced server side. Detail path missing from OpenAPI. | Add full schemas to OpenAPI; test cross-ITDA denial. |
| GET `/opportunities/admin`; POST/PATCH/DELETE `/opportunities...` | Current route paths match | FE POST sends one `itda` (throws for >1) and status draft/published; schedule/channels are not sent to supported route. Duplicate endpoint is **missing**. | Keep explicit unsupported behavior; add OpenAPI doc and tests; product decide campaign scheduling/multiple ITDAs. |
| POST `/opportunities/preview-eligibility` | Same path | FE maps category/qualification/ITDA fields and expects recipient counts; query/response schemas need exact OpenAPI coverage. | Add detailed request/response schemas and contract test. |
| GET/PATCH `/applications/opportunities/:id`, `/bulk-status` | Same route paths | FE requires selected opportunity before listing/updating; backend supports scoped route. Pagination uses backend `limit`, MSW `pageSize`. | Normalize pagination and document status enums. |
| GET `/admin/staff`, POST `/admin/staff`, PATCH `/admin/staff/:id/status` | Same paths | UI expects normalized `{id,name,email,itdaName,active}`; adapter maps `_id/fullName/isActive`. State-level only backend. | Add response schemas and staff lifecycle test. |
| GET `/admin/audit-logs` | Same path | Wrapper returns Axios envelope unchanged; consumers likely expect `{items,pagination}`. This is a probable runtime shape mismatch. | Use `unwrapResponse`, add page test. |
| GET/POST/PUT/PATCH/DELETE `/itdas`, `/mandals`, `/districts` master flows | Routes exist | `createAdminItda` legacy wrapper throws; new master page uses newer wrappers. State-level write roles only. Query/response schema largely absent in OpenAPI. | Keep old exports as adapters/deprecated; document and test new master forms. |
| Pagination in all list endpoints | Backend `{total,page,limit,totalPages,hasNextPage,hasPrevPage}`; MSW `{page,pageSize,total,totalPages}` | UI components mostly consume only `page,totalPages`; other callers may rely on `pageSize`. | Adopt one shared pagination DTO and test each list wrapper. |

## 1e. Security review

| Priority | Finding | Evidence / suggested fix |
|---|---|---|
| P1 | Socket room membership derives from verified JWT `sub/id`, role, ITDA; server has no client `join(userId)` listener. This part is correctly server-derived. | `Backend/src/sockets/index.js`; preserve invariant and add explicit test that arbitrary client `userId` cannot change room. |
| P1 | Socket token can also be supplied in query string, contrary to no-token-in-URL rule. | `Backend/src/sockets/index.js:extractHandshakeToken`; remove query fallback after compatible clients use `handshake.auth.token` or Authorization header. |
| P1 | Refresh token is held in Zustand memory and transmitted as JSON; backend issues refresh tokens in response bodies. | See top risk 1; migrate to httpOnly Secure SameSite cookie. |
| P2 | `localStorage`: `yuvatha-language`, low-bandwidth preference, notification sound, and legacy notification cache cleanup. `sessionStorage`: PWA install dismissal. No access to IndexedDB from app JS was found; Workbox uses Cache Storage for only public GETs. No auth token is persisted in these stores. | `Frontend/src/i18n.js`, `hooks/useLowBandwidth.js`, `features/notifications/NotificationsProvider.jsx`, `components/layout/PwaInstallPrompt.jsx`, `vite.config.js`. Retain non-sensitive-only storage rule. |
| P1 | Aadhaar is accepted, stored encrypted, `select:false`, stripped from JSON/admin exports; key silently falls back to access JWT secret if `ENCRYPTION_KEY` absent. ST/caste certificate `number` is stored unencrypted. | `Backend/src/models/User.model.js`, `services/auth.service.js`, `utils/crypto.js`, `services/admin.service.js`; remove collection pending lawful owner approval; require a dedicated stable encryption key if approved. |
| P1 | Registration OTP optional on server; only global API limiter applies (default 100 requests / 15 minutes), no explicit OTP-specific throttle in routes. | `Backend/src/routes/auth.routes.js`, `middlewares/rateLimiter.js`, `services/auth.service.js`; require OTP policy and separate abuse controls. |
| P2 | CORS defaults to `*`; production must configure explicit origins. With wildcard, credentials are disabled. | `Backend/src/config/env.js`, `Backend/src/app.js`; validate production origin configuration. |
| P2 | CSP permits `'unsafe-inline'` scripts and styles. | `Backend/src/app.js`; use nonce/hash or tighten after deployment compatibility review. |
| P1 | Admin query scope generally enforced on youth, opportunity writes/lists, applicants, analytics, reports, notifications, support, audit logs. Location-master mutations are state-level only (intended). Staff management is state-level only (intended). No `itda_admin` cross-scope route was found among those route files. | `Backend/src/routes/{admin,analytics,application,notification,opportunity,support}.routes.js`, `middlewares/itdaScope.middleware.js`, related service assertions. Continue cross-ITDA tests for each read/write/export. |
| P2 | Public `/support/contact` is anonymous; protected by only global limiter. | `Backend/src/routes/support.routes.js`, `middlewares/rateLimiter.js`; add targeted abuse controls and retention decision. |
| P1 | Consent notice/version logging, export request, deletion workflow are not evident as complete implementations; frontend deletion wrapper throws. | `Frontend/src/features/youth/api.js`, backend auth/user routes/models; owner/legal approval required before representing compliance. |
| P2 | Audit redaction covers password, tokens, OTP, Aadhaar but not certificate field names; `audit.middleware.js` should be reviewed before logging certificate payloads. | `Backend/src/middlewares/audit.middleware.js`; add certificate redaction and unit test if such fields enter audit details. |

## 1f. i18n audit

- Recursive key parity run for `Frontend/src/locales/en.json` and `te.json`: **no missing keys in either direction** at audit time.
- Hardcoded visible text scan found language abbreviations (`EN`, Telugu self-name) and sample content in fixtures. A full JSX AST/content review is still needed; scan output can include test fixtures and numeric chart labels. API error fallbacks are mostly translated through `t()`.
- Telugu CSS applies `overflow-wrap:anywhere`, but hard line clamps remain on notification title/body, opportunity summaries, ITDA name, admin opportunity description, and toast body (`Navbar.jsx`, `OpportunityCard.jsx`, `HomePage.jsx`, `AdminManagePage.jsx`, `NotificationToast.jsx`). **P1 UX risk:** long Telugu content may be clipped; avoid line clamps for critical notices or add expand affordance and visual tests.
- Several mock fixture strings appear mojibake in terminal/source snapshots (`Frontend/src/mocks/data.js`, `handlers.js`). Verify actual UTF-8 source with editor and replace malformed sample strings; do not use these as official content.
- Add a scripted key parity audit to CI; it is not currently a package script.

## 1g. Accessibility quick audit

- Positive: shared `Input`, `Select`, `Textarea`, `DatePicker` associate labels; `Modal`/`Drawer` mark modal roles and implement Escape, basic Tab wrap, initial focus, and focus restoration (`Frontend/src/components/ui/index.jsx`).
- Positive: many components provide landmarks, skeleton `role=status`, error `role=alert`, keyboard focus rings, icon `aria-hidden`, `prefers-reduced-motion`, and Telugu `overflow-wrap` (`Frontend/src/styles/global.css`).
- **P1:** product guidance calls for 48px touch targets, but common classes `min-h-11`/`h-11` are 44px; language toggles are 36px. Raise critical touch targets and measure 360px layouts. See `Frontend/src/components/ui/index.jsx`, `components/layout/LanguageToggle.jsx`, `pages/AuthPage.jsx`, notification cards.
- **P2:** modal focus trap only wraps when focus is exactly on first/last focusable item; it does not fully constrain focus that escapes programmatically. Add keyboard tests with nested controls.
- **P2:** check controls built as direct inputs for accessible names; `ProfilePage.jsx` checkbox groups and `AdminOpportunityFormPage.jsx` sliders deserve axe/manual review. Native auth selects use visible labels but could use shared components for consistency.
- Contrast calculations from Tailwind tokens on white: forest-600 `#146c43` 6.45:1; forest-500 `#2c8a58` 4.30:1; muted `#66736b` 4.97:1; saffron-500 `#e98912` 2.61:1. **P1:** do not use saffron-500 as small foreground text on white; it fails WCAG AA. Saffron-700 on white is 5.68:1. Confirm all actual combinations with browser-based contrast checks.
- A complete keyboard + screen-reader + WCAG 2.2 AA audit was not performed; visual snapshots are not accessibility certification.

## 1h. Performance / dependencies

`npm run analyze-bundle` was run from `Frontend/` on 2026-12-16. The production build succeeded. The analyzer reports 412.1 KiB gzip across all JavaScript assets. The entry chunk is 148.0 KiB gzip by the analyzer's KiB formatting (Vite reports 151.77 kB gzip); this is approximately 150.5 KiB and is marginally above the 150 KiB first-route target. Rollup emitted two non-fatal annotation-position warnings from Zod. Budget target is first-route JS ≤150 KiB gzip, not total lazy-route payload.

| Asset | Raw | Gzip | Note |
|---|---:|---:|---|
| `index-C1dpYfzG.js` (entry) | 481.7 KiB | 148.0 KiB | Slightly above 150 KiB decimal target (about 151.5 kB decimal); Vite display is 493.29 kB / 151.77 kB gzip. |
| `BarChart-IhkhxNuK.js` | 429.1 KiB | 123.7 KiB | Lazy admin chart dependency; only loaded on chart pages. |
| `schemas-wt4FK-y7.js` | 125.3 KiB | 38.8 KiB | Shared validation schemas. |
| `AdminDashboardPage-BKmhnEx8.js` | 50.1 KiB | 14.6 KiB | Lazy admin page. |
| All JS assets | 1370.0 KiB | 412.1 KiB | Includes lazy routes; not the initial route transfer. |

Direct frontend dependencies were checked against source imports; no obvious unused production dependency was confirmed. The large Recharts chunk is route-split to the admin dashboard/reports and is a likely optimization target. Confirm with bundle analyzer and import graph before removal. `Frontend/src/features/admin/AdminDashboardPage.jsx`, `AdminReportsPage.jsx`, `vite.config.js`.

## 1i. Dead code / TODOs

- No `TODO`, `FIXME`, `XXX`, or `@todo` markers were found under `Frontend/src` and `Backend/src` in the scan.
- `Frontend/express.js` exports a component named `express` with placeholder text and is not imported by the router — P2 dead/stray code candidate; verify ownership before deletion.
- `Frontend/src/features/admin/AdminMastersPage.jsx` appears superseded by `AdminItdaMasterPage.jsx` in current router — P2 candidate; retain until import/reference search and owner signoff.
- `Frontend/src/features/youth/DashboardPage.jsx` links to unrouted `/saved` and `/resume` — P1 broken navigation (also top risks).
- API wrappers explicitly throw for unsupported saved/deletion/document/duplication capabilities; see top risk 6. Avoid dead buttons or provide owner-approved backend contracts in a later phase.

## Finding priorities

| Priority | Finding | Suggested fix | Evidence |
|---|---|---|---|
| P2 | Entry JS is about 1.5 kB over the 150 kB gzip budget; full JS payload is 412.1 KiB gzip. | Inspect shared validation/runtime imports and remove avoidable initial-route code; enforce a bundle budget after optimization. Keep chart code lazy. | `Frontend/src/app/router.jsx`, `Frontend/src/features/admin/AdminDashboardPage.jsx`, `Frontend/vite.config.js`, analyzer output above. |
| P2 | JSX hardcoded-string grep is only a heuristic and no automated translation-key parity check runs in CI. | Add AST-based translation extraction/parity checks and review remaining literal UI strings. | `Frontend/src/locales/en.json`, `Frontend/src/locales/te.json`, `.github/workflows/ci.yml`. |
| P2 | Visual snapshots can vary slightly with browser/font rasterization; narrow pixel tolerance is configured. | Pin the browser/OS used to update baselines and review snapshot diffs whenever UI or dependencies change. | `Frontend/e2e/visual.spec.js`, `Frontend/playwright.config.js`, `Frontend/e2e/__screenshots__/`. |

- **P0:** confirmed immediate release-blocking vulnerability/data-loss event. None asserted without evidence.
- **P1:** must resolve before production signoff or affects security, privacy, contract integrity, eligibility, or important user journeys.
- **P2:** significant UX, maintainability, accessibility, performance, or documentation debt; schedule and verify.

