import { Router } from 'express'
import bcrypt from 'bcrypt'
import { rateLimit } from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import AuditLog from '../models/AuditLog.js'
import Itda from '../models/Itda.js'
import State from '../models/State.js'
import User from '../models/User.js'
import { authenticateAdmin, authorizeRoles } from '../middleware/authenticate.js'
import { adminIpAllowlist } from '../middleware/adminIpAllowlist.js'
import { issueAdminCsrfToken, requireCsrf } from '../middleware/csrf.js'
import { config } from '../config/env.js'
import { issueSession, rotateSession, revokeSession } from '../services/authSessions.js'
import {
  authenticatorUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpSecret,
  verifyTotpCode,
} from '../services/totp.js'
import { isAdminRole, normalizeMobile, publicUser } from '../utils/auth.js'

const router = Router()
router.use(adminIpAllowlist)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many administrator login attempts. Try again in 15 minutes.' },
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

function createMfaChallenge(user, type) {
  return jwt.sign(
    {
      role: user.role,
      sessionVersion: user.tokenVersion || 0,
      type,
      authType: 'admin',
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
  return user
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

router.get('/csrf-token', issueAdminCsrfToken)

router.post('/login', requireCsrf, loginLimiter, async (request, response, next) => {
  try {
    const rawIdentifier = String(request.body.mobile || request.body.email || '').trim()
    const mobile = normalizeMobile(rawIdentifier)
    const user = mobile
      ? await User.findOne({ mobile }).select('+passwordHash +totpSecretEncrypted')
      : await User.findOne({ email: rawIdentifier.toLowerCase() }).select(
          '+passwordHash +totpSecretEncrypted',
        )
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

    if (elevatedAdminRoles.has(user.role)) {
      await writeLoginAudit(request, user, false, 'password_verified')
      return response.json({
        requiresTwoFactor: true,
        setupRequired: !user.totpEnabled || !user.totpSecretEncrypted,
        challengeToken: createMfaChallenge(user, 'mfa_challenge'),
      })
    }

    await writeLoginAudit(request, user, true)
    return response.json(await issueSession(user, response, 'admin'))
  } catch (error) {
    return next(error)
  }
})

router.post('/2fa/setup', requireCsrf, loginLimiter, async (request, response, next) => {
  try {
    const user = await getMfaUser(request.body.challengeToken, 'mfa_challenge')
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
    const user = await getMfaUser(request.body.challengeToken, 'mfa_challenge')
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
    return response.json(await issueSession(user, response, 'admin', { mfa: true }))
  } catch (error) {
    return next(error)
  }
})

router.post('/2fa/verify', requireCsrf, loginLimiter, async (request, response, next) => {
  try {
    const user = await getMfaUser(request.body.challengeToken, 'mfa_challenge')
    if (!user || !user.totpEnabled || !user.totpSecretEncrypted) {
      return response.status(401).json({ message: 'The two-factor challenge is invalid.' })
    }
    const secret = decryptTotpSecret(user.totpSecretEncrypted)
    if (!verifyTotpCode(secret, String(request.body.code || ''))) {
      await writeLoginAudit(request, user, false, 'mfa_failure')
      return response.status(401).json({ message: 'The authenticator code is invalid.' })
    }
    await writeLoginAudit(request, user, true)
    return response.json(await issueSession(user, response, 'admin', { mfa: true }))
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

router.post(
  '/admins',
  authenticateAdmin,
  authorizeRoles('super_admin'),
  async (request, response, next) => {
    try {
      const { name, email, password, role } = request.body
      const mobile = normalizeMobile(request.body.mobile)
      const validEmail =
        email === undefined ||
        email === '' ||
        (typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      if (
        typeof name !== 'string' ||
        name.trim().length < 2 ||
        name.trim().length > 120 ||
        !mobile ||
        !validEmail ||
        typeof password !== 'string' ||
        password.length < 12 ||
        Buffer.byteLength(password, 'utf8') > 72 ||
        !['state_admin', 'itda_admin'].includes(role)
      ) {
        return response.status(400).json({
          message:
            'Provide a name, valid mobile, 12-character password, and state_admin or itda_admin role.',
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
        email: typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : undefined,
        mobile,
        passwordHash: await bcrypt.hash(password, 12),
        role,
        status: 'active',
        isActive: true,
        isVerified: true,
        assignedState: assignedState._id,
        assignedItda: assignedItda?._id || null,
        itdaId,
        itdaName,
      })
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
