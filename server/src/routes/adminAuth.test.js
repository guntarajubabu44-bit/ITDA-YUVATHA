import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)

const { default: app } = await import('../app.js')
let server

before(async () => {
  server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

test('issues an admin CSRF cookie when a same-origin GET has no Origin header', async () => {
  const baseUrl = `http://127.0.0.1:${server.address().port}`
  const csrfResponse = await fetch(`${baseUrl}/api/admin-auth/csrf-token`)
  const csrfBody = await csrfResponse.json()
  const csrfCookie = csrfResponse.headers.get('set-cookie')

  assert.equal(csrfResponse.status, 200)
  assert.match(csrfCookie, /yuvatha_csrf_student=/)

  const token = csrfBody.data.csrfToken
  const refreshResponse = await fetch(`${baseUrl}/api/admin-auth/refresh`, {
    method: 'POST',
    headers: {
      origin: 'http://localhost:5173',
      cookie: `yuvatha_csrf_student=${token}`,
      'content-type': 'application/json',
      'x-csrf-token': token,
    },
    body: '{}',
  })

  assert.equal(refreshResponse.status, 401)
  const refreshBody = await refreshResponse.json()
  assert.match(refreshBody.message, /session has expired/i)
})

test('accepts the shared same-origin CSRF token for student refresh', async () => {
  const baseUrl = `http://127.0.0.1:${server.address().port}`
  const csrfResponse = await fetch(`${baseUrl}/api/security/csrf-token`, {
    headers: { origin: 'http://localhost:5173' },
  })
  const csrfBody = await csrfResponse.json()
  const csrfCookie = csrfResponse.headers.get('set-cookie')

  assert.equal(csrfResponse.status, 200)
  assert.match(csrfCookie, /yuvatha_csrf_student=/)

  const token = csrfBody.data.csrfToken
  const refreshResponse = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: {
      origin: 'http://localhost:5173',
      cookie: `yuvatha_csrf_student=${token}`,
      'content-type': 'application/json',
      'x-csrf-token': token,
    },
    body: '{}',
  })

  assert.equal(refreshResponse.status, 401)
  const refreshBody = await refreshResponse.json()
  assert.match(refreshBody.message, /session has expired/i)
})

test('requires the one-time setup token and an authenticated Super Admin for account creation', async () => {
  const baseUrl = `http://127.0.0.1:${server.address().port}`
  const csrfResponse = await fetch(`${baseUrl}/api/admin-auth/csrf-token`, {
    headers: { origin: 'http://localhost:5173' },
  })
  const csrfBody = await csrfResponse.json()
  const token = csrfBody.data.csrfToken
  const cookie = csrfResponse.headers.get('set-cookie').split(';', 1)[0]
  const headers = {
    origin: 'http://localhost:5173',
    cookie,
    'x-csrf-token': token,
    'content-type': 'application/json',
  }

  const setupResponse = await fetch(`${baseUrl}/api/admin-auth/super-admin-setup`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ setupToken: 'invalid-setup-token' }),
  })
  assert.equal(setupResponse.status, 403)

  const inviteResponse = await fetch(`${baseUrl}/api/admin-auth/super-admins`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  })
  assert.equal(inviteResponse.status, 401)
})
