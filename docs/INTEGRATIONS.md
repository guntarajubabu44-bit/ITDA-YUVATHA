# Integrations and trust

## Current approval state

`docs/OPEN_QUESTIONS.md` contains no approval for a partner endpoint, credentials, data-processing agreement, or exchange scope. Therefore all upstream integrations are disabled by default and every adapter has no transport configured. Setting an enable flag alone does not create a network connection: the adapter returns `unconfigured` until an approved transport is supplied. Do not add unofficial, scraped, or reverse-engineered endpoints.

The adapters in `Backend/src/integrations/` expose bounded timeout/retry behavior and a circuit breaker. Stub results and partner-link metadata are optional; callers must treat unavailable results as an empty feature and continue the core flow.

| Partner | Intended use | Data that could be exchanged after approval | Consent | Current behavior / failure |
| --- | --- | --- | --- | --- |
| Naipunyam | Deep links and matching course/job listings; optional profile sync only if officially supported | Minimal course/job matching criteria; profile sync scope is not approved | Explicit opt-in required before any profile sync | No upstream calls; empty/unconfigured result |
| National Career Service | Deep links; job feed only if an official API is identified | Public job query criteria; no youth identity by default | No personal data needed for public feed; confirm terms before enabling | No upstream calls; empty/unconfigured result |
| Skill India Digital | Deep links; credentials only if an official API is identified | Requested credential type and provider response; do not persist document numbers | Explicit consent before credential retrieval | No upstream calls; consent gate plus unconfigured result |
| DigiLocker | User-initiated, narrowly scoped document import through official API | Requested document types and provider authorization result; never request/store Aadhaar number | Explicit, purpose-specific user consent and official provider authorization | No upstream calls; endpoint stays unavailable until approved provider adapter is configured |

## Configuration and failure behavior

All `INTEGRATION_*_ENABLED` variables default to `false`. `INTEGRATION_TIMEOUT_MS` defaults to 2500 ms and `INTEGRATION_RETRIES` to one retry (maximum three). The shared adapter opens its breaker after repeated failures and permits a half-open probe after cooldown. Test transports are injected directly; production transports must be reviewed and approved before being added. Integration errors must not fail registration, browsing, applications, or other core services.

Partner listings on an opportunity are optional, curated HTTPS links maintained by an authorized publisher. They are not fetched or validated against partner services at request time. The UI hides the strip when no listing is present.

## Documents and trust

Locally uploaded opportunity PDFs receive a SHA-256 checksum at upload. The checksum is evidence for the exact uploaded bytes, not a claim that the issuing agency verified the file. Existing notices without a checksum remain valid and show no checksum in the interface.

Verified ITDA notices show the verified ITDA and, when the creator is an ITDA admin, the publishing user's name. Reports create ITDA-scoped support tickets and set a configurable SLA deadline (`NOTICE_REPORT_SLA_HOURS`, default 48 hours pending owner approval). Any report displays a neutral review warning; it is not an automatic fraud finding. The warning clears only through an authorized review workflow, which remains a TODO pending the approved review/closure process.

Safety tips are available at `/safety` in Telugu and English. They state that no official notice asks for payment and advise youth not to share OTPs or bank details.

## Employer portal

The optional employer portal remains disabled (`PARTNER_EMPLOYERS_ENABLED=false`) and has no submission endpoint. Open questions do not approve private-employer verification, data scope, or the maker-checker transitions required to approve partner jobs. Implement only after those decisions and a shared approval state machine are documented.

## TODOs before enabling a real integration

Record an owner, approval date, official API documentation/base URL, credentials and secret rotation owner, allowed fields, user consent copy/version, retention/deletion rules, rate limits, provider outage behavior, and a reviewed transport/test double in `docs/OPEN_QUESTIONS.md`. DigiLocker approval must specify authorized document types and whether verification results alone are retained. Never store Aadhaar or certificate numbers unless a separately approved lawful flow expressly requires it.
