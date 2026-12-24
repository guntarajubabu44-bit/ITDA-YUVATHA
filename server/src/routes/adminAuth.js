import { Router } from 'express'
import bcrypt from 'bcrypt'
import { rateLimit } from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import AuditLog from '../models/AuditLog.js'
import Itda from '../models/Itda.js'
import State from '../models/State.js'
import SuperAdminSetup from '../models/SuperAdminSetup.js'
import OtpChallenge from '../models/OtpChallenge.js'
import User from '../models/User.js'
import { authenticateAdmin, authorizeRoles } from '../middleware/authenticate.js'
import { adminIpAllowlist } from '../middleware/adminIpAllowlist.js'
import { issueAdminCsrfToken, requireCsrf } from '../middleware/csrf.js'
import { config } from '../config/env.js'
import { issueSession, rotateSession, revokeSession } from '../services/authSessions.js'
import { generateAdminLoginId } from '../services/adminCredentials.js'
import { emitAdminAccountsChanged } from '../services/adminEvents.js'
import { createMsg91Client } from '../services/msg91.js'
import { createOtpChallenge } from './auth.js'
import {
  authenticatorUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpSecret,
  verifyTotpCode,
} from '../services/totp.js'
import {
  isAdminRole,
  hashOtp,
  normalizeAdminMobile,
  publicUser,
  secureEquals,
} from '../utils/auth.js'

const router = Router()
router.use(adminIpAllowlist)
const msg91 = createMsg91Client({
  authKey: config.msg91AuthKey,
  templateId: config.msg91TemplateId,
})
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  // Count only failed attempts: brute-force guessing is still capped at five per
  // window, but administrators who sign in successfully are never locked out.
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many administrator login attempts. Try again in 15 minutes.' },
  skip: () => config.loadTestMode,
})
const setupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many setup attempts. Try again in 15 minutes.' },
})
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many password reset attempts. Try again later.' },
})
const dummyPasswordHash = bcrypt.hash('not-a-valid-yuvatha-account-password', 12)
const elevatedAdminRoles = new Set(['super_admin', 'state_admin'])

async function writeLoginAudit(request, user, success, stage = '') {
  if (!user) return
  await AuditLog.create({
    actorId: user._id,
    role: user.role,
    action: success
      ? 'admin.login.success'
      : stage
        ? `admin.login.${stage}`
        : 'admin.login.failure',
    entity: 'User',
    entityId: String(user._id),
    after: {
      authType: 'admin',
      success: success || stage === 'password_verified',
      ...(stage ? { stage } : {}),
    },
    ip: request.ip || '',
    userAgent: request.get('user-agent') || '',
  })
}

function createMfaChallenge(user, type, rememberMe = false) {
  return jwt.sign(
    {
      role: user.role,
      sessionVersion: user.tokenVersion || 0,
      type,
      authType: 'admin',
      rememberMe,
    },
    config.accessSecret,
    { audience: 'admin-mfa', subject: String(user._id), expiresIn: '10m' },
  )
}

async function getMfaUser(token, type) {
  let claims
  try {
    claims = jwt.verify(token, config.accessSecret, { audience: 'admin-mfa' })
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') return null
    throw error
  }
  if (claims.type !== type || claims.authType !== 'admin' || !elevatedAdminRoles.has(claims.role)) {
    return null
  }

  const user = await User.findById(claims.sub).select(
    '+totpSecretEncrypted +totpSetupSecretEncrypted',
  )
  if (
    !user ||
    !user.isActive ||
    user.status === 'blocked' ||
    !user.isVerified ||
    user.role !== claims.role ||
    (user.tokenVersion || 0) !== claims.sessionVersion
  ) {
    return null
  }
  return { user, rememberMe: claims.rememberMe === true }
}

