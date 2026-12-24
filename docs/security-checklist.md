# Yuvatha security checklist

## Application controls

| Area                 | Control                                                                                                                                                           | Status                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| HTTP headers         | Helmet security headers, including content-type sniffing protection                                                                                               | Implemented                                |
| Cross-origin access  | Credentialed CORS accepts only `CLIENT_STUDENT_URL` and `CLIENT_ADMIN_URL`; requests with other `Origin` values are rejected                                      | Implemented                                |
| Cookie CSRF          | Signed double-submit CSRF token required for OTP verification, administrator login/2FA, refresh, and logout                                                       | Implemented                                |
| Injection / XSS      | Mongo operator removal and XSS sanitization run before route handlers                                                                                             | Implemented                                |
| Request size         | JSON and URL-encoded bodies limited to 1 MB; text bodies limited to 2 MB; uploads are separately limited                                                          | Implemented                                |
| Upload validation    | MIME type, extension, size, and PDF/JPEG/PNG signatures are checked; generated UUID names are stored under `server/private-uploads/`, outside the public web root | Implemented                                |
| Virus scanning       | `configureVirusScanner` is the adapter hook. Development can proceed without a scanner; production uploads return 503 until a scanner adapter is configured       | Hook present; scanner integration required |
| Admin network access | Optional exact-IP allowlist via `ADMIN_IP_ALLOWLIST`; empty means no IP restriction                                                                               | Implemented                                |
| Admin MFA            | Super Admin and State Admin must enroll and use TOTP; secrets are encrypted at rest with `TOTP_ENCRYPTION_KEY`                                                    | Implemented                                |
| Admin inactivity     | 30-minute inactivity timeout by default; configurable from 5 minutes to 24 hours                                                                                  | Implemented                                |
| Personal data        | Full Aadhaar is not stored. Students can see their own mobile; ITDA staff see in-scope student mobile for local case work; State Admin views mask student mobile  | Implemented                                |

Use different randomly generated values for `JWT_SECRET`, `JWT_REFRESH_SECRET`, `OTP_PEPPER`, and `TOTP_ENCRYPTION_KEY`. Preserve the TOTP encryption key across deployments; rotating it requires administrators to enroll again. Configure TLS in production. Do not trust proxy-supplied client IPs unless the reverse proxy is explicitly configured as trusted.

The local CSV import validates the extension, MIME type, UTF-8 encoding, binary bytes, and size. CSV files are parsed in memory and are not persisted.

## RBAC route matrix

`✓` means the role may enter the route group, subject to its assigned scope. `—` means the API must reject access with HTTP 403 (or 401 when no valid token is supplied). Reports are intentionally shared across administrator roles.

| Role            | Student `/api/youth/*` | Super `/api/super/*`        | State `/api/state/*`  | ITDA `/api/itda/*`   | Reports `/api/reports/*`     | Shared admin `/api/admin/*` |
| --------------- | ---------------------- | --------------------------- | --------------------- | -------------------- | ---------------------------- | --------------------------- |
| Student / Youth | ✓ own account          | —                           | —                     | —                    | —                            | —                           |
| ITDA Admin      | —                      | —                           | —                     | ✓ assigned ITDA only | ✓ assigned ITDA only         | ✓ server-scoped             |
| State Admin     | —                      | —                           | ✓ assigned state only | —                    | ✓ assigned state only        | ✓ server-scoped             |
| Super Admin     | —                      | ✓ all authorized admin data | —                     | —                    | ✓ all authorized report data | ✓ authorized admin data     |

The `server/jest/security.jest.js` Supertest matrix exercises every role against each route group. The route-group tests deliberately request an unknown child path for roles that pass authorization, so authorization is tested without requiring application records.

## Tests

```sh
npm run test:node -w server
npm run test:jest -w server
npm test
npm run lint
```
