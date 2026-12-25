# Privacy data map — release review

**Review status: open.** This map was reconciled against the current backend validators, services, models, and frontend storage references on 2026-12-17. It is an implementation inventory, not legal approval. Retention periods that are not enforced are marked as undefined. Legal and product owners must approve purposes, notice text, retention, export, and deletion before pilot sign-off.

## Account, identity, and profile data

| Data | Actual collection / storage | Retention and access | Release notes |
|---|---|---|---|
| Mobile number | Registration/login/API; `User.mobile`; also present in `Otp.mobile` during OTP flows | Account lifetime or until manual deletion; OTP record has five-minute expiry | OTP verification has 5-attempt and 60-second resend controls in service code. Confirm distributed abuse controls and deletion policy. |
| OTP | Raw OTP is held during request and sent through SMS provider; SHA-256 hash stored in `Otp.otpHash` | OTP record expires after five minutes and is marked consumed after successful verification | Do not log raw OTP. Provider and operational retention require review. |
| Full name, DOB, gender, ITDA/district/mandal/village, qualification, interests, skills, experience | Accepted by registration/profile APIs and stored in `User` fields | No account retention/deletion automation found | Used for account, eligibility, and local opportunity matching. |
| Email and password | Email stored on `User`; password is bcrypt hash in `User.passwordHash` | No account retention/deletion automation found | Password is optional in backend registration schema. Never store plaintext. |
| Aadhaar number | Registration schema strips unknown `aadhaar`; authenticated profile update accepts it and stores AES-256-GCM ciphertext in `User.aadhaar`. Encryption key falls back to JWT access secret when `ENCRYPTION_KEY` is absent. | No deletion/retention automation found; field is excluded from normal profile serialization | This is a P1 privacy/security risk. No product/legal approval is recorded. Require the dedicated encryption key and approved purpose, or stop collection. |
| Caste/ST certificate number | Registration accepts `casteCertificate` and `stCertificate`; controller maps either into `User.casteCertificate.number`. Profile update also accepts `casteCertificate.number`. It is stored as ordinary text. | No deletion/retention automation found | This data is collected by the API despite the earlier map saying otherwise. No issuer verification or legal approval is recorded. |
| Device push tokens | Authenticated device-token endpoints store tokens in `User.deviceTokens` | No expiry/retention policy found; users can remove a token through API | Treat as a persistent device identifier; include in notice and deletion plan. |
| Refresh tokens | JWT refresh tokens are returned in API JSON and retained in frontend Zustand memory; backend stores token hashes and session metadata in `RefreshToken` | Rotation/revocation implemented; TTL/index policy applies | The required httpOnly Secure SameSite cookie model is not implemented. Do not describe refresh tokens as cookie-only. |
| Notification preferences and consent timestamps | `User.notificationPreferences`, `notificationConsent`, quiet-hours and digest fields | Account lifetime or until changed; no account deletion workflow found | Grant timestamps and a notice version are stored, but this is not a full consent ledger or proof of text shown. |
| Applications and support tickets | `Application`, `SupportTicket`, status/audit history and user references | No complete retention/deletion schedule found | Define statutory/operational retention and anonymization behavior with legal and product owners. |
| Notifications and delivery logs | `Notification` and `NotificationLog`, including channel/status/provider metadata | No automated expiry found | Delivery logs should not contain message bodies or recipient numbers; verify with log review. |
| Saved opportunities, CV data, CV share records, reminders | User `savedOpportunities`; CV and share models; reminder preferences | Account lifetime or share expiry where configured; deletion policy not established | Public CV share must be revoked on request and reviewed for minimum fields. |

## Browser and device storage

| Data | Location | Retention / behavior |
|---|---|---|
| Access and refresh tokens and current user | Zustand in-memory store | Cleared on session clear/reload; not persisted by this store. Refresh token is nevertheless exposed in API JSON. |
| Language | `localStorage` key `yuvatha-language` | Persists until browser storage is cleared. |
| Low-bandwidth preference | `localStorage` key used by `useLowBandwidth` | Persists until browser storage is cleared. |
| Saved opportunity IDs | `localStorage` key `yuvatha.savedOpportunities` | Persists until manually removed/browser storage cleared; not scoped to a signed-in account. Review cross-account/shared-device behavior. |
| Notification sound preference | `localStorage` key `yuvatha.notificationSound` | Persists until browser storage is cleared. |
| PWA install dismissal | `sessionStorage` key `yuvatha-install-dismissed` | Current tab session. |
| V2 onboarding draft | Component memory only when `VITE_FF_ONBOARDING_V2=true` | Cleared on unmount/reload; current default is false. The existing registration path is active otherwise. |
| Notification query data | Frontend query cache in memory | Until cache invalidation/session teardown; no application IndexedDB notification cache found. |
| PWA assets/offline shell | Service worker precache generated by Vite PWA | Static application assets, not profile/application records. Verify deployed cache behavior and logout behavior. |

## Consent, export, deletion, and notice

- The API records per-channel preference flags, grant timestamps, and a notification notice version. It does not implement a complete, versioned consent ledger for account/profile processing.
- Privacy notice and consent copy require legal review. No legal approval record was found.
- `requestAccountDeletion()` in the frontend currently throws and directs the user to support; no backend deletion workflow was found.
- No user data export workflow was found. Export paths found are admin opportunity/applicant/analytics reports and must remain scoped and audited.
- Account deletion and export have not been verified end to end. Define identity verification, response SLA, active-application handling, retention exceptions, downstream/provider cleanup, and backup expiry before pilot.
- No automated retention expiry was found for notifications, notification logs, applications, support tickets, audit logs, or user accounts. Set schedules with the data owner before adding destructive cleanup.

## Open privacy actions

1. Legal and product owners: approve purposes, privacy notice, consent wording/versioning, and applicable retention schedule.
2. Security owner: decide whether Aadhaar and certificate number collection is authorized and necessary; otherwise remove API acceptance/storage and handle existing records under an approved deletion plan.
3. Engineering/security: move refresh-token handling to the approved secure cookie design and test rotation, logout, CSRF/CORS, and session expiry.
4. Engineering/product: implement and test user export and deletion workflows, including notification/device/CV/share data and provider cleanup.
5. Product/privacy: review browser localStorage on shared devices and document clearing/account isolation.

Record reviewer, commit, environment, decision date, and evidence in the Phase 10 sign-off before claiming privacy review complete.
