import { Router } from 'express'
import bcrypt from 'bcrypt'
import { rateLimit } from 'express-rate-limit'
import mongoose from 'mongoose'
import User from '../models/User.js'
import StudentProfile from '../models/StudentProfile.js'
import OtpChallenge from '../models/OtpChallenge.js'
import { config } from '../config/env.js'
import { createMsg91Client } from '../services/msg91.js'
import { itdas } from '../data/itdas.js'
import { authenticateStudent, authorizeRoles } from '../middleware/authenticate.js'
import { requireCsrf } from '../middleware/csrf.js'
import { resolveLocationSelection } from '../services/locations.js'
import { validateLogin } from '../validators/auth.js'
import { issueSession, rotateSession, revokeSession } from '../services/authSessions.js'
import { isYouthProfileComplete } from '../services/youthProfile.js'
import { publishStudentRegistered } from '../realtime/index.js'
import {
  calculateAge,
  generateOtp,
  hashOtp,
  normalizeLoginIdentifier,
  normalizeMobile,
  secureEquals,
} from '../utils/auth.js'

const router = Router()
const otpLifetimeMs = 5 * 60 * 1000
const accountLockMs = 15 * 60 * 1000
const msg91 = createMsg91Client({
  authKey: config.msg91AuthKey,
  templateId: config.msg91TemplateId,
})

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Try again in 15 minutes.' },
  skip: () => config.loadTestMode,
})
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many OTP requests or attempts. Try again later.' },
  skip: () => config.loadTestMode,
})
const dummyPasswordHash = bcrypt.hash('not-a-valid-yuvatha-account-password', 12)

export async function createOtpChallenge(user, purpose) {
  const isTestMode = config.otpMode === 'test' && config.nodeEnv !== 'production'
  const isMsg91Mode = config.otpMode === 'msg91'
  if (!isTestMode && !isMsg91Mode) {
    const error = new Error(
      'OTP delivery is not configured. Configure an SMS provider before enabling live authentication.',
    )
    error.status = 503
    throw error
  }

  if (purpose === 'forgot_password') {
    await OtpChallenge.updateMany(
      { userId: user._id, purpose, consumedAt: null },
      { $set: { consumedAt: new Date() } },
    )
  }

  const code = isTestMode ? generateOtp() : null
  const challenge = await OtpChallenge.create({
    userId: user._id,
    purpose,
    provider: isMsg91Mode ? 'msg91' : 'local',
    ...(code ? { codeHash: hashOtp(code) } : {}),
    expiresAt: new Date(Date.now() + otpLifetimeMs),
  })
  try {
    if (isMsg91Mode) await msg91.sendOtp(user.mobile)
    return {
      challengeId: String(challenge._id),
      expiresAt: challenge.expiresAt,
      ...(code ? { testOtp: code } : {}),
    }
  } catch (error) {
    await OtpChallenge.deleteOne({ _id: challenge._id })
    throw error
  }
}

function isValidPassword(value) {
  return typeof value === 'string' && value.length >= 10 && Buffer.byteLength(value, 'utf8') <= 72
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
      { $set: { lockUntil: new Date(Date.now() + accountLockMs) } },
    )
  }
  return updated.failedLoginAttempts >= 5
}

router.patch(
  '/profile',
  authenticateStudent,
  authorizeRoles('student', 'youth'),
  async (request, response, next) => {
    try {
      const selection = request.body.location
      if (!selection || typeof selection !== 'object' || Array.isArray(selection)) {
        return response
          .status(400)
          .json({ message: 'Provide location identifiers in the location object.' })
      }
      const resolved = await resolveLocationSelection(selection, request.user.itdaId)
      request.user.location = Object.keys(resolved.location).length ? resolved.location : undefined
      if (typeof request.body.village === 'string')
        request.user.village = request.body.village.trim()
      request.user.gramPanchayatId = resolved.location.gramPanchayatId
        ? String(resolved.location.gramPanchayatId)
        : ''
      request.user.villageId = resolved.location.villageId
        ? String(resolved.location.villageId)
        : ''
      await request.user.save()
      return response.json({
        location: request.user.location
          ? {
              itdaId: request.user.location.itdaId ? String(request.user.location.itdaId) : null,
              mandalId: request.user.location.mandalId
                ? String(request.user.location.mandalId)
                : null,
              panchayatId: request.user.location.panchayatId
                ? String(request.user.location.panchayatId)
                : null,
              villageId: request.user.location.villageId
                ? String(request.user.location.villageId)
                : null,
            }
          : null,
        village: request.user.village,
      })
    } catch (error) {
      return next(error)
    }
  },
)

