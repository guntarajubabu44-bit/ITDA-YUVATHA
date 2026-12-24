import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import OtpChallenge from '../models/OtpChallenge.js'
import { config } from '../config/env.js'
import { createMsg91Client } from '../services/msg91.js'
import { itdas } from '../data/itdas.js'
import { authenticate, requireRoles } from '../middleware/authenticate.js'
import { resolveLocationSelection } from '../services/locations.js'
import {
  calculateAge,
  generateOtp,
  hashOtp,
  hashRefreshToken,
  issueAccessToken,
  issueRefreshToken,
  normalizeMobile,
  publicUser,
  secureEquals,
} from '../utils/auth.js'

const router = Router()
const refreshCookie = 'yuvatha_refresh'
const otpLifetimeMs = 5 * 60 * 1000
const refreshLifetimeMs = 7 * 24 * 60 * 60 * 1000
const msg91 = createMsg91Client({
  authKey: config.msg91AuthKey,
  templateId: config.msg91TemplateId,
})

function setRefreshCookie(response, token) {
  response.cookie(refreshCookie, token, {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: refreshLifetimeMs,
  })
}

export async function createOtpChallenge(user, purpose) {
  const isTestMode = config.otpMode === 'test' && config.nodeEnv !== 'production'
  const isMsg91Mode = config.otpMode === 'msg91'
  if (!isTestMode && !isMsg91Mode) {
    const error = new Error('OTP delivery is not configured. Configure an SMS provider before enabling live authentication.')
    error.status = 503
    throw error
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
  return typeof value === 'string' && value.length >= 10 && value.length <= 128
}

router.patch('/profile', authenticate, requireRoles('youth'), async (request, response, next) => {
  try {
    const selection = request.body.location
    if (!selection || typeof selection !== 'object' || Array.isArray(selection)) {
      return response.status(400).json({ message: 'Provide location identifiers in the location object.' })
    }
    const resolved = await resolveLocationSelection(selection, request.user.itdaId)
    request.user.location = Object.keys(resolved.location).length ? resolved.location : undefined
    if (typeof request.body.village === 'string') request.user.village = request.body.village.trim()
    request.user.gramPanchayatId = resolved.location.gramPanchayatId ? String(resolved.location.gramPanchayatId) : ''
    request.user.villageId = resolved.location.villageId ? String(resolved.location.villageId) : ''
    await request.user.save()
    return response.json({
      location: request.user.location ? {
        itdaId: request.user.location.itdaId ? String(request.user.location.itdaId) : null,
        mandalId: request.user.location.mandalId ? String(request.user.location.mandalId) : null,
        panchayatId: request.user.location.panchayatId ? String(request.user.location.panchayatId) : null,
        villageId: request.user.location.villageId ? String(request.user.location.villageId) : null,
      } : null,
      village: request.user.village,
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/register', async (request, response, next) => {
  try {
    const mobile = normalizeMobile(request.body.mobile)
    const age = calculateAge(request.body.dateOfBirth)
    const { fullName, password, itdaId, mandalId, qualification } = request.body
    const requestedItda = String(request.body.itdaCode || itdaId || '').trim()
    const itda = itdas.find((entry) => entry.id === requestedItda || entry.slug === requestedItda)
    const legacyMandal = itda?.mandals.find((entry) => entry.id === String(mandalId || '').trim())
    if (!mobile || !fullName?.trim() || !isValidPassword(password) || !itda || !qualification) {
      return response.status(400).json({ message: 'Enter valid required profile details and a password of at least 10 characters.' })
    }
    if (age === null || age < 18 || age > 30) {
      return response.status(400).json({ message: 'Registration is limited to youth aged 18–30.' })
    }
    if (request.body.location !== undefined
      && (!request.body.location || typeof request.body.location !== 'object' || Array.isArray(request.body.location))) {
      return response.status(400).json({ message: 'Location identifiers must be provided in a location object.' })
    }
    if (request.body.censusLocation !== undefined
      && (!request.body.censusLocation || typeof request.body.censusLocation !== 'object' || Array.isArray(request.body.censusLocation))) {
      return response.status(400).json({ message: 'Census location identifiers must be provided in a censusLocation object.' })
    }
    const villageDirectoryYear = itda.villageData?.year
    if ([2011, 2025].includes(villageDirectoryYear) && request.body.censusLocation === undefined) {
      return response.status(400).json({ message: `Select a ${villageDirectoryYear} village for this ITDA.` })
    }
    const resolvedLocation = await resolveLocationSelection(request.body.location || {}, itda.id)
    if (itda.supportsGramPanchayats
      && (!resolvedLocation.records.mandal || !resolvedLocation.records.gramPanchayat || !resolvedLocation.records.village)) {
      return response.status(400).json({ message: 'Select a mandal, Gram Panchayat and village for this ITDA.' })
    }
    const normalizedMandal = resolvedLocation.records.mandal
    if (legacyMandal && normalizedMandal && legacyMandal.name !== normalizedMandal.name) {
      return response.status(400).json({ message: 'The selected legacy and normalized mandals do not match.' })
    }
    const mandal = legacyMandal || (normalizedMandal ? {
      id: String(normalizedMandal._id),
      name: normalizedMandal.name,
    } : null)
    if (!mandal) {
      return response.status(400).json({ message: 'Choose a valid mandal for the selected ITDA.' })
    }
    let censusLocation
    if (request.body.censusLocation !== undefined) {
      if (![2011, 2025].includes(villageDirectoryYear) || !legacyMandal
        || Number(request.body.censusLocation.year) !== villageDirectoryYear
        || String(request.body.censusLocation.mandalCode || '') !== legacyMandal.id) {
        return response.status(400).json({ message: 'The selected village directory location is invalid.' })
      }
      censusLocation = { year: villageDirectoryYear, mandalCode: legacyMandal.id }
      const villageRecordId = String(request.body.censusLocation.villageRecordId || '').trim()
      const village = legacyMandal.villages?.find((entry) => entry.id === villageRecordId)
      if (!village) return response.status(400).json({ message: `Select a valid ${villageDirectoryYear} village.` })
      censusLocation.villageRecordId = village.id
      censusLocation.villageCode = village.censusCode || village.lgdCode || village.id
    }
    if (await User.exists({ mobile })) return response.status(409).json({ message: 'An account already uses this mobile number.' })

    const user = await User.create({
      fullName: fullName.trim(),
      mobile,
      email: request.body.email?.trim() || undefined,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'youth',
      isVerified: false,
      dateOfBirth: new Date(request.body.dateOfBirth),
      age,
      itdaId: itda.id,
      itdaName: itda.name,
      mandalId: mandal.id,
      mandal: mandal.name,
      village: request.body.village?.trim() || '',
      gramPanchayatId: resolvedLocation.location.gramPanchayatId ? String(resolvedLocation.location.gramPanchayatId) : '',
      villageId: resolvedLocation.location.villageId ? String(resolvedLocation.location.villageId) : '',
      ...(Object.keys(resolvedLocation.location).length ? { location: resolvedLocation.location } : {}),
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
    if (error.code === 11000) return response.status(409).json({ message: 'An account already uses this mobile number or email.' })
    return next(error)
  }
})

router.post('/login', async (request, response, next) => {
  try {
    const mobile = normalizeMobile(request.body.mobile)
    if (!mobile || !isValidPassword(request.body.password)) {
      return response.status(400).json({ message: 'Enter a valid mobile number and password.' })
    }
    const user = await User.findOne({ mobile }).select('+passwordHash')
    if (!user || !user.isActive || !await bcrypt.compare(request.body.password, user.passwordHash)) {
      return response.status(401).json({ message: 'The mobile number or password is incorrect.' })
    }
    if (request.body.role && user.role !== request.body.role) {
      return response.status(403).json({ message: 'This account does not have the requested administrator role.' })
    }
    if (!user.isVerified) return response.status(403).json({ message: 'Verify your mobile number before signing in.' })
    return response.json(await createOtpChallenge(user, 'login'))
  } catch (error) {
    return next(error)
  }
})

router.post('/otp/verify', async (request, response, next) => {
  try {
    const { challengeId, code } = request.body
    if (!/^[0-9]{6}$/.test(String(code || ''))) {
      return response.status(400).json({ message: 'Enter the six-digit verification code.' })
    }
    const challenge = await OtpChallenge.findById(challengeId)
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) {
      return response.status(400).json({ message: 'This verification code has expired. Sign in again to request a new one.' })
    }
    if (challenge.attempts >= 5) return response.status(429).json({ message: 'Too many verification attempts. Request a new code.' })
    if (challenge.purpose === 'invite' && !isValidPassword(request.body.password)) {
      return response.status(400).json({ message: 'Choose a password with at least 10 characters to activate this account.' })
    }
    const user = await User.findById(challenge.userId)
    if (!user || !user.isActive) return response.status(401).json({ message: 'This account is unavailable.' })
    const isVerified = challenge.provider === 'msg91'
      ? await msg91.verifyOtp(user.mobile, code)
      : secureEquals(challenge.codeHash, hashOtp(code))
    if (!isVerified) {
      challenge.attempts += 1
      await challenge.save()
      return response.status(400).json({ message: 'The verification code is incorrect.' })
    }

    challenge.attempts += 1
    if (challenge.purpose === 'invite') {
      user.passwordHash = await bcrypt.hash(request.body.password, 12)
      user.isVerified = true
    }
    challenge.consumedAt = new Date()
    await challenge.save()
    if (challenge.purpose === 'register') user.isVerified = true
    const refreshToken = issueRefreshToken(user)
    user.refreshTokenHash = hashRefreshToken(refreshToken)
    await user.save()
    setRefreshCookie(response, refreshToken)
    return response.json({ accessToken: issueAccessToken(user), user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

router.post('/otp/retry', async (request, response, next) => {
  try {
    const { challengeId } = request.body
    const challenge = await OtpChallenge.findById(challengeId)
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) {
      return response.status(400).json({ message: 'This verification request has expired. Sign in again to request a new code.' })
    }
    if (challenge.resends >= 3) return response.status(429).json({ message: 'Too many verification codes were requested. Start the sign-in flow again.' })
    const user = await User.findById(challenge.userId)
    if (!user || !user.isActive) return response.status(401).json({ message: 'This account is unavailable.' })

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

router.post('/refresh', async (request, response, next) => {
  try {
    const token = request.cookies[refreshCookie]
    if (!token) return response.status(401).json({ message: 'Sign in to continue.' })
    const claims = jwt.verify(token, config.refreshSecret)
    if (claims.type !== 'refresh') return response.status(401).json({ message: 'The refresh token is invalid.' })
    const user = await User.findById(claims.sub).select('+refreshTokenHash')
    if (!user || !user.isActive || !user.isVerified || !user.refreshTokenHash
      || !secureEquals(user.refreshTokenHash, hashRefreshToken(token))) {
      return response.status(401).json({ message: 'The session has expired. Sign in again.' })
    }
    const refreshToken = issueRefreshToken(user)
    user.refreshTokenHash = hashRefreshToken(refreshToken)
    await user.save()
    setRefreshCookie(response, refreshToken)
    return response.json({ accessToken: issueAccessToken(user), user: publicUser(user) })
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return response.status(401).json({ message: 'The session has expired. Sign in again.' })
    }
    return next(error)
  }
})

router.post('/logout', async (request, response, next) => {
  try {
    const token = request.cookies[refreshCookie]
    if (token) {
      try {
        const claims = jwt.verify(token, config.refreshSecret)
        await User.updateOne({ _id: claims.sub }, { $set: { refreshTokenHash: null } })
      } catch (error) {
        if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') throw error
      }
    }
    response.clearCookie(refreshCookie, { httpOnly: true, secure: config.nodeEnv === 'production', sameSite: 'lax', path: '/api/auth' })
    return response.json({ loggedOut: true })
  } catch (error) {
    return next(error)
  }
})

export default router
