import { afterEach, describe, expect, jest, test } from '@jest/globals'
import bcrypt from 'bcrypt'
import request from 'supertest'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)
process.env.TOTP_ENCRYPTION_KEY = 'd'.repeat(32)
process.env.ADMIN_IP_ALLOWLIST = '127.0.0.1'
// Keep the real 2FA rules under test even if a local server/.env turns them off.
process.env.ADMIN_MFA_DISABLED = 'false'
process.env.CLIENT_STUDENT_URL = 'http://localhost:5174'
process.env.CLIENT_ADMIN_URL = 'http://localhost:5173'

const [
  { default: app },
  { default: User },
  { default: AuditLog },
  { default: State },
  { default: Itda },
  { default: StudentProfile },
  { adminIpAllowlist },
  auth,
  totp,
] = await Promise.all([
  import('../src/app.js'),
  import('../src/models/User.js'),
  import('../src/models/AuditLog.js'),
  import('../src/models/State.js'),
  import('../src/models/Itda.js'),
  import('../src/models/StudentProfile.js'),
  import('../src/middleware/adminIpAllowlist.js'),
  import('../src/utils/auth.js'),
  import('../src/services/totp.js'),
])

const stateId = '507f1f77bcf86cd799439011'
const itdaId = '507f1f77bcf86cd799439012'
const roles = ['student', 'youth', 'itda_admin', 'state_admin', 'super_admin']
const groups = [
  { path: '/api/youth/profile', allowed: ['student', 'youth'], status: 200 },
  { path: '/api/student/profile', allowed: ['student', 'youth'], status: 200 },
  { path: '/api/super/__rbac_probe', allowed: ['super_admin'], status: 404 },
  { path: '/api/state/__rbac_probe', allowed: ['state_admin'], status: 404 },
  { path: '/api/itda/__rbac_probe', allowed: ['itda_admin'], status: 404 },
  {
    path: '/api/reports/__rbac_probe',
    allowed: ['itda_admin', 'state_admin', 'super_admin'],
    status: 404,
  },
  {
    path: '/api/admin/__rbac_probe',
    allowed: ['itda_admin', 'state_admin', 'super_admin'],
    status: 404,
  },
]

function queryResult(value) {
  const query = {
    select: () => query,
    lean: async () => value,
  }
  return query
}

function userFor(role, id = '507f1f77bcf86cd799439013') {
  return {
    _id: id,
    fullName: 'Test Admin',
    mobile: '+919999990001',
    role,
    status: 'active',
    isActive: true,
    isVerified: true,
    tokenVersion: 0,
    totpEnabled: ['state_admin', 'super_admin'].includes(role),
    adminSessionLastActivityAt: new Date(),
    assignedState: stateId,
    assignedItda: itdaId,
    itdaId: 'paderu',
  }
}

function tokenFor(role) {
  const isAdmin = ['itda_admin', 'state_admin', 'super_admin'].includes(role)
  return auth.issueAccessToken(
    { _id: '507f1f77bcf86cd799439013', role, tokenVersion: 0 },
    isAdmin ? 'admin' : 'student',
    { mfa: ['state_admin', 'super_admin'].includes(role) },
  )
}

async function csrfAgent(origin = 'http://localhost:5174') {
  const agent = request.agent(app)
  const response = await agent.get('/api/security/csrf-token').set('Origin', origin)
  return { agent, token: response.body.data.csrfToken, origin }
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('security headers, CORS, and CSRF', () => {
  test('sends Helmet headers and only permits the configured client origins', async () => {
    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:5173')
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    expect(allowed.headers['x-content-type-options']).toBe('nosniff')

    const denied = await request(app).get('/api/health').set('Origin', 'https://untrusted.example')
    expect(denied.status).toBe(403)
    expect(denied.headers['access-control-allow-origin']).toBeUndefined()
  })

  test('requires a signed double-submit CSRF token for refresh-cookie actions', async () => {
    const { agent, token, origin } = await csrfAgent()
    const secondTokenResponse = await agent.get('/api/security/csrf-token').set('Origin', origin)
    expect(secondTokenResponse.body.data.csrfToken).toBe(token)

    const missingHeader = await agent.post('/api/auth/refresh').set('Origin', origin).send({})
    expect(missingHeader.status).toBe(403)

    const validHeader = await agent
      .post('/api/auth/refresh')
      .set('Origin', origin)
      .set('X-CSRF-Token', token)
      .send({})
    expect(validHeader.status).toBe(401)
  })

  test('blocks administrator requests outside the configured IP allowlist', () => {
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() }
    const next = jest.fn()
    adminIpAllowlist({ ip: '198.51.100.20' }, response, next)
    expect(response.status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()
  })

  test('rejects JSON request bodies larger than the configured limit', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send({ payload: 'x'.repeat(1_100_000) })
    expect(response.status).toBe(413)
  })
})

