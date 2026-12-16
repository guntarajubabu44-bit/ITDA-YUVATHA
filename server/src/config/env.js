import 'dotenv/config'
import { isIP } from 'node:net'

function configuredOrigin(value, fallback, name) {
  try {
    const url = new URL(value || fallback)
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('invalid protocol')
    return url.origin
  } catch {
    throw new Error(`${name} must be a valid HTTP or HTTPS origin.`)
  }
}

function normalizedIp(value) {
  return value.startsWith('::ffff:') ? value.slice(7) : value
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientStudentUrl: configuredOrigin(
    process.env.CLIENT_STUDENT_URL,
    'http://localhost:5173',
    'CLIENT_STUDENT_URL',
  ),
  clientAdminUrl: configuredOrigin(
    process.env.CLIENT_ADMIN_URL,
    'http://localhost:5173',
    'CLIENT_ADMIN_URL',
  ),
  clientOrigins: [...new Set([
    configuredOrigin(process.env.CLIENT_STUDENT_URL, 'http://localhost:5173', 'CLIENT_STUDENT_URL'),
    configuredOrigin(process.env.CLIENT_ADMIN_URL, 'http://localhost:5173', 'CLIENT_ADMIN_URL'),
  ])],
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI,
  accessSecret: process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET,
  refreshSecret: process.env.JWT_REFRESH_SECRET,
  otpPepper: process.env.OTP_PEPPER,
  totpEncryptionKey: process.env.TOTP_ENCRYPTION_KEY,
  adminIpAllowlist: (process.env.ADMIN_IP_ALLOWLIST || '')
    .split(',')
    .map(normalizedIp)
    .map((ip) => ip.trim())
    .filter(Boolean),
  adminSessionTimeoutMs: Number(process.env.ADMIN_SESSION_TIMEOUT_MINUTES || 30) * 60 * 1000,
  trustProxyHops: Number(process.env.TRUST_PROXY_HOPS || 0),
  virusScanRequired:
    process.env.VIRUS_SCAN_REQUIRED === 'true' || process.env.NODE_ENV === 'production',
  otpMode: process.env.OTP_MODE || 'disabled',
  smtpHost: process.env.SMTP_HOST,
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER,
  smtpPassword: process.env.SMTP_PASSWORD,
  smtpFrom: process.env.SMTP_FROM,
  smsProvider: process.env.SMS_PROVIDER || 'msg91',
  smsApiKey: process.env.SMS_API_KEY,
  msg91AuthKey: process.env.MSG91_AUTH_KEY || process.env.SMS_API_KEY,
  msg91TemplateId: process.env.MSG91_TEMPLATE_ID,
  msg91NotificationTemplateId: process.env.MSG91_NOTIFICATION_TEMPLATE_ID,
  eligibilityMinAge: Number(process.env.ELIGIBILITY_MIN_AGE || 18),
  eligibilityMaxAge: Number(process.env.ELIGIBILITY_MAX_AGE || 30),
  eligibilityRequiredCertificateTypes: (process.env.ELIGIBILITY_REQUIRED_CERTIFICATE_TYPES || 'type_1')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
}

export function assertRuntimeConfig() {
  if (
    !Number.isInteger(config.eligibilityMinAge) ||
    !Number.isInteger(config.eligibilityMaxAge) ||
    config.eligibilityMinAge < 0 ||
    config.eligibilityMaxAge > 120 ||
    config.eligibilityMinAge > config.eligibilityMaxAge
  ) {
    throw new Error('Eligibility age limits must be valid whole years between 0 and 120.')
  }
  if (
    config.eligibilityRequiredCertificateTypes.some(
      (value) => !['type_1', 'type_2', 'type_3', 'type_4', 'type_5'].includes(value),
    )
  ) {
    throw new Error('Eligibility certificate requirements must use types type_1 through type_5.')
  }
  const cloudinaryValues = [
    config.cloudinaryCloudName,
    config.cloudinaryApiKey,
    config.cloudinaryApiSecret,
  ]
  if (cloudinaryValues.some(Boolean) && cloudinaryValues.some((value) => !value)) {
    throw new Error('Set all three CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET values.')
  }
  if (
    !Number.isInteger(config.trustProxyHops) ||
    config.trustProxyHops < 0 ||
    config.trustProxyHops > 2
  ) {
    throw new Error('TRUST_PROXY_HOPS must be an integer between 0 and 2.')
  }

  for (const [name, value] of [
    ['JWT_SECRET', config.accessSecret],
    ['JWT_REFRESH_SECRET', config.refreshSecret],
    ['OTP_PEPPER', config.otpPepper],
    ['TOTP_ENCRYPTION_KEY', config.totpEncryptionKey],
  ]) {
    const secret = value || ''
    if (secret.length < 32 || /^replace-with/i.test(secret)) {
      throw new Error(`${name} must be set to a random value of at least 32 characters.`)
    }
  }
  if (!config.mongoUri || /<username>|<password>|<cluster>|<database>/i.test(config.mongoUri)) {
    throw new Error('Set a valid MONGO_URI in server/.env before starting the API.')
  }
  if (config.nodeEnv === 'production' && config.otpMode === 'test') {
    throw new Error('Test OTP mode is forbidden in production.')
  }
  if (!['disabled', 'test', 'msg91'].includes(config.otpMode)) {
    throw new Error('OTP_MODE must be disabled, test, or msg91.')
  }
  if (
    !Number.isInteger(config.adminSessionTimeoutMs) ||
    config.adminSessionTimeoutMs < 5 * 60 * 1000 ||
    config.adminSessionTimeoutMs > 24 * 60 * 60 * 1000
  ) {
    throw new Error('ADMIN_SESSION_TIMEOUT_MINUTES must be between 5 and 1440.')
  }
  if (config.adminIpAllowlist.some((ip) => !isIP(ip))) {
    throw new Error('ADMIN_IP_ALLOWLIST must contain comma-separated IP addresses.')
  }
  if (
    config.otpMode === 'msg91' &&
    (!config.msg91AuthKey ||
      /^your_/i.test(config.msg91AuthKey) ||
      !config.msg91TemplateId ||
      /^your_/i.test(config.msg91TemplateId))
  ) {
    throw new Error('Set valid MSG91_AUTH_KEY and MSG91_TEMPLATE_ID values when OTP_MODE=msg91.')
  }
}
