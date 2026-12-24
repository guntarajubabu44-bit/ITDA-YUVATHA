# Security review checklist

Status key: **Pass evidence** means a matching automated test exists; it does not replace production configuration review. **Open** means release evidence is still required.

| Control | Status / evidence | Required release evidence / owner |
|---|---|---|
| Authentication on every protected endpoint | Open. Auth middleware exists; backend health and integration tests cover selected paths. | Route-by-route endpoint inventory, unauthenticated negative tests, token expiry/refresh/revocation review. Backend owner. |
| Authorization and role checks | Partial. `admin.test.js`, `location.test.js`, `opportunity.test.js`, `application.test.js`, and `analytics.test.js` cover representative roles. | Verify every route and object operation; review cross-user access and exports. Backend/security owner. |
| ITDA scope isolation | Partial. Admin, opportunity, analytics and location tests include scope cases. | Endpoint-by-endpoint two-ITDA matrix including IDs in body/query/path, bulk actions, exports, sockets, and support. Backend/security owner. |
| General and endpoint rate limits | Open. Rate limiter middleware and configurable general limits exist. | Confirm deployment proxy/IP behavior and per-route thresholds; load and abuse tests with alerts. Operations/security. |
| OTP brute-force and resend limits | Open. | Verify per-mobile, per-IP, device and global attempt/resend limits, lockout/expiry behavior, and provider spend caps with automated abuse tests. Auth owner. |
| File upload validation | Partial. `phase11.test.js` covers spoofed PDF magic bytes; opportunity tests cover valid/invalid PDF. | Review size, MIME, magic bytes, parser safety, storage ACL, malware policy, filename handling, and download authorization. Security owner. |
| NoSQL injection | Partial. `phase11.test.js` checks operator sanitization. | Add route-level adversarial tests for all query/body inputs, aggregation paths, sort/filter fields, and nested values. Backend owner. |
| XSS | Partial. `phase11.test.js` checks script sanitization. | Test stored/reflected content in all rendered fields, URL schemes, exports, and admin views; verify safe rendering. Frontend/security owner. |
| Secrets scanning | Open. | Run a repository history and current-tree secrets scan; rotate any exposed credentials and attach result. Release engineer. |
| CSP and security headers | Open. Helmet and static frontend `_headers` are present. | Verify effective deployed CSP and headers on every response, including API/docs/assets; remove unsafe allowances. Security/operations. |
| CORS | Open. | Verify production allowlist and credential behavior against actual deployment origins. Operations. |
| Dependency audit | Open. | Run current frontend/backend lockfile audits, triage exploitable findings, record exceptions and dates. Release engineer. |
| Log redaction | Open. Logger and request logging exist. | Inspect representative auth, OTP, upload, provider-failure and export logs; prove tokens, OTPs, phone numbers and message bodies are redacted. Security/operations. |
| Backup and restore | Open. | Record encrypted backup configuration, retention, RPO/RTO, and dated restore drill with integrity checks. Operations/data owner. |

## Review record

- Review date: pending
- Commit reviewed: pending
- Reviewers: pending
- Deployment environment: pending
- Exceptions and expiry dates: none recorded; do not treat missing evidence as an approved exception.

Do not sign off while a required row is open. Attach links or artifacts for tests, scans, configuration checks, and restore evidence.