async function recordFailedLogin(user) {
  const now = new Date()
  const updated = await User.findOneAndUpdate(
    { _id: user._id, $or: [{ lockUntil: null }, { lockUntil: { $lte: now } }] },
    { $inc: { failedLoginAttempts: 1 } },
    { new: true },
  )
  if (!updated) return true
  if (updated.failedLoginAttempts >= 5) {
    await User.updateOne(
      {
        _id: user._id,
        failedLoginAttempts: { $gte: 5 },
        $or: [{ lockUntil: null }, { lockUntil: { $lte: now } }],
      },
      { $set: { lockUntil: new Date(Date.now() + 15 * 60 * 1000) } },
    )
  }
  return updated.failedLoginAttempts >= 5
}

function validSuperAdminCredentials(body) {
  const values = body && typeof body === 'object' && !Array.isArray(body) ? body : {}
  const name = typeof values.name === 'string' ? values.name.trim() : ''
  const mobile = normalizeAdminMobile(values.mobile)
  const email = typeof values.email === 'string' ? values.email.trim().toLowerCase() : ''
  const password = typeof values.password === 'string' ? values.password : ''
  if (
    name.length < 2 ||
    name.length > 120 ||
    !mobile ||
    (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return null
  }
  return { name, mobile, email, password }
}

function adminIdentifierQuery(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const identifier = value.trim()
  const mobile = normalizeAdminMobile(identifier)
  const email = identifier.toLowerCase()
  const query = []
  if (mobile) query.push({ mobile })
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) query.push({ email })
  if (/^[a-z0-9][a-z0-9-]{2,31}$/i.test(identifier)) {
    query.push({ loginId: identifier.toUpperCase() })
  }
  return query.length ? { $or: query } : null
}

function validAdminPassword(password) {
  return (
    typeof password === 'string' &&
    password.length >= 12 &&
    Buffer.byteLength(password, 'utf8') <= 72
  )
}

router.get('/csrf-token', issueAdminCsrfToken)

