import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'

export function normalizeMobile(value) {
  const digits = String(value || '').replace(/\D/g, '')
  const national = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  if (!/^[6-9]\d{9}$/.test(national)) return null
  return `+91${national}`
}

export function calculateAge(value, now = new Date()) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime()) || date > now) return null
  return now.getFullYear() - date.getFullYear()
    - (now < new Date(now.getFullYear(), date.getMonth(), date.getDate()) ? 1 : 0)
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

export function issueAccessToken(user) {
  return jwt.sign({ role: user.role, type: 'access' }, config.accessSecret, {
    subject: String(user._id),
    expiresIn: '15m',
  })
}

export function issueRefreshToken(user) {
  return jwt.sign({ role: user.role, type: 'refresh' }, config.refreshSecret, {
    subject: String(user._id),
    expiresIn: '7d',
  })
}

export function hashRefreshToken(token) {
  return createHmac('sha256', config.refreshSecret).update(token).digest('hex')
}

export function publicUser(user) {
  return {
    id: String(user._id),
    name: user.fullName,
    role: user.role,
    email: user.email || '',
    mobile: user.mobile,
    itdaId: user.itdaId,
    itdaName: user.itdaName,
    mandalId: user.mandalId || '',
    gramPanchayatId: user.gramPanchayatId || '',
    villageId: user.villageId || '',
    location: user.location ? {
      itdaId: user.location.itdaId ? String(user.location.itdaId) : null,
      mandalId: user.location.mandalId ? String(user.location.mandalId) : null,
      panchayatId: user.location.panchayatId ? String(user.location.panchayatId) : null,
      gramPanchayatId: user.location.gramPanchayatId ? String(user.location.gramPanchayatId) : null,
      villageId: user.location.villageId ? String(user.location.villageId) : null,
    } : null,
    censusLocation: user.censusLocation ? {
      year: user.censusLocation.year,
      mandalCode: user.censusLocation.mandalCode || null,
      villageRecordId: user.censusLocation.villageRecordId || null,
      villageCode: user.censusLocation.villageCode || null,
    } : null,
    isDemo: false,
  }
}
