import http from 'node:http'
import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import { Server } from 'socket.io'
import app from './app.js'
import { connectDatabase } from './config/database.js'
import { assertRuntimeConfig, config } from './config/env.js'
import User from './models/User.js'
import { normalizeAdminMobile } from './utils/auth.js'
import { generateAdminLoginId } from './services/adminCredentials.js'
import { configureSockets } from './socket.js'
import { setRealtimeServer } from './realtime/index.js'
import { attachRedisAdapter } from './realtime/redisAdapter.js'
import { logger } from './utils/logger.js'
import { startSchemeLifecycleJobs, stopSchemeLifecycleJobs } from './services/schemeLifecycle.js'
import { startItdaAutoDecisionJobs, stopItdaAutoDecisionJobs } from './services/itdaAutoDecision.js'
import { startGrievanceEscalationJobs, stopGrievanceEscalationJobs } from './services/grievances.js'
import {
  startOpportunityScheduler,
  stopOpportunityScheduler,
} from './services/opportunityScheduler.js'

async function provisionSuperAdmin() {
  const { SUPER_ADMIN_NAME, SUPER_ADMIN_MOBILE, SUPER_ADMIN_PASSWORD } = process.env
  const supplied = [SUPER_ADMIN_NAME, SUPER_ADMIN_MOBILE, SUPER_ADMIN_PASSWORD].filter(
    Boolean,
  ).length
  if (supplied === 0) {
    logger.warn(
      'Initial Super Admin is not configured. Set SUPER_ADMIN_NAME, SUPER_ADMIN_MOBILE, and SUPER_ADMIN_PASSWORD to provision one.',
    )
    return
  }
  if (
    supplied !== 3 ||
    SUPER_ADMIN_PASSWORD.length < 12 ||
    Buffer.byteLength(SUPER_ADMIN_PASSWORD, 'utf8') > 72
  ) {
    throw new Error('Provide all SUPER_ADMIN_* values and use a password of 12 to 72 UTF-8 bytes.')
  }
  const mobile = normalizeAdminMobile(SUPER_ADMIN_MOBILE)
  if (!mobile)
    throw new Error('SUPER_ADMIN_MOBILE must be a valid mobile number in international format.')
  const existing = await User.findOne({ mobile })
  if (existing) {
    if (existing.role !== 'super_admin')
      throw new Error('SUPER_ADMIN_MOBILE is already assigned to a non-Super Admin account.')
    return
  }
  await User.create({
    name: SUPER_ADMIN_NAME.trim(),
    fullName: SUPER_ADMIN_NAME.trim(),
    mobile,
    loginId: await generateAdminLoginId('super_admin'),
    passwordHash: await bcrypt.hash(SUPER_ADMIN_PASSWORD, 12),
    role: 'super_admin',
    status: 'active',
    isVerified: true,
  })
  logger.info('Initial Super Admin account provisioned.')
}

async function assignMissingAdminLoginIds() {
  const administrators = await User.find({
    role: { $in: ['super_admin', 'state_admin', 'itda_admin'] },
    $or: [{ loginId: { $exists: false } }, { loginId: null }, { loginId: '' }],
  })
    .select('_id role')
    .lean()

  for (const administrator of administrators) {
    await User.updateOne(
      {
        _id: administrator._id,
        $or: [{ loginId: { $exists: false } }, { loginId: null }, { loginId: '' }],
      },
      { $set: { loginId: await generateAdminLoginId(administrator.role) } },
    )
  }

  if (administrators.length) {
    logger.info(`Assigned login IDs to ${administrators.length} existing administrator account(s).`)
  }
}

async function start() {
  assertRuntimeConfig()
  await connectDatabase()
  await provisionSuperAdmin()
  await assignMissingAdminLoginIds()
  const server = http.createServer(app)
  const io = new Server(server, {
    cors: { origin: config.clientOrigins, credentials: true },
  })
  const closeRedisAdapter = config.socketRedisAdapter
    ? await attachRedisAdapter(io, { url: config.redisUrl })
    : async () => {}
  app.set('io', io)
  setRealtimeServer(io)
  configureSockets(io)
  startSchemeLifecycleJobs(app)
  startItdaAutoDecisionJobs(app)
  startGrievanceEscalationJobs(app)
  startOpportunityScheduler(app)
  server.listen(config.port, () => {
    logger.info(`YUVATHA API listening on port ${config.port}.`)
    if (config.loadTestMode) {
      logger.warn('LOAD_TEST_MODE=true: sign-in and OTP rate limits are off (load testing only).')
    }
    if (config.adminMfaDisabled) {
      logger.warn(
        'ADMIN_MFA_DISABLED=true: Super and State Admins sign in without an authenticator code (development only).',
      )
    }
  })

  const shutdown = async () => {
    stopSchemeLifecycleJobs()
    stopItdaAutoDecisionJobs()
    stopGrievanceEscalationJobs()
    stopOpportunityScheduler()
    server.close(async () => {
      await io.close()
      await closeRedisAdapter()
      await mongoose.disconnect()
      process.exit(0)
    })
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

start().catch((error) => {
  logger.error('Unable to start YUVATHA API:', { message: error.message, stack: error.stack })
  process.exitCode = 1
})
