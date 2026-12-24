# Phase 10 release readiness and sign-off

**Decision: NO-GO.** The repository has unresolved automated failures and external approvals. “Deferred” below means explicitly out of this release with an owner/date and an approved risk decision; it does not mean silently accepted.

## Phase and audit context

Phase 10 (release readiness) remains active. `docs/AUDIT.md` is explicitly a Phase 0 audit, not a later phase authorization. `.github/copilot-instructions.md` was requested for review but is absent from the repository; the Phase 0 audit records the same absence. Do not infer additional repository-specific instructions from that missing file.

The Phase 0 audit describes a working tree with pre-existing uncommitted changes, so its findings need current-source verification. This review confirmed these risks in the current tree:

- Refresh tokens still travel in JSON and are held in the frontend in-memory store; the required httpOnly Secure SameSite cookie design is not implemented.
- Authenticated profile updates accept Aadhaar and persist it encrypted; encryption falls back to the JWT access secret. Registration/profile APIs accept certificate numbers stored as ordinary text. Authorization, necessity, and retention lack recorded legal approval.
- OpenAPI completeness remains unproven against mounted routes; generated frontend types do not prove runtime contract coverage.

One Phase 0 finding is stale in the current tree: the public registration route applies a Zod schema where `otp` is required, although the service function itself treats it as optional. Route-level tests should retain coverage that clients cannot bypass OTP. Verify other historical findings against current code before copying them into this release decision.

## Check results

| Check | Result | Evidence / next action |
|---|---|---|
| Frontend unit tests | Pass: 9 files, 23 tests | `cd Frontend && npm test` |
| Frontend lint | Pass | `cd Frontend && npm run lint` |
| Frontend production build | Pass | `cd Frontend && npm run build`; Vite reports a 515 kB entry chunk and generated PWA assets. Review chunk warning before launch. |
| Backend tests | Fail: 2 suites, 3 tests; 49 passed | Notification channel expectations and duplicate application prevention failed. Fix and rerun. |
| Backend lint | Fail: 445 errors | Mostly Prettier line-ending/format issues; k6 globals also fail lint. Fix configuration/code and rerun. |
| Backend build | Pass: `node --check src/server.js` | This is a syntax check, not a production image build. |
| Contract tests | Partial | Backend HTTP integration tests exist; no separate contract job in CI. Add/run contract coverage against OpenAPI and deployed compose API. |
| Playwright browser suite | Blocked | First run: 17 cases could not launch because Playwright Chromium was absent. Browser download timed out. The config launches Vite with mocks; it does not start Compose or exercise the backend. Add integration profile and CI service orchestration. |
| Visual regression | Not run successfully | Baselines exist for English/Telugu at 360/390/768/1280. Styleguide cases also cover light/dark and low bandwidth, but the main screen matrix does not. Run and review on pinned CI browser/OS. |
| Dependency audit | Not run | Run current lockfile audit and triage findings. |
| Security review | Open | Complete `docs/SECURITY_REVIEW.md`. |
| Privacy review | Open | The data map was reconciled with current storage behavior on 2026-12-17; legal review notice/consent and implementation/test of account export and deletion remain open. |

## Device and network matrix

| Dimension | Existing coverage | Required evidence |
|---|---|---|
| Phone widths | Visual baselines at 360px and 390px | Run visual suite and review diffs. |
| Tablet / desktop | Baselines at 768px and 1280px | Review full-page and key interaction layouts. |
| Low-end Android | Not configured | Playwright device profile with 4x CPU throttle and slow 3G; record navigation and critical-flow timings. |
| Languages | English and Telugu visual cases | Native Telugu reviewer sign-off for all public/legal/help copy. |
| Light/dark | Styleguide visual/accessibility cases cover both; main screen baselines do not | Extend key screen matrix to both themes if dark theme is a supported user setting. |
| Low bandwidth | Hook/toggle exists | Test throttled requests, image/font behavior, retries, and user-visible failure states. |
| Offline | Offline page exists | Test first-load offline, cached return, pending form behavior, reconnect recovery, and privacy-safe storage. |

## Remaining release gates

- **Security:** Complete every item in `SECURITY_REVIEW.md`, including secrets/dependency scans and a restore drill.
- **Privacy:** The data map now reflects observed code paths and missing retention controls. Legal must review notice/consent text. Implement and test account export and deletion; approve identity-field processing and refresh-token cookie handling.
- **Operations:** Confirm Dockerfiles, production environment reference, deploy/rollback procedure, queue backlog and provider outage runbooks, monitored thresholds/recipients, backup schedule, and measured load results. Current performance doc explicitly says the 100,000-user staging benchmark has not run.
- **Content:** Tribal Welfare Department must verify official ITDA/mandal data. A native Telugu speaker must approve Telugu content. Verify and date helpline numbers. Publish accessibility statement after accessibility review.
- **Pilot:** Select one ITDA, a small group of real youth, and a volunteer; document consent, support contact, incident escalation, and feedback cadence. Measure registration completion rate, time to first match, apply rate, notification delivery rate, and support tickets. Define target values with pilot owner before launch.
- **Deprecations:** No `docs/DEPRECATIONS.md` exists. Do not remove deprecated code during release readiness; create and maintain the approved list after the pilot.
- **Documentation:** Root README now covers setup, environment references, architecture, and screenshot fixture location. Replace test fixtures with approved screenshots if public-facing screenshots are needed.

## Sign-off record

| Area | Signer / owner | Status | Date / evidence |
|---|---|---|---|
| Engineering checks and CI | Engineering lead | Blocked | Backend tests/lint failing; E2E/build integration missing. |
| Security | Security reviewer | Open | Complete checklist and attach report. |
| Privacy/legal | Privacy owner and legal counsel | Open | Notice/consent and data lifecycle review. |
| Department master data | Tribal Welfare Department owner | Open | ITDA/mandal source and verified list. |
| Telugu content | Native Telugu reviewer | Open | Copy review record. |
| Operations | Operations owner | Open | Runbook, alerts, backup/restore, load evidence. |
| Pilot | Pilot owner / participating ITDA | Open | Named cohort, volunteer, measures, feedback schedule. |

## Open decisions / explicit deferrals

No open decision is approved for deferral yet. Product decisions in `docs/OPEN_QUESTIONS.md` must receive an owner, decision, date, and release impact. Before launch, record each unresolved item as either resolved or explicitly deferred with approver, rationale, mitigation, and review date. Acceptance remains unmet until the gates above are closed and CI is green.