router.post('/register', otpLimiter, async (request, response, next) => {
  try {
    const mobile = normalizeMobile(request.body.mobile)
    const age = calculateAge(request.body.dateOfBirth)
    const { fullName, password, itdaId, mandalId, qualification } = request.body
    const requestedItda = String(request.body.itdaCode || itdaId || '').trim()
    const itda = itdas.find((entry) => entry.id === requestedItda || entry.slug === requestedItda)
    const legacyMandal = itda?.mandals.find((entry) => entry.id === String(mandalId || '').trim())
    const email =
      typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : undefined
    const validEmail =
      request.body.email === undefined ||
      (typeof request.body.email === 'string' &&
        (!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
    if (
      !mobile ||
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      fullName.trim().length > 120 ||
      !isValidPassword(password) ||
      !itda ||
      typeof qualification !== 'string' ||
      !qualification.trim() ||
      !validEmail
    ) {
      return response.status(400).json({
        message: 'Enter valid required profile details and a password of at least 10 characters.',
      })
    }
    if (age === null || age < config.eligibilityMinAge || age > config.eligibilityMaxAge) {
      return response.status(400).json({
        message: `Registration is limited to youth aged ${config.eligibilityMinAge}–${config.eligibilityMaxAge}.`,
      })
    }
    if (
      request.body.location !== undefined &&
      (!request.body.location ||
        typeof request.body.location !== 'object' ||
        Array.isArray(request.body.location))
    ) {
      return response
        .status(400)
        .json({ message: 'Location identifiers must be provided in a location object.' })
    }
    if (
      request.body.censusLocation !== undefined &&
      (!request.body.censusLocation ||
        typeof request.body.censusLocation !== 'object' ||
        Array.isArray(request.body.censusLocation))
    ) {
      return response.status(400).json({
        message: 'Census location identifiers must be provided in a censusLocation object.',
      })
    }
    const villageDirectoryYear = itda.villageData?.year
    if ([2011, 2025].includes(villageDirectoryYear) && request.body.censusLocation === undefined) {
      return response
        .status(400)
        .json({ message: `Select a ${villageDirectoryYear} village for this ITDA.` })
    }
    const resolvedLocation = await resolveLocationSelection(request.body.location || {}, itda.id)
    if (
      itda.supportsGramPanchayats &&
      (!resolvedLocation.records.mandal ||
        !resolvedLocation.records.gramPanchayat ||
        !resolvedLocation.records.village)
    ) {
      return response
        .status(400)
        .json({ message: 'Select a mandal, Gram Panchayat and village for this ITDA.' })
    }
    const normalizedMandal = resolvedLocation.records.mandal
    if (legacyMandal && normalizedMandal && legacyMandal.name !== normalizedMandal.name) {
      return response
        .status(400)
        .json({ message: 'The selected legacy and normalized mandals do not match.' })
    }
    const mandal =
      legacyMandal ||
      (normalizedMandal
        ? {
            id: String(normalizedMandal._id),
            name: normalizedMandal.name,
          }
        : null)
    if (!mandal) {
      return response.status(400).json({ message: 'Choose a valid mandal for the selected ITDA.' })
    }
    let censusLocation
    if (request.body.censusLocation !== undefined) {
      if (
        ![2011, 2025].includes(villageDirectoryYear) ||
        !legacyMandal ||
        Number(request.body.censusLocation.year) !== villageDirectoryYear ||
        String(request.body.censusLocation.mandalCode || '') !== legacyMandal.id
      ) {
        return response
          .status(400)
          .json({ message: 'The selected village directory location is invalid.' })
      }
      censusLocation = { year: villageDirectoryYear, mandalCode: legacyMandal.id }
      const villageRecordId = String(request.body.censusLocation.villageRecordId || '').trim()
      const village = legacyMandal.villages?.find((entry) => entry.id === villageRecordId)
      if (!village)
        return response
          .status(400)
          .json({ message: `Select a valid ${villageDirectoryYear} village.` })
      censusLocation.villageRecordId = village.id
      censusLocation.villageCode = village.censusCode || village.lgdCode || village.id
    }
    const duplicateQuery = [{ mobile }]
    if (email) duplicateQuery.push({ email })
    if (await User.exists({ $or: duplicateQuery }))
      return response
        .status(409)
        .json({ message: 'An account already uses this mobile number or email address.' })

    const user = await User.create({
      fullName: fullName.trim(),
      mobile,
      email: email || undefined,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'student',
      isVerified: false,
      dateOfBirth: new Date(request.body.dateOfBirth),
      age,
      itdaId: itda.id,
      itdaName: itda.name,
      district: itda.district,
      mandalId: mandal.id,
      mandal: mandal.name,
      village: typeof request.body.village === 'string' ? request.body.village.trim() : '',
      gramPanchayatId: resolvedLocation.location.gramPanchayatId
        ? String(resolvedLocation.location.gramPanchayatId)
        : '',
      villageId: resolvedLocation.location.villageId
        ? String(resolvedLocation.location.villageId)
        : '',
      ...(Object.keys(resolvedLocation.location).length
        ? { location: resolvedLocation.location }
        : {}),
      ...(censusLocation ? { censusLocation } : {}),
      qualification,
    })
    try {
      return response.status(201).json(await createOtpChallenge(user, 'register'))
    } catch (error) {
      await User.deleteOne({ _id: user._id })
      throw error
    }
  } catch (error) {
    if (error.code === 11000)
      return response
        .status(409)
        .json({ message: 'An account already uses this mobile number or email.' })
    return next(error)
  }
})

router.post('/otp/login', otpLimiter, async (request, response, next) => {
  try {
    const loginIdentifier = normalizeLoginIdentifier(request.body.identifier ?? request.body.mobile)
    const user = loginIdentifier ? await User.findOne(loginIdentifier) : null
    const canSendCode =
      user &&
      ['student', 'youth'].includes(user.role) &&
      user.isActive &&
      user.status !== 'blocked' &&
      user.isVerified &&
      (!user.lockUntil || user.lockUntil <= new Date())
    const challenge = canSendCode
      ? await createOtpChallenge(user, 'otp_login')
      : {
          challengeId: String(new mongoose.Types.ObjectId()),
          expiresAt: new Date(Date.now() + otpLifetimeMs),
          ...(config.otpMode === 'test' && config.nodeEnv !== 'production'
            ? { testOtp: null }
            : {}),
        }
    return response.status(202).json({
      message:
        'If an active student account matches, a code has been sent to its registered mobile.',
      ...challenge,
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/login', loginLimiter, validateLogin, async (request, response, next) => {
  try {
    const loginIdentifier = normalizeLoginIdentifier(request.body.identifier ?? request.body.mobile)
    if (!loginIdentifier || !isValidPassword(request.body.password)) {
      return response
        .status(400)
        .json({ message: 'Enter a valid mobile number or email and password.' })
    }
    const user = await User.findOne(loginIdentifier).select('+passwordHash')
    const passwordHash = user?.passwordHash || (await dummyPasswordHash)
    const passwordMatches = await bcrypt.compare(request.body.password, passwordHash)
    if (
      !user ||
      !['student', 'youth'].includes(user.role) ||
      !user.isActive ||
      user.status === 'blocked'
    ) {
      return response.status(401).json({ message: 'The mobile number or password is incorrect.' })
    }
    if (user.lockUntil && user.lockUntil > new Date()) {
      return response.status(423).json({ message: 'Account locked. Try again in 15 minutes.' })
    }
    if (!passwordMatches) {
      const locked = await recordFailedLogin(user)
      if (locked) {
        return response.status(423).json({ message: 'Account locked. Try again in 15 minutes.' })
      }
      return response.status(401).json({ message: 'The mobile number or password is incorrect.' })
    }
    if (!user.isVerified)
      return response.status(403).json({ message: 'Verify your mobile number before signing in.' })
    return response.json(await createOtpChallenge(user, 'login'))
  } catch (error) {
    return next(error)
  }
})

router.post('/otp/verify', requireCsrf, otpLimiter, async (request, response, next) => {
  try {
    const { challengeId, code } = request.body
    if (!mongoose.isValidObjectId(challengeId)) {
      return response.status(400).json({ message: 'Provide a valid OTP challenge identifier.' })
    }
    if (!/^[0-9]{6}$/.test(String(code || ''))) {
      return response.status(400).json({ message: 'Enter the six-digit verification code.' })
    }
    const challenge = await OtpChallenge.findById(challengeId)
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) {
      return response.status(400).json({
        message: 'This verification code has expired. Sign in again to request a new one.',
      })
    }
    if (!['register', 'login', 'otp_login'].includes(challenge.purpose))
      return response.status(400).json({ message: 'Use the password reset flow for this code.' })
    if (challenge.attempts >= 5)
      return response
        .status(429)
        .json({ message: 'Too many verification attempts. Request a new code.' })
    const user = await User.findById(challenge.userId)
    if (
      !user ||
      !user.isActive ||
      user.status === 'blocked' ||
      !['student', 'youth'].includes(user.role)
    )
      return response.status(401).json({ message: 'This account is unavailable.' })
    const isVerified =
      challenge.provider === 'msg91'
        ? await msg91.verifyOtp(user.mobile, code)
        : secureEquals(challenge.codeHash, hashOtp(code))
    if (!isVerified) {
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
        .json({ message: 'This verification code has expired or was used.' })
    }
    if (challenge.purpose === 'register') user.isVerified = true

    const session = await issueSession(user, response, 'student')
    const profile = await StudentProfile.findOne({ userId: user._id }).lean()
    session.user.profileComplete = isYouthProfileComplete(user, profile)
    if (challenge.purpose === 'register') await publishStudentRegistered(request, user)
    return response.json(session)
  } catch (error) {
    return next(error)
  }
})

router.post('/otp/retry', otpLimiter, async (request, response, next) => {
  try {
    const { challengeId } = request.body
    if (!mongoose.isValidObjectId(challengeId)) {
      return response.status(400).json({ message: 'Provide a valid OTP challenge identifier.' })
    }
    const challenge = await OtpChallenge.findById(challengeId)
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) {
      return response.status(400).json({
        message: 'This verification request has expired. Sign in again to request a new code.',
      })
    }
    if (!['register', 'login', 'otp_login'].includes(challenge.purpose)) {
      return response.status(400).json({ message: 'This verification request cannot be retried.' })
    }
    if (challenge.resends >= 3)
      return response.status(429).json({
        message: 'Too many verification codes were requested. Start the sign-in flow again.',
      })
    const user = await User.findById(challenge.userId)
    if (
      !user ||
      !user.isActive ||
      user.status === 'blocked' ||
      !['student', 'youth'].includes(user.role)
    )
      return response.status(401).json({ message: 'This account is unavailable.' })

    let testOtp
    if (challenge.provider === 'msg91') {
      await msg91.retryOtp(user.mobile)
    } else {
      if (config.otpMode !== 'test' || config.nodeEnv === 'production') {
        return response.status(503).json({ message: 'Test OTP delivery is not enabled.' })
      }
      testOtp = generateOtp()
      challenge.codeHash = hashOtp(testOtp)
    }
    challenge.attempts = 0
    challenge.resends += 1
    challenge.expiresAt = new Date(Date.now() + otpLifetimeMs)
    await challenge.save()
    return response.json({
      challengeId: String(challenge._id),
      expiresAt: challenge.expiresAt,
      ...(testOtp ? { testOtp } : {}),
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/forgot-password', otpLimiter, async (request, response, next) => {
  try {
    const mobile = normalizeMobile(request.body.mobile)
    let testOtp
    if (mobile) {
      const user = await User.findOne({ mobile })
      if (user && ['student', 'youth'].includes(user.role) && user.isActive && user.isVerified) {
        const challenge = await createOtpChallenge(user, 'forgot_password')
        testOtp = challenge.testOtp
      }
    }
    return response.status(202).json({
      message: 'If an active student account uses this mobile number, a reset code has been sent.',
      ...(config.otpMode === 'test' && config.nodeEnv !== 'production'
        ? { testOtp: testOtp || null }
        : {}),
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/reset-password', otpLimiter, async (request, response, next) => {
  try {
    const mobile = normalizeMobile(request.body.mobile)
    const { code, newPassword } = request.body
    if (!mobile || !/^[0-9]{6}$/.test(String(code || '')) || !isValidPassword(newPassword)) {
      return response.status(400).json({
        message: 'Provide a valid verification code and a password of at least 10 characters.',
      })
    }
    const user = await User.findOne({ mobile })
    const challenge = user
      ? await OtpChallenge.findOne({
          userId: user._id,
          purpose: 'forgot_password',
          consumedAt: null,
          expiresAt: { $gt: new Date() },
        }).sort({ createdAt: -1 })
      : null
    if (!challenge || challenge.attempts >= 5) {
      return response
        .status(400)
        .json({ message: 'This password reset code is invalid or expired.' })
    }
    if (
      !user ||
      !user.isActive ||
      user.status === 'blocked' ||
      !['student', 'youth'].includes(user.role)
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
    user.failedLoginAttempts = 0
    user.lockUntil = null
    user.tokenVersion += 1
    await user.save()
    return response.json({
      message: 'Password reset successfully. Sign in with your new password.',
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/refresh', requireCsrf, async (request, response, next) => {
  try {
    const session = await rotateSession(request, response, 'student')
    if (!session)
      return response.status(401).json({ message: 'The session has expired. Sign in again.' })
    return response.json(session)
  } catch (error) {
    return next(error)
  }
})

router.post('/logout', requireCsrf, async (request, response, next) => {
  try {
    await revokeSession(request, response, 'student')
    return response.json({ loggedOut: true })
  } catch (error) {
    return next(error)
  }
})

export default router
