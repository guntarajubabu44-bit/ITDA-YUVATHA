// Shared helpers for the k6 load tests. See load/README.md for how to run them.
import http from 'k6/http'
import { check, fail } from 'k6'

export const env = {
  // The API origin (the server, or a site that proxies /api to it).
  apiUrl: (__ENV.API_URL || 'http://localhost:5000').replace(/\/$/, ''),
  // Origins the server trusts (CLIENT_STUDENT_URL and CLIENT_ADMIN_URL). CSRF checks need them.
  studentOrigin: __ENV.STUDENT_ORIGIN || 'http://localhost:5174',
  adminOrigin: __ENV.ADMIN_ORIGIN || 'http://localhost:5173',
  // Seeded by `SEED_LOAD_STUDENTS=<n> npm run seed:demo -w server`.
  loadStudents: Number(__ENV.LOAD_STUDENTS || 50),
  studentPassword: __ENV.SEED_STUDENT_PASSWORD,
  // The seeded Paderu ITDA admin: ITDA admins have no authenticator step, so this also works on
  // staging, where ADMIN_MFA_DISABLED is refused.
  adminIdentifier: __ENV.ADMIN_IDENTIFIER || '+919999990003',
  adminRole: __ENV.ADMIN_ROLE || 'itda_admin',
  adminPassword: __ENV.SEED_ADMIN_PASSWORD,
}

export function requireSecrets() {
  if (!env.studentPassword || !env.adminPassword) {
    fail('Set SEED_STUDENT_PASSWORD and SEED_ADMIN_PASSWORD to the values the demo seed used.')
  }
}

export function loadStudentEmail(number) {
  return `loadtest${String(number).padStart(5, '0')}@yuvatha.example`
}

const json = (body) => JSON.stringify(body)

function csrf(path, origin) {
  const response = http.get(`${env.apiUrl}${path}`, {
    headers: { Origin: origin },
    tags: { name: 'csrf-token' },
  })
  check(response, { 'csrf token issued': (r) => r.status === 200 })
  return response.json('csrfToken')
}

// Student sign-in: password, then the one-time code. The server returns the code itself when
// OTP_MODE=test (never in production), which is what lets a load test complete the flow.
export function studentLogin(email) {
  const headers = { 'Content-Type': 'application/json', Origin: env.studentOrigin }
  const challenge = http.post(
    `${env.apiUrl}/api/auth/login`,
    json({ identifier: email, password: env.studentPassword }),
    { headers, tags: { name: 'POST /api/auth/login' } },
  )
  if (
    !check(challenge, { 'login: challenge issued': (r) => r.status === 200 && r.json('testOtp') })
  )
    return null

  const token = csrf('/api/security/csrf-token', env.studentOrigin)
  const session = http.post(
    `${env.apiUrl}/api/auth/otp/verify`,
    json({ challengeId: challenge.json('challengeId'), code: challenge.json('testOtp') }),
    { headers: { ...headers, 'X-CSRF-Token': token }, tags: { name: 'POST /api/auth/otp/verify' } },
  )
  if (
    !check(session, { 'login: session issued': (r) => r.status === 200 && r.json('accessToken') })
  )
    return null
  return session.json('accessToken')
}

// Administrator sign-in. A State or Super Admin needs ADMIN_MFA_DISABLED=true (development only).
export function adminLogin() {
  const token = csrf('/api/admin-auth/csrf-token', env.adminOrigin)
  const response = http.post(
    `${env.apiUrl}/api/admin-auth/login`,
    json({ identifier: env.adminIdentifier, password: env.adminPassword, role: env.adminRole }),
    {
      headers: {
        'Content-Type': 'application/json',
        Origin: env.adminOrigin,
        'X-CSRF-Token': token,
      },
      tags: { name: 'POST /api/admin-auth/login' },
    },
  )
  if (
    !check(response, {
      'admin login: session issued': (r) => r.status === 200 && r.json('accessToken'),
    })
  )
    fail(`Administrator sign-in failed (${response.status}): ${response.body}`)
  return response.json('accessToken')
}

export const bearer = (accessToken) => ({ Authorization: `Bearer ${accessToken}` })

// The smallest file the upload check accepts as a PDF.
export const samplePdf = '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'
