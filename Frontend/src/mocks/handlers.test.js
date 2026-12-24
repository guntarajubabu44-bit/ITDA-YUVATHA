import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { handlers } from './handlers'

const server = setupServer(...handlers)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('demo registration and profile flow', () => {
  it('registers once, verifies without a session, then completes a separate profile after login', async () => {
    const request = async (path, body, method = 'POST') => fetch(`http://localhost/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    const registration = await request('/auth/register', {
      fullName: 'Demo Applicant',
      mobile: '9876543210',
      email: 'demo.applicant@example.com',
      password: 'secure-password',
    })
    expect(registration.status).toBe(201)
    const registrationChallenge = await registration.json()

    const registrationVerification = await request('/auth/otp/verify', {
      challengeId: registrationChallenge.challengeId,
      code: '123456',
    })
    const verifiedRegistration = await registrationVerification.json()
    expect(verifiedRegistration).toEqual({ registered: true })
    expect(verifiedRegistration.accessToken).toBeUndefined()

    const duplicate = await request('/auth/register', {
      fullName: 'Duplicate Applicant',
      mobile: '9876543210',
      password: 'secure-password',
    })
    expect(duplicate.status).toBe(409)

    const login = await request('/auth/login', {
      identifier: '9876543210',
      password: 'secure-password',
    })
    const loginChallenge = await login.json()
    const loginVerification = await request('/auth/otp/verify', {
      challengeId: loginChallenge.challengeId,
      code: '123456',
    })
    const session = await loginVerification.json()
    expect(session.accessToken).toBeTruthy()
    expect(session.user.profileComplete).toBe(false)

    const profileBeforeCompletion = await fetch('http://localhost/api/youth/profile')
    expect((await profileBeforeCompletion.json()).profileComplete).toBe(false)

    const profileUpdate = await request('/youth/profile', {
      fullName: 'Demo Applicant',
      email: 'demo.applicant@example.com',
      dateOfBirth: '2000-01-01',
      gender: 'female',
      district: 'Alluri Sitharama Raju',
      itdaId: 'paderu',
      itdaSlug: 'paderu',
      mandalId: 'madanapalle',
      villageId: 'village-1',
      village: 'Demo Village',
      category: 'ST',
      qualification: 'Intermediate',
      address: 'Demo residential address',
      interests: ['education'],
    }, 'PATCH')
    expect(profileUpdate.status).toBe(200)
    expect((await profileUpdate.json()).profileComplete).toBe(true)

    const savedProfile = await fetch('http://localhost/api/youth/profile')
    const profile = await savedProfile.json()
    expect(profile.fullName).toBe('Demo Applicant')
    expect(profile.category).toBe('ST')
    expect(profile.address).toBe('Demo residential address')
    expect(profile.profileComplete).toBe(true)
  })

  it('allows one protected first Super Admin setup and closes it afterward', async () => {
    const status = await fetch('http://localhost/api/admin-auth/super-admin-setup-status')
    expect((await status.json()).available).toBe(true)

    const registration = await fetch('http://localhost/api/admin-auth/super-admin-setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Demo Super Admin',
        mobile: '9876543210',
        email: 'demo.super-admin@example.com',
        password: 'secure-admin-password',
        setupToken: 'demo-super-admin-setup-token',
      }),
    })
    expect(registration.status).toBe(201)

    const closedStatus = await fetch('http://localhost/api/admin-auth/super-admin-setup-status')
    expect((await closedStatus.json()).available).toBe(false)

    const secondRegistration = await fetch('http://localhost/api/admin-auth/super-admin-setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Another Super Admin',
        mobile: '9876543211',
        password: 'secure-admin-password',
        setupToken: 'demo-super-admin-setup-token',
      }),
    })
    expect(secondRegistration.status).toBe(409)
  })
})
