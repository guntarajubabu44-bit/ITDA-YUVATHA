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

function localDevelopmentAliases(origin) {
  const url = new URL(origin)
  if (url.hostname === 'localhost') {
    url.hostname = '127.0.0.1'
  } else if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost'
  } else {
    return []
  }
  return [url.origin]
}

function normalizedIp(value) {
  return value.startsWith('::ffff:') ? value.slice(7) : value
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientStudentUrl: configuredOrigin(
    process.env.CLIENT_STUDENT_URL,
    'http://localhost:5174',
    'CLIENT_STUDENT_URL',
  ),
  clientAdminUrl: configuredOrigin(
    process.env.CLIENT_ADMIN_URL,
    'http://localhost:5173',
    'CLIENT_ADMIN_URL',
  ),
  clientOrigins: [
    ...new Set(
      [
        configuredOrigin(
          process.env.CLIENT_STUDENT_URL,
          'http://localhost:5174',
          'CLIENT_STUDENT_URL',
        ),
        configuredOrigin(process.env.CLIENT_ADMIN_URL, 'http://localhost:5173', 'CLIENT_ADMIN_URL'),
      ].flatMap((origin) =>
        ['development', 'test'].includes(process.env.NODE_ENV || 'development')
          ? [origin, ...localDevelopmentAliases(origin)]
          : [origin],
      ),
    ),
  ],
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI,
  // Wrap workflow writes in transactions. Needs a replica set (docker-compose runs one).
  mongoTransactions: process.env.MONGO_TRANSACTIONS === 'true',
  // Share Socket.IO rooms across API instances through Redis.
  socketRedisAdapter: process.env.SOCKET_REDIS_ADAPTER === 'true',
  redisUrl: process.env.REDIS_URL || '',
  superAdminSetupToken: process.env.SUPER_ADMIN_SETUP_TOKEN || '',
  accessSecret: process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET,
  refreshSecret: process.env.JWT_REFRESH_SECRET,
  otpPepper: process.env.OTP_PEPPER,
  totpEncryptionKey: process.env.TOTP_ENCRYPTION_KEY,
  // Local development only: skip the authenticator (TOTP) step for Super and State Admins.
  adminMfaDisabled: process.env.ADMIN_MFA_DISABLED === 'true',
  // Load testing only (load/k6): skip the per-IP sign-in and OTP rate limits, which would
  // otherwise answer 429 after five attempts from the load generator. Ignored in production.
  loadTestMode: process.env.LOAD_TEST_MODE === 'true' && process.env.NODE_ENV !== 'production',
  // Hours an application may wait for an ITDA decision before it is decided automatically (0 turns it off).
  itdaAutoDecisionHours: Number(process.env.ITDA_AUTO_DECISION_HOURS ?? 5),
  // Workflow extension (withdraw/appeal/return/sanction/payment and grievances). Off by default:
  // the new routes answer 404 until it is turned on.
  workflowExtensionsEnabled: process.env.WORKFLOW_EXTENSIONS_ENABLED === 'true',
  // Days a student has to appeal a rejection.
  appealWindowDays: Number(process.env.APPEAL_WINDOW_DAYS || 30),
  // Days each level has to resolve a grievance before it escalates to the next.
  grievanceSlaDays: {
    itda: Number(process.env.GRIEVANCE_SLA_ITDA_DAYS || 7),
    state: Number(process.env.GRIEVANCE_SLA_STATE_DAYS || 10),
    super: Number(process.env.GRIEVANCE_SLA_SUPER_DAYS || 15),
  },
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
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  whatsappTemplateName: process.env.WHATSAPP_TEMPLATE_NAME || '',
  whatsappTemplateLanguage: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en',
  whatsappGraphApiVersion: process.env.WHATSAPP_GRAPH_API_VERSION || '',
  exotelApiKey: process.env.EXOTEL_API_KEY || '',
  exotelApiToken: process.env.EXOTEL_API_TOKEN || '',
  exotelAccountSid: process.env.EXOTEL_ACCOUNT_SID || '',
  exotelApiBaseUrl: process.env.EXOTEL_API_BASE_URL || 'https://api.in.exotel.com',
  exotelCallerId: process.env.EXOTEL_CALLER_ID || '',
  exotelAppUrl: process.env.EXOTEL_APP_URL || '',
  exotelWebhookBaseUrl: process.env.EXOTEL_WEBHOOK_BASE_URL || '',
  exotelWebhookToken: process.env.EXOTEL_WEBHOOK_TOKEN || '',
  exotelBackupPhone: process.env.EXOTEL_BACKUP_PHONE || '',
  eligibilityMinAge: Number(process.env.ELIGIBILITY_MIN_AGE || 18),
  eligibilityMaxAge: Number(process.env.ELIGIBILITY_MAX_AGE || 30),
  eligibilityRequiredCertificateTypes: (
    process.env.ELIGIBILITY_REQUIRED_CERTIFICATE_TYPES || 'type_1'
  )
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
}

export function assertRuntimeConfig() {
  if (config.socketRedisAdapter && !/^rediss?:\/\//.test(config.redisUrl)) {
    throw new Error('Set REDIS_URL (redis:// or rediss://) when SOCKET_REDIS_ADAPTER is true.')
  }
  if (config.superAdminSetupToken && Buffer.byteLength(config.superAdminSetupToken, 'utf8') < 32) {
    throw new Error('SUPER_ADMIN_SETUP_TOKEN must be at least 32 UTF-8 bytes when configured.')
  }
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
    throw new Error(
      'Set all three CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET values.',
    )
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
  if (!Number.isFinite(config.itdaAutoDecisionHours) || config.itdaAutoDecisionHours < 0) {
    throw new Error('ITDA_AUTO_DECISION_HOURS must be 0 (off) or a positive number of hours.')
  }
  if (
    !Number.isInteger(config.appealWindowDays) ||
    config.appealWindowDays < 1 ||
    Object.values(config.grievanceSlaDays).some((days) => !Number.isInteger(days) || days < 1)
  ) {
    throw new Error('APPEAL_WINDOW_DAYS and GRIEVANCE_SLA_*_DAYS must be whole numbers of days.')
  }
  if (config.adminMfaDisabled && !['development', 'test'].includes(config.nodeEnv)) {
    throw new Error('ADMIN_MFA_DISABLED is allowed only when NODE_ENV is development or test.')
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
  if (config.exotelWebhookToken && Buffer.byteLength(config.exotelWebhookToken, 'utf8') < 32) {
    throw new Error('EXOTEL_WEBHOOK_TOKEN must be at least 32 UTF-8 bytes when configured.')
  }
  if (config.exotelBackupPhone) {
    let digits = config.exotelBackupPhone.replace(/\D/g, '')
    if (digits.startsWith('091') && digits.length === 13) digits = digits.slice(1)
    const national =
      digits.startsWith('91') && digits.length === 12
        ? digits.slice(2)
        : digits.startsWith('0') && digits.length === 11
          ? digits.slice(1)
          : digits
    if (!/^[6-9]\d{9}$/.test(national)) {
      throw new Error('EXOTEL_BACKUP_PHONE must be a valid Indian mobile number.')
    }
  }
  try {
    const url = new URL(config.exotelApiBaseUrl)
    if (url.protocol !== 'https:') throw new Error('invalid protocol')
  } catch {
    throw new Error('EXOTEL_API_BASE_URL must be a valid HTTPS URL.')
  }
}
