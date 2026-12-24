<<<<<<< HEAD
import 'dotenv/config'

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5174',
  mongoUri: process.env.MONGODB_URI,
  accessSecret: process.env.JWT_ACCESS_SECRET,
  refreshSecret: process.env.JWT_REFRESH_SECRET,
  otpPepper: process.env.OTP_PEPPER,
  otpMode: process.env.OTP_MODE || 'disabled',
  msg91AuthKey: process.env.MSG91_AUTH_KEY,
  msg91TemplateId: process.env.MSG91_TEMPLATE_ID,
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET,
}

export function assertRuntimeConfig() {
  for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'OTP_PEPPER']) {
    const value = process.env[name] || ''
    if (value.length < 32 || /^replace-with/i.test(value)) {
      throw new Error(`${name} must be set to a random value of at least 32 characters.`)
    }
  }
  if (!config.mongoUri || /<username>|<password>|<cluster>|<database>/i.test(config.mongoUri)) {
    throw new Error('Set a valid MONGODB_URI in Backend/.env before starting the API.')
  }
  if (config.nodeEnv === 'production' && config.otpMode === 'test') {
    throw new Error('Test OTP mode is forbidden in production.')
  }
  if (!['disabled', 'test', 'msg91'].includes(config.otpMode)) {
    throw new Error('OTP_MODE must be disabled, test, or msg91.')
  }
  if (config.otpMode === 'msg91'
    && (!config.msg91AuthKey || /^your_/i.test(config.msg91AuthKey)
      || !config.msg91TemplateId || /^your_/i.test(config.msg91TemplateId))) {
    throw new Error('Set valid MSG91_AUTH_KEY and MSG91_TEMPLATE_ID values when OTP_MODE=msg91.')
  }
}
=======
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanFromString = (defaultValue) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return defaultValue;
      return val.toLowerCase() === 'true';
    });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    APP_NAME: z.string().trim().min(1).default('YUVATHA AP API'),
    API_PREFIX: z
      .string()
      .trim()
      .refine((val) => val.startsWith('/'), 'API_PREFIX must start with "/"')
      .default('/api/v1'),
    CORS_ORIGIN: z.string().default('*'),
    LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'debug']).default('info'),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),

    MONGODB_URI: z.string().trim().optional(),
    MONGODB_MAX_POOL_SIZE: z.coerce.number().int().positive().default(10),
    MONGODB_CONNECT_RETRIES: z.coerce.number().int().min(0).default(5),
    MONGODB_RETRY_DELAY_MS: z.coerce.number().int().min(0).default(3000),
    MONGODB_FAIL_FAST: z.string().optional(),

    JWT_ACCESS_SECRET: z.string().optional(),
    JWT_REFRESH_SECRET: z.string().optional(),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

    ENCRYPTION_KEY: z.string().optional(),

    REDIS_HOST: z.string().default('127.0.0.1'),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    REDIS_PASSWORD: z.string().optional().default(''),
    REDIS_URL: z.string().optional().default(''),

    FIREBASE_PROJECT_ID: z.string().optional().default(''),
    FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
    FIREBASE_PRIVATE_KEY: z.string().optional().default(''),

    SMS_PROVIDER: z.enum(['console', 'msg91', 'twilio']).default('console'),
    MSG91_AUTH_KEY: z.string().optional().default(''),
    MSG91_SENDER_ID: z.string().optional().default('YUVTAP'),
    MSG91_TEMPLATE_ID: z.string().optional().default(''),
    MSG91_NOTIFICATION_TEMPLATE_ID: z.string().optional().default(''),
    TWILIO_ACCOUNT_SID: z.string().optional().default(''),
    TWILIO_AUTH_TOKEN: z.string().optional().default(''),
    TWILIO_PHONE_NUMBER: z.string().optional().default(''),

    WHATSAPP_PROVIDER: z.enum(['console', 'meta']).default('console'),
    WHATSAPP_API_URL: z.string().optional().default('https://graph.facebook.com/v21.0'),
    WHATSAPP_ACCESS_TOKEN: z.string().optional().default(''),
    WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(''),
    WHATSAPP_NOTIFICATION_TEMPLATE_NAME: z.string().optional().default(''),
    WHATSAPP_NOTIFICATION_TEMPLATE_LANGUAGE: z.string().optional().default('en'),

    SMTP_HOST: z.string().optional().default(''),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: booleanFromString(false),
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASS: z.string().optional().default(''),
    EMAIL_FROM: z.string().optional().default('YUVATHA AP <noreply@yuvatha.ap.gov.in>'),

    INTEGRATION_NAIPUNYAM_ENABLED: booleanFromString(false),
    INTEGRATION_NCS_ENABLED: booleanFromString(false),
    INTEGRATION_SKILL_INDIA_ENABLED: booleanFromString(false),
    INTEGRATION_DIGILOCKER_ENABLED: booleanFromString(false),
    PARTNER_EMPLOYERS_ENABLED: booleanFromString(false),
    INTEGRATION_TIMEOUT_MS: z.coerce.number().int().positive().default(2500),
    INTEGRATION_RETRIES: z.coerce.number().int().min(0).max(3).default(1),
    NOTICE_REPORT_SLA_HOURS: z.coerce.number().int().positive().default(48),

    STORAGE_PROVIDER: z.enum(['cloudinary', 's3', 'local']).default('cloudinary'),
    CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
    CLOUDINARY_API_KEY: z.string().optional().default(''),
    CLOUDINARY_API_SECRET: z.string().optional().default(''),
    AWS_REGION: z.string().optional().default('ap-south-1'),
    AWS_ACCESS_KEY_ID: z.string().optional().default(''),
    AWS_SECRET_ACCESS_KEY: z.string().optional().default(''),
    AWS_S3_BUCKET: z.string().optional().default(''),

    SUPER_ADMIN_NAME: z.string().trim().default('YUVATHA AP Super Admin'),
    SUPER_ADMIN_MOBILE: z.string().trim().default('9999999999'),
    SUPER_ADMIN_EMAIL: z.string().trim().default('superadmin@yuvatha.ap.gov.in'),
    SUPER_ADMIN_PASSWORD: z.string().default('SuperAdmin@2026!'),
  })
  .superRefine((data, ctx) => {
    const isTest = data.NODE_ENV === 'test';

    if (!isTest && !data.MONGODB_URI) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI is required when NODE_ENV is not "test"',
      });
    }

    if (!isTest && (!data.JWT_ACCESS_SECRET || data.JWT_ACCESS_SECRET.length < 16)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET must be at least 16 characters',
      });
    }

    if (!isTest && (!data.JWT_REFRESH_SECRET || data.JWT_REFRESH_SECRET.length < 16)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must be at least 16 characters',
      });
    }
  });

