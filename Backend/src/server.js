import http from 'node:http'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { Server } from 'socket.io'
import app from './app.js'
import { connectDatabase } from './config/database.js'
import { assertRuntimeConfig, config } from './config/env.js'
import User from './models/User.js'
import { normalizeMobile } from './utils/auth.js'
import { configureSockets } from './socket.js'

async function provisionStateAdmin() {
  const { STATE_ADMIN_NAME, STATE_ADMIN_MOBILE, STATE_ADMIN_PASSWORD } = process.env
  const supplied = [STATE_ADMIN_NAME, STATE_ADMIN_MOBILE, STATE_ADMIN_PASSWORD].filter(Boolean).length
  if (supplied === 0) {
    console.warn('Initial State Admin is not configured. Set STATE_ADMIN_NAME, STATE_ADMIN_MOBILE, and STATE_ADMIN_PASSWORD to provision one.')
    return
  }
  if (supplied !== 3 || STATE_ADMIN_PASSWORD.length < 10) {
    throw new Error('Provide all STATE_ADMIN_* values and use a password of at least 10 characters.')
  }
  const mobile = normalizeMobile(STATE_ADMIN_MOBILE)
  if (!mobile) throw new Error('STATE_ADMIN_MOBILE must be a valid Indian mobile number.')
  const existing = await User.findOne({ mobile })
  if (existing) {
    if (existing.role !== 'state_admin') throw new Error('STATE_ADMIN_MOBILE is already assigned to a non-State Admin account.')
    return
  }
  await User.create({
    fullName: STATE_ADMIN_NAME.trim(),
    mobile,
    passwordHash: await bcrypt.hash(STATE_ADMIN_PASSWORD, 12),
    role: 'state_admin',
    isVerified: true,
  })
  console.info('Initial State Admin account provisioned.')
}

async function start() {
  assertRuntimeConfig()
  await connectDatabase()
  await provisionStateAdmin()
  const server = http.createServer(app)
  const io = new Server(server, {
    cors: { origin: config.clientOrigin, credentials: true },
  })
  app.set('io', io)
  configureSockets(io)
  server.listen(config.port, () => console.info(`YUVATHA API listening on port ${config.port}.`))

  const shutdown = async () => {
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
  console.error('Unable to start YUVATHA API:', error.message)
  process.exitCode = 1
})
