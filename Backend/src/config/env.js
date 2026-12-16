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
