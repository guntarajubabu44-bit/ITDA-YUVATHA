import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { handlers } from './handlers'

const server = setupServer(...handlers)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

async function postJson(path, body) {
  return fetch(`http://localhost/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('demo authentication handlers', () => {
  it('accepts the mobile/email identifier used by the login form and verifies its OTP', async () => {
    const loginResponse = await postJson('/auth/login', {
      identifier: '7569321928',
      password: 'demo',
    })
    expect(loginResponse.status).toBe(200)
    const challenge = await loginResponse.json()

    const verifyResponse = await postJson('/auth/otp/verify', {
      challengeId: challenge.challengeId,
      code: '123456',
    })
    expect(verifyResponse.status).toBe(200)
    const session = await verifyResponse.json()
    expect(session.user.role).toBe('youth')
    expect(session.accessToken).toBe('demo-youth-session-token')
  })

  it('provides a demo OTP when the student chooses OTP-only login', async () => {
    const response = await postJson('/auth/otp/login', {
      identifier: 'student@example.com',
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      testOtp: '123456',
    })
  })
})
