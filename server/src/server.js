import http from 'node:http'
import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import { Server } from 'socket.io'
import app from './app.js'
import { connectDatabase } from './config/database.js'
import { assertRuntimeConfig, config } from './config/env.js'
import User from './models/User.js'
import { normalizeMobile } from './utils/auth.js'
import { configureSockets } from './socket.js'
import { logger } from './utils/logger.js'
import { startSchemeLifecycleJobs, stopSchemeLifecycleJobs } from './services/schemeLifecycle.js'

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
  const mobile = normalizeMobile(SUPER_ADMIN_MOBILE)
  if (!mobile) throw new Error('SUPER_ADMIN_MOBILE must be a valid Indian mobile number.')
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
    passwordHash: await bcrypt.hash(SUPER_ADMIN_PASSWORD, 12),
    role: 'super_admin',
    status: 'active',
    isVerified: true,
  })
  logger.info('Initial Super Admin account provisioned.')
}

async function start() {
  assertRuntimeConfig()
  await connectDatabase()
  await provisionSuperAdmin()
  const server = http.createServer(app)
  const io = new Server(server, {
    cors: { origin: config.clientOrigins, credentials: true },
  })
  app.set('io', io)
  configureSockets(io)
  startSchemeLifecycleJobs(app)
  server.listen(config.port, () => logger.info(`YUVATHA API listening on port ${config.port}.`))

  const shutdown = async () => {
    stopSchemeLifecycleJobs()
    server.close(async () => {
      await io.close()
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