/**
 * Parses and validates environment variables against the schema.
 * Throws a descriptive error if validation fails.
 */
export function parseEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'ENV'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Environment validation failed: ${issues}`);
  }

  const v = parsed.data;
  const corsOrigins =
    v.CORS_ORIGIN.trim() === '*'
      ? '*'
      : v.CORS_ORIGIN.split(',')
          .map((origin) => origin.trim())
          .filter(Boolean);

  const failFastDefault = v.NODE_ENV === 'production';
  const failFast =
    v.MONGODB_FAIL_FAST !== undefined && v.MONGODB_FAIL_FAST !== ''
      ? v.MONGODB_FAIL_FAST.toLowerCase() === 'true'
      : failFastDefault;

  return Object.freeze({
    nodeEnv: v.NODE_ENV,
    isProduction: v.NODE_ENV === 'production',
    isDevelopment: v.NODE_ENV === 'development',
    isTest: v.NODE_ENV === 'test',
    port: v.PORT,
    appName: v.APP_NAME,
    apiPrefix: v.API_PREFIX,
    corsOrigins,
    logLevel: v.LOG_LEVEL,
    rateLimit: Object.freeze({
      windowMs: v.RATE_LIMIT_WINDOW_MS,
      max: v.RATE_LIMIT_MAX,
    }),
    mongo: Object.freeze({
      uri: v.MONGODB_URI || 'mongodb://127.0.0.1:27017/yuvatha_ap_test',
      maxPoolSize: v.MONGODB_MAX_POOL_SIZE,
      connectRetries: v.MONGODB_CONNECT_RETRIES,
      retryDelayMs: v.MONGODB_RETRY_DELAY_MS,
      failFast,
    }),
    jwt: Object.freeze({
      accessSecret: v.JWT_ACCESS_SECRET || 'test_access_secret_key_for_jest_only',
      refreshSecret: v.JWT_REFRESH_SECRET || 'test_refresh_secret_key_for_jest_only',
      accessExpiresIn: v.JWT_ACCESS_EXPIRES_IN,
      refreshExpiresIn: v.JWT_REFRESH_EXPIRES_IN,
    }),
    encryptionKey: v.ENCRYPTION_KEY || '',
    redis: Object.freeze({
      host: v.REDIS_HOST,
      port: v.REDIS_PORT,
      password: v.REDIS_PASSWORD,
      url: v.REDIS_URL,
    }),
    fcm: Object.freeze({
      projectId: v.FIREBASE_PROJECT_ID,
      clientEmail: v.FIREBASE_CLIENT_EMAIL,
      privateKey: v.FIREBASE_PRIVATE_KEY,
    }),
    sms: Object.freeze({
      provider: v.SMS_PROVIDER,
      msg91AuthKey: v.MSG91_AUTH_KEY,
      msg91SenderId: v.MSG91_SENDER_ID,
      msg91TemplateId: v.MSG91_TEMPLATE_ID,
      msg91NotificationTemplateId: v.MSG91_NOTIFICATION_TEMPLATE_ID,
      twilioAccountSid: v.TWILIO_ACCOUNT_SID,
      twilioAuthToken: v.TWILIO_AUTH_TOKEN,
      twilioPhoneNumber: v.TWILIO_PHONE_NUMBER,
    }),
    whatsapp: Object.freeze({
      provider: v.WHATSAPP_PROVIDER,
      apiUrl: v.WHATSAPP_API_URL,
      accessToken: v.WHATSAPP_ACCESS_TOKEN,
      phoneNumberId: v.WHATSAPP_PHONE_NUMBER_ID,
      notificationTemplateName: v.WHATSAPP_NOTIFICATION_TEMPLATE_NAME,
      notificationTemplateLanguage: v.WHATSAPP_NOTIFICATION_TEMPLATE_LANGUAGE,
    }),
    smtp: Object.freeze({
      host: v.SMTP_HOST,
      port: v.SMTP_PORT,
      secure: v.SMTP_SECURE,
      user: v.SMTP_USER,
      pass: v.SMTP_PASS,
      from: v.EMAIL_FROM,
    }),
    integrations: Object.freeze({
      timeoutMs: v.INTEGRATION_TIMEOUT_MS,
      retries: v.INTEGRATION_RETRIES,
      naipunyam: Object.freeze({ enabled: v.INTEGRATION_NAIPUNYAM_ENABLED }),
      ncs: Object.freeze({ enabled: v.INTEGRATION_NCS_ENABLED }),
      skillIndia: Object.freeze({ enabled: v.INTEGRATION_SKILL_INDIA_ENABLED }),
      digilocker: Object.freeze({ enabled: v.INTEGRATION_DIGILOCKER_ENABLED }),
      partnerEmployersEnabled: v.PARTNER_EMPLOYERS_ENABLED,
    }),
    noticeReportSlaHours: v.NOTICE_REPORT_SLA_HOURS,
    storage: Object.freeze({
      provider: v.STORAGE_PROVIDER,
      cloudinaryCloudName: v.CLOUDINARY_CLOUD_NAME,
      cloudinaryApiKey: v.CLOUDINARY_API_KEY,
      cloudinaryApiSecret: v.CLOUDINARY_API_SECRET,
      awsRegion: v.AWS_REGION,
      awsAccessKeyId: v.AWS_ACCESS_KEY_ID,
      awsSecretAccessKey: v.AWS_SECRET_ACCESS_KEY,
      awsS3Bucket: v.AWS_S3_BUCKET,
    }),
    superAdmin: Object.freeze({
      fullName: v.SUPER_ADMIN_NAME,
      mobile: v.SUPER_ADMIN_MOBILE,
      email: v.SUPER_ADMIN_EMAIL,
      password: v.SUPER_ADMIN_PASSWORD,
    }),
  });
}

export const env = parseEnv(process.env);
>>>>>>> e4aafd0f7d29b42f3182bcc7d68e0f6bdcf48050