describe('admin authentication and 2FA', () => {
  test('requires first-time TOTP enrollment and then issues a protected session', async () => {
    const passwordHash = await bcrypt.hash('correct-horse-battery-staple', 12)
    const account = {
      ...userFor('super_admin'),
      passwordHash,
      email: 'admin@example.test',
      loginId: 'SUP-ADMIN001',
      save: jest.fn().mockResolvedValue(undefined),
    }
    jest.spyOn(User, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue(account),
    })
    jest.spyOn(User, 'findById').mockReturnValue({
      select: jest.fn().mockResolvedValue(account),
    })
    jest.spyOn(AuditLog, 'create').mockResolvedValue({})

    const { agent, token, origin } = await csrfAgent()
    const login = await agent
      .post('/api/admin-auth/login')
      .set('Origin', origin)
      .set('X-CSRF-Token', token)
      .send({
        identifier: account.loginId,
        role: 'super_admin',
        password: 'correct-horse-battery-staple',
      })

    expect(login.status).toBe(200)
    expect(login.body.data.requiresTwoFactor).toBe(true)
    expect(login.body.data.setupRequired).toBe(true)
    expect(User.findOne).toHaveBeenCalledWith({ $or: [{ loginId: account.loginId }] })

    const setup = await agent
      .post('/api/admin-auth/2fa/setup')
      .set('Origin', origin)
      .set('X-CSRF-Token', token)
      .send({ challengeToken: login.body.data.challengeToken })
    expect(setup.status).toBe(200)
    expect(setup.body.data.authenticatorUri).toContain('otpauth://totp/')

    const encryptedSecret = account.totpSetupSecretEncrypted
    const secret = totp.decryptTotpSecret(encryptedSecret)
    const enabled = await agent
      .post('/api/admin-auth/2fa/enable')
      .set('Origin', origin)
      .set('X-CSRF-Token', token)
      .send({
        challengeToken: login.body.data.challengeToken,
        code: totp.generateTotpCode(secret),
      })

    expect(enabled.status).toBe(200)
    expect(enabled.body.data.user.role).toBe('super_admin')
    expect(enabled.body.data.user.twoFactorEnabled).toBe(true)
    expect(enabled.headers['set-cookie'].join(';')).toMatch(/yuvatha_admin_refresh=.*HttpOnly/i)
  })

  test('returns a masked mobile number for administrator sessions', () => {
    expect(auth.publicUser(userFor('state_admin')).mobile).toBe('+91******0001')
    expect(auth.publicUser({ ...userFor('student'), mobile: '+919876543210' }).mobile).toBe(
      '+919876543210',
    )
  })
})

describe('role-to-route-group authorization matrix', () => {
  test.each(roles)('%s cannot cross into another role group', async (role) => {
    const user = userFor(role)
    jest.spyOn(User, 'findById').mockResolvedValue(user)
    const profileQuery = {
      populate: () => profileQuery,
      lean: async () => null,
      then: (resolve, reject) => Promise.resolve(null).then(resolve, reject),
    }
    jest.spyOn(StudentProfile, 'findOne').mockReturnValue(profileQuery)
    jest.spyOn(State, 'findById').mockReturnValue(queryResult({ _id: stateId, code: 'AP' }))
    jest
      .spyOn(Itda, 'findById')
      .mockReturnValue(queryResult({ _id: itdaId, code: 'paderu', stateId }))
    jest.spyOn(Itda, 'find').mockReturnValue(queryResult([{ _id: itdaId, code: 'paderu' }]))

    const token = tokenFor(role)
    for (const group of groups) {
      const response = await request(app).get(group.path).set('Authorization', `Bearer ${token}`)
      const expectedStatus = group.allowed.includes(role) ? group.status : 403
      expect(response.status).toBe(expectedStatus)
    }
  })

  test.each(roles.filter((role) => role !== 'itda_admin'))(
    '%s cannot access ITDA scheme management',
    async (role) => {
      jest.spyOn(User, 'findById').mockResolvedValue(userFor(role))
      const response = await request(app)
        .get('/api/itda/managed-schemes')
        .set('Authorization', `Bearer ${tokenFor(role)}`)
      expect(response.status).toBe(403)
    },
  )

  test('ends an administrator session after the inactivity limit', async () => {
    const user = {
      ...userFor('super_admin'),
      adminSessionLastActivityAt: new Date(Date.now() - 31 * 60 * 1000),
      save: jest.fn().mockResolvedValue(undefined),
    }
    jest.spyOn(User, 'findById').mockResolvedValue(user)
    const response = await request(app)
      .get('/api/super/__rbac_probe')
      .set('Authorization', `Bearer ${tokenFor('super_admin')}`)
    expect(response.status).toBe(401)
    expect(user.tokenVersion).toBe(1)
  })
})
