# 0004. Use short access tokens, refresh cookies, CSRF tokens and TOTP for senior administrators

- Status: Accepted
- Date: 2026-12-20

## Context

Accounts hold caste, income and identity documents. Students share phones; administrators decide
benefits. The two apps call the API from their own origins.

## Decision

- Sign-in returns a 15-minute JWT access token kept in memory and sets an httpOnly refresh cookie
  (7 days, or 30 with "remember me") scoped to `/api`.
- State-changing requests from browsers carry a double-submit CSRF token (cookie plus
  `X-CSRF-Token` header) and must come from a trusted origin.
- Students prove the phone with a one-time SMS code at every sign-in.
- State and Super Admins add an authenticator (TOTP) code; secrets are encrypted with
  `TOTP_ENCRYPTION_KEY`. ITDA Admins are limited by `ADMIN_IP_ALLOWLIST` and session timeout.
- Sign-in is rate limited per IP and accounts lock after five wrong passwords.

## Consequences

- A stolen access token is useful for 15 minutes at most; rotating `JWT_REFRESH_SECRET` signs
  everyone out.
- Load tests need [`LOAD_TEST_MODE`](../feature-flags.md#load_test_mode) and `OTP_MODE=test`
  outside production.
- Development can skip TOTP only with `ADMIN_MFA_DISABLED`, which configuration refuses outside
  development and test.

## Alternatives considered

- Long-lived tokens in `localStorage`: exposed to any script injection.
- Server sessions: would need sticky sessions or a session store across instances.
