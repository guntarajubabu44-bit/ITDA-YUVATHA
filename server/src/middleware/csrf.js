import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { config } from '../config/env.js'

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS'])
const cookieMaxAge = 7 * 24 * 60 * 60 * 1000

function cookieNameForOrigin(origin) {
  if (config.clientStudentUrl === config.clientAdminUrl) return 'yuvatha_csrf_student'
  return origin === config.clientAdminUrl ? 'yuvatha_csrf_admin' : 'yuvatha_csrf_student'
}

function signature(nonce) {
  return createHmac('sha256', config.accessSecret).update(nonce).digest('hex')
}

export function createCsrfToken() {
  const nonce = randomBytes(32).toString('base64url')
  return `${nonce}.${signature(nonce)}`
}

export function isValidCsrfToken(token) {
  if (typeof token !== 'string') return false
  const [nonce, suppliedSignature, extra] = token.split('.')
  if (
    extra !== undefined ||
    !/^[A-Za-z0-9_-]{43}$/.test(nonce || '') ||
    !/^[a-f0-9]{64}$/.test(suppliedSignature || '')
  ) {
    return false
  }

  const expected = Buffer.from(signature(nonce), 'hex')
  const supplied = Buffer.from(suppliedSignature, 'hex')
  return expected.length === supplied.length && timingSafeEqual(expected, supplied)
}

function csrfCookieOptions() {
  const secure = ['production', 'staging'].includes(config.nodeEnv)
  return {
    httpOnly: false,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/api',
    maxAge: cookieMaxAge,
  }
}

export function issueCsrfToken(request, response) {
  const cookieName = cookieNameForOrigin(request.get('origin'))
  return issueToken(request, response, cookieName)
}

export function issueAdminCsrfToken(request, response) {
  const cookieName =
    config.clientStudentUrl === config.clientAdminUrl
      ? 'yuvatha_csrf_student'
      : 'yuvatha_csrf_admin'
  return issueToken(request, response, cookieName)
}

function issueToken(request, response, cookieName) {
  const token = isValidCsrfToken(request.cookies?.[cookieName])
    ? request.cookies[cookieName]
    : createCsrfToken()
  response.cookie(cookieName, token, csrfCookieOptions())
  response.set('Cache-Control', 'no-store')
  return response.json({ csrfToken: token })
}

export function requireCsrf(request, response, next) {
  if (safeMethods.has(request.method)) return next()

  const origin = request.get('origin')
  if (!origin || !config.clientOrigins.includes(origin)) {
    return response.status(403).json({ message: 'A trusted origin is required for this request.' })
  }

  const cookieToken = request.cookies?.[cookieNameForOrigin(origin)]
  const headerToken = request.get('x-csrf-token')
  if (
    !cookieToken ||
    !headerToken ||
    cookieToken !== headerToken ||
    !isValidCsrfToken(cookieToken)
  ) {
    return response.status(403).json({ message: 'The CSRF token is missing or invalid.' })
  }

  return next()
}
