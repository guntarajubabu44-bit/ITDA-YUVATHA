import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'

export function normalizeMobile(value) {
  const digits = String(value || '').replace(/\D/g, '')
  const national = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  if (!/^[6-9]\d{9}$/.test(national)) return null
  return `+91${national}`
}

export function normalizeAdminMobile(value) {
  const identifier = String(value || '').trim()
  const indianMobile = normalizeMobile(identifier)
  if (indianMobile) return indianMobile
  const internationalMobile = identifier.replace(/[\s().-]/g, '')
  return /^\+[1-9]\d{7,14}$/.test(internationalMobile) ? internationalMobile : null
}

export function normalizeLoginIdentifier(value) {
  if (typeof value !== 'string') return null
  const identifier = value.trim()
  const mobile = normalizeMobile(identifier)
  if (mobile) return { mobile }

  const email = identifier.toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { email } : null
}

export function calculateAge(value, now = new Date()) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime()) || date > now) return null
  return (
    now.getFullYear() -
    date.getFullYear() -
    (now < new Date(now.getFullYear(), date.getMonth(), date.getDate()) ? 1 : 0)
  )
}

export function hashOtp(code) {
  return createHmac('sha256', config.otpPepper).update(String(code)).digest('hex')
}

export function secureEquals(first, second) {
  const left = Buffer.from(String(first))
  const right = Buffer.from(String(second))
  return left.length === right.length && timingSafeEqual(left, right)
}

export function generateOtp() {
  return String(randomInt(100_000, 1_000_000))
}

export function issueAccessToken(
  user,
  authType = isAdminRole(user.role) ? 'admin' : 'student',
  { mfa = false } = {},
) {
  return jwt.sign(
    {
      role: user.role,
      authType,
      sessionVersion: user.tokenVersion || 0,
      type: 'access',
      mfa,
    },
    config.accessSecret,
    {
      audience: authType,
      subject: String(user._id),
      expiresIn: '15m',
    },
  )
}

export function issueRefreshToken(
  user,
  authType = isAdminRole(user.role) ? 'admin' : 'student',
  { mfa = false, rememberMe = false } = {},
) {
  return jwt.sign(
    {
      role: user.role,
      authType,
      sessionVersion: user.tokenVersion || 0,
      type: 'refresh',
      mfa,
      rememberMe,
    },
    config.refreshSecret,
    {
      audience: authType,
      subject: String(user._id),
      expiresIn: rememberMe ? '30d' : '7d',
    },
  )
}

export function isAdminRole(role) {
  return ['itda_admin', 'state_admin', 'super_admin'].includes(role)
}

export function hashRefreshToken(token) {
  return createHmac('sha256', config.refreshSecret).update(token).digest('hex')
}

export function maskMobile(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length < 4) return '****'
  const countryCode = digits.length === 12 && digits.startsWith('91') ? '+91' : ''
  return `${countryCode}******${digits.slice(-4)}`
}

export function publicUser(user) {
  const student = ['student', 'youth'].includes(user.role)
  return {
    id: String(user._id),
    name: user.fullName,
    role: user.role,
    email: user.email || '',
    loginId: isAdminRole(user.role) ? user.loginId || '' : '',
    mobile: student ? user.mobile : maskMobile(user.mobile),
    twoFactorEnabled: Boolean(user.totpEnabled),
    itdaId: user.itdaId,
    itdaName: user.itdaName,
    assignedState: user.assignedState ? String(user.assignedState) : null,
    assignedItda: user.assignedItda ? String(user.assignedItda) : null,
    mandalId: user.mandalId || '',
    gramPanchayatId: user.gramPanchayatId || '',
    villageId: user.villageId || '',
    location: user.location
      ? {
          itdaId: user.location.itdaId ? String(user.location.itdaId) : null,
          mandalId: user.location.mandalId ? String(user.location.mandalId) : null,
          panchayatId: user.location.panchayatId ? String(user.location.panchayatId) : null,
          gramPanchayatId: user.location.gramPanchayatId
            ? String(user.location.gramPanchayatId)
            : null,
          villageId: user.location.villageId ? String(user.location.villageId) : null,
        }
      : null,
    censusLocation: user.censusLocation
      ? {
          year: user.censusLocation.year,
          mandalCode: user.censusLocation.mandalCode || null,
          villageRecordId: user.censusLocation.villageRecordId || null,
          villageCode: user.censusLocation.villageCode || null,
        }
      : null,
    isDemo: false,
  }
}