router.get('/super-admin-setup-status', async (_request, response, next) => {
  try {
    const [existingSuperAdmin, setupClaim] = await Promise.all([
      User.exists({ role: 'super_admin' }),
      SuperAdminSetup.exists({ _id: 'initial-super-admin' }),
    ])
    return response.json({
      available: Boolean(config.superAdminSetupToken) && !existingSuperAdmin && !setupClaim,
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/super-admin-setup', requireCsrf, setupLimiter, async (request, response, next) => {
  const body = request.body && typeof request.body === 'object' ? request.body : {}
  const setupToken = typeof body.setupToken === 'string' ? body.setupToken : ''
  if (!config.superAdminSetupToken || !secureEquals(setupToken, config.superAdminSetupToken)) {
    return response
      .status(403)
      .json({ message: 'Initial Super Admin setup is unavailable or the setup token is invalid.' })
  }

  const credentials = validSuperAdminCredentials(body)
  if (!credentials) {
    return response.status(400).json({
      message:
        'Provide a valid name, Indian mobile number, optional email, and password of 12 to 72 UTF-8 bytes.',
    })
  }
  const { name, mobile, email, password } = credentials

  let reservation
  try {
    reservation = await SuperAdminSetup.create({ _id: 'initial-super-admin' })
  } catch (error) {
    if (error.code === 11000) {
      return response
        .status(409)
        .json({ message: 'Initial Super Admin setup has already been claimed.' })
    }
    return next(error)
  }

  try {
    if (await User.exists({ role: 'super_admin' })) {
      await reservation.deleteOne()
      return response.status(409).json({ message: 'A Super Admin account already exists.' })
    }
    const duplicateQuery = [{ mobile }]
    if (email) duplicateQuery.push({ email })
    if (await User.exists({ $or: duplicateQuery })) {
      await reservation.deleteOne()
      return response
        .status(409)
        .json({ message: 'An account already uses this mobile number or email address.' })
    }

    const user = await User.create({
      name,
      fullName: name,
      mobile,
      loginId: await generateAdminLoginId('super_admin'),
      ...(email ? { email } : {}),
      passwordHash: await bcrypt.hash(password, 12),
      role: 'super_admin',
      status: 'active',
      isActive: true,
      isVerified: true,
    })
    emitAdminAccountsChanged(request)
    return response.status(201).json({ user: publicUser(user) })
  } catch (error) {
    await SuperAdminSetup.deleteOne({ _id: 'initial-super-admin' })
    if (error.code === 11000) {
      return response
        .status(409)
        .json({ message: 'An account already uses this mobile number or email address.' })
    }
    return next(error)
  }
})

router.post('/login', requireCsrf, loginLimiter, async (request, response, next) => {
  try {
    const rawIdentifier = String(
      request.body.identifier || request.body.mobile || request.body.email || '',
    ).trim()
    const identifierQuery = adminIdentifierQuery(rawIdentifier)
    const requestedRole = request.body.role
    const validRequestedRole =
      requestedRole === undefined ||
      ['super_admin', 'state_admin', 'itda_admin'].includes(requestedRole)
    const user = identifierQuery
      ? await User.findOne(identifierQuery).select('+passwordHash +totpSecretEncrypted')
      : null
    const rawPassword = typeof request.body.password === 'string' ? request.body.password : ''
    const password = Buffer.byteLength(rawPassword, 'utf8') <= 72 ? rawPassword : ''
    const passwordMatches = await bcrypt.compare(
      password,
      user?.passwordHash || (await dummyPasswordHash),
    )
    const isAdmin = user && isAdminRole(user.role)

    if (isAdmin && user.lockUntil && user.lockUntil > new Date()) {
      await writeLoginAudit(request, user, false)
      return response.status(423).json({ message: 'Account locked. Try again in 15 minutes.' })
    }

    if (
      !isAdmin ||
      !validRequestedRole ||
      (requestedRole && user.role !== requestedRole) ||
      !user.isActive ||
      user.status === 'blocked' ||
      !user.isVerified ||
      !passwordMatches
    ) {
      const locked =
        isAdmin && user.isActive && user.status !== 'blocked' && !passwordMatches
          ? await recordFailedLogin(user)
          : false
      if (locked) {
        await writeLoginAudit(request, user, false)
        return response.status(423).json({ message: 'Account locked. Try again in 15 minutes.' })
      }
      await writeLoginAudit(request, user, false)
      return response.status(401).json({ message: 'The administrator credentials are incorrect.' })
    }

    // config validation refuses ADMIN_MFA_DISABLED outside development/test.
    if (elevatedAdminRoles.has(user.role) && !config.adminMfaDisabled) {
      await writeLoginAudit(request, user, false, 'password_verified')
      return response.json({
        requiresTwoFactor: true,
        setupRequired: !user.totpEnabled || !user.totpSecretEncrypted,
        challengeToken: createMfaChallenge(user, 'mfa_challenge', request.body.rememberMe === true),
      })
    }

    await writeLoginAudit(request, user, true)
    return response.json(
      await issueSession(user, response, 'admin', {
        rememberMe: request.body.rememberMe === true,
      }),
    )
  } catch (error) {
    return next(error)
  }
})

router.post(
  '/forgot-password',
  requireCsrf,
  passwordResetLimiter,
  async (request, response, next) => {
    try {
      const identifierQuery = adminIdentifierQuery(request.body.identifier)
      if (!['test', 'msg91'].includes(config.otpMode)) {
        return response
          .status(503)
          .json({ message: 'Administrator password recovery is not configured.' })
      }

      let testOtp
      if (identifierQuery) {
        const user = await User.findOne(identifierQuery)
        if (user && isAdminRole(user.role) && user.isActive && user.isVerified) {
          const challenge = await createOtpChallenge(user, 'forgot_password')
          testOtp = challenge.testOtp
        }
      }

      return response.status(202).json({
        message: 'If an active administrator account matches, a reset code has been sent.',
        ...(config.otpMode === 'test' && config.nodeEnv !== 'production'
          ? { testOtp: testOtp || null }
          : {}),
      })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/reset-password',
  requireCsrf,
  passwordResetLimiter,
  async (request, response, next) => {
    try {
      const identifierQuery = adminIdentifierQuery(request.body.identifier)
      const { code, newPassword } = request.body
      if (
        !identifierQuery ||
        !/^[0-9]{6}$/.test(String(code || '')) ||
        !validAdminPassword(newPassword)
      ) {
        return response.status(400).json({
          message:
            'Provide a valid account identifier, six-digit code, and password of at least 12 characters.',
        })
      }

      const user = await User.findOne(identifierQuery)
      const challenge =
        user && isAdminRole(user.role)
          ? await OtpChallenge.findOne({
              userId: user._id,
              purpose: 'forgot_password',
              consumedAt: null,
              expiresAt: { $gt: new Date() },
            }).sort({ createdAt: -1 })
          : null
      if (
        !user ||
        !isAdminRole(user.role) ||
        !user.isActive ||
        user.status === 'blocked' ||
        !user.isVerified ||
        !challenge ||
        challenge.attempts >= 5
      ) {
        return response
          .status(400)
          .json({ message: 'This password reset code is invalid or expired.' })
      }

      const validCode =
        challenge.provider === 'msg91'
          ? await msg91.verifyOtp(user.mobile, code)
          : secureEquals(challenge.codeHash, hashOtp(code))
      if (!validCode) {
        await OtpChallenge.updateOne(
          {
            _id: challenge._id,
            consumedAt: null,
            expiresAt: { $gt: new Date() },
            attempts: { $lt: 5 },
          },
          { $inc: { attempts: 1 } },
        )
        return response.status(400).json({ message: 'The verification code is incorrect.' })
      }

      const consumed = await OtpChallenge.updateOne(
        {
          _id: challenge._id,
          consumedAt: null,
          expiresAt: { $gt: new Date() },
          attempts: { $lt: 5 },
        },
        { $inc: { attempts: 1 }, $set: { consumedAt: new Date() } },
      )
      if (!consumed.matchedCount) {
        return response
          .status(400)
          .json({ message: 'This password reset code is invalid or expired.' })
      }

      user.passwordHash = await bcrypt.hash(newPassword, 12)
      user.refreshTokenHash = null
      user.tokenVersion = (user.tokenVersion || 0) + 1
      user.failedLoginAttempts = 0
      user.lockUntil = null
      await user.save()
      await AuditLog.create({
        actorId: user._id,
        role: user.role,
        action: 'admin.password.reset',
        entity: 'User',
        entityId: String(user._id),
        after: { authType: 'admin', success: true },
        ip: request.ip || '',
        userAgent: request.get('user-agent') || '',
      })
      return response.json({
        message: 'Administrator password reset successfully. Sign in with your new password.',
      })
    } catch (error) {
      return next(error)
    }
  },
)

router.post('/2fa/setup', requireCsrf, loginLimiter, async (request, response, next) => {
  try {
    const challenge = await getMfaUser(request.body.challengeToken, 'mfa_challenge')
    const user = challenge?.user
    if (!user || (user.totpEnabled && user.totpSecretEncrypted)) {
      return response.status(401).json({ message: 'The two-factor setup challenge is invalid.' })
    }
    const secret = generateTotpSecret()
    user.totpSetupSecretEncrypted = encryptTotpSecret(secret)
    await user.save()
    return response.json({
      secret,
      authenticatorUri: authenticatorUri(secret, user.mobile),
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/2fa/enable', requireCsrf, loginLimiter, async (request, response, next) => {
  try {
    const challenge = await getMfaUser(request.body.challengeToken, 'mfa_challenge')
    const user = challenge?.user
    if (!user || (user.totpEnabled && user.totpSecretEncrypted)) {
      return response.status(401).json({ message: 'The two-factor setup challenge is invalid.' })
    }
    if (!user.totpSetupSecretEncrypted) {
      return response
        .status(400)
        .json({ message: 'Start two-factor setup before verifying a code.' })
    }
    const secret = decryptTotpSecret(user.totpSetupSecretEncrypted)
    if (!verifyTotpCode(secret, String(request.body.code || ''))) {
      await writeLoginAudit(request, user, false, 'mfa_failure')
      return response.status(400).json({ message: 'The authenticator code is invalid.' })
    }
    user.totpSecretEncrypted = user.totpSetupSecretEncrypted
    user.totpSetupSecretEncrypted = null
    user.totpEnabled = true
    await user.save()
    await writeLoginAudit(request, user, true)
    return response.json(
      await issueSession(user, response, 'admin', {
        mfa: true,
        rememberMe: challenge.rememberMe,
      }),
    )
  } catch (error) {
    return next(error)
  }
})

router.post('/2fa/verify', requireCsrf, loginLimiter, async (request, response, next) => {
  try {
    const challenge = await getMfaUser(request.body.challengeToken, 'mfa_challenge')
    const user = challenge?.user
    if (!user || !user.totpEnabled || !user.totpSecretEncrypted) {
      return response.status(401).json({ message: 'The two-factor challenge is invalid.' })
    }
    const secret = decryptTotpSecret(user.totpSecretEncrypted)
    if (!verifyTotpCode(secret, String(request.body.code || ''))) {
      await writeLoginAudit(request, user, false, 'mfa_failure')
      return response.status(401).json({ message: 'The authenticator code is invalid.' })
    }
    await writeLoginAudit(request, user, true)
    return response.json(
      await issueSession(user, response, 'admin', {
        mfa: true,
        rememberMe: challenge.rememberMe,
      }),
    )
  } catch (error) {
    return next(error)
  }
})

router.post('/refresh', requireCsrf, async (request, response, next) => {
  try {
    const session = await rotateSession(request, response, 'admin')
    if (!session) {
      return response.status(401).json({ message: 'The administrator session has expired.' })
    }
    return response.json(session)
  } catch (error) {
    return next(error)
  }
})

router.post('/logout', requireCsrf, async (request, response, next) => {
  try {
    await revokeSession(request, response, 'admin')
    return response.json({ loggedOut: true })
  } catch (error) {
    return next(error)
  }
})

router.get('/me', authenticateAdmin, (request, response) => {
  return response.json({ user: publicUser(request.user) })
})

router.get(
  '/super-admins',
  authenticateAdmin,
  authorizeRoles('super_admin'),
  async (_request, response, next) => {
    try {
      const users = await User.find({ role: 'super_admin' })
        .select(
          'name fullName email mobile loginId status isActive isVerified totpEnabled createdAt',
        )
        .sort({ createdAt: 1 })
        .lean()
      return response.json({
        items: users.map((user) => ({
          id: String(user._id),
          name: user.fullName || user.name,
          loginId: user.loginId || '',
          email: user.email || '',
          mobile: publicUser(user).mobile,
          active: user.isActive && user.isVerified && user.status !== 'blocked',
          twoFactorEnabled: Boolean(user.totpEnabled),
          createdAt: user.createdAt,
        })),
      })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/super-admins',
  requireCsrf,
  loginLimiter,
  authenticateAdmin,
  authorizeRoles('super_admin'),
  async (request, response, next) => {
    try {
      const credentials = validSuperAdminCredentials(request.body)
      if (!credentials) {
        return response.status(400).json({
          message:
            'Provide a valid name, Indian mobile number, optional email, and password of 12 to 72 UTF-8 bytes.',
        })
      }
      const { name, mobile, email, password } = credentials

      const user = await User.create({
        name,
        fullName: name,
        mobile,
        loginId: await generateAdminLoginId('super_admin'),
        ...(email ? { email } : {}),
        passwordHash: await bcrypt.hash(password, 12),
        role: 'super_admin',
        status: 'active',
        isActive: true,
        isVerified: true,
      })
      await AuditLog.create({
        actorId: request.user._id,
        role: request.user.role,
        action: 'admin.super_admin.create',
        entity: 'User',
        entityId: String(user._id),
        after: { role: user.role },
        ip: request.ip || '',
        userAgent: request.get('user-agent') || '',
      })
      return response.status(201).json({ user: publicUser(user) })
    } catch (error) {
      if (error.code === 11000) {
        return response
          .status(409)
          .json({ message: 'An account already uses this mobile number or email.' })
      }
      return next(error)
    }
  },
)

router.post(
  '/admins',
  requireCsrf,
  authenticateAdmin,
  authorizeRoles('super_admin'),
  async (request, response, next) => {
    try {
      const { name, email, password, role } = request.body
      const mobile = normalizeAdminMobile(request.body.mobile)
      const validEmail =
        typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      const status = request.body.status === undefined ? 'active' : request.body.status
      if (
        typeof name !== 'string' ||
        name.trim().length < 2 ||
        name.trim().length > 120 ||
        !mobile ||
        !validEmail ||
        !['active', 'blocked'].includes(status) ||
        typeof password !== 'string' ||
        password.length < 12 ||
        Buffer.byteLength(password, 'utf8') > 72 ||
        !['state_admin', 'itda_admin'].includes(role)
      ) {
        return response.status(400).json({
          message:
            'Provide a name, valid email and mobile, 12-character password, and state_admin or itda_admin role.',
        })
      }

      let assignedState
      let assignedItda = null
      let itdaId = ''
      let itdaName = ''
      if (role === 'state_admin') {
        const stateId = String(request.body.stateId || '').trim()
        assignedState = /^[a-f\d]{24}$/i.test(stateId)
          ? await State.findById(stateId)
          : await State.findOne({ code: stateId.toUpperCase() })
        if (!assignedState) {
          return response
            .status(400)
            .json({ message: 'Choose a valid state for the administrator.' })
        }
      } else {
        const requestedItda = String(request.body.itdaId || '').trim()
        assignedItda = /^[a-f\d]{24}$/i.test(requestedItda)
          ? await Itda.findById(requestedItda)
          : await Itda.findOne({ code: requestedItda })
        if (!assignedItda?.stateId) {
          return response.status(400).json({
            message: 'Choose an ITDA linked to a state before creating its administrator.',
          })
        }
        if (
          (request.body.stateId && String(request.body.stateId) !== String(assignedItda.stateId)) ||
          (request.body.districtId &&
            String(request.body.districtId) !== String(assignedItda.districtId))
        ) {
          return response.status(400).json({
            message: 'The selected ITDA does not belong to the chosen state and district.',
          })
        }
        assignedState = await State.findById(assignedItda.stateId)
        if (!assignedState) {
          return response.status(400).json({ message: 'The ITDA state assignment is invalid.' })
        }
        itdaId = assignedItda.code
        itdaName = assignedItda.name
      }

      const admin = await User.create({
        name: name.trim(),
        fullName: name.trim(),
        email: email.trim().toLowerCase(),
        mobile,
        loginId: await generateAdminLoginId(role),
        passwordHash: await bcrypt.hash(password, 12),
        role,
        status,
        isActive: status === 'active',
        isVerified: true,
        assignedState: assignedState._id,
        assignedItda: assignedItda?._id || null,
        itdaId,
        itdaName,
      })
      emitAdminAccountsChanged(request)
      return response.status(201).json({ user: publicUser(admin) })
    } catch (error) {
      if (error.code === 11000) {
        return response
          .status(409)
          .json({ message: 'An account already uses this mobile number or email.' })
      }
      return next(error)
    }
  },
)

export default router
