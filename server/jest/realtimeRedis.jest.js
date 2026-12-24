import { afterAll, beforeAll, describe, expect, jest, test } from '@jest/globals'
import http from 'node:http'
import { Server } from 'socket.io'
import { io as connectClient } from 'socket.io-client'

// Proves the Redis adapter carries events between API instances, without widening who hears
// them. Needs a Redis server: run with REDIS_URL=redis://127.0.0.1:6379 (for example
// `docker compose up redis`). Skipped when REDIS_URL is not set.
const redisUrl = process.env.REDIS_URL
const describeWithRedis = redisUrl ? describe : describe.skip

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)
process.env.TOTP_ENCRYPTION_KEY = 'd'.repeat(32)

const [
  { default: User },
  { configureSockets },
  realtime,
  { attachRedisAdapter },
  { issueAccessToken },
] = await Promise.all([
  import('../src/models/User.js'),
  import('../src/socket.js'),
  import('../src/realtime/index.js'),
  import('../src/realtime/redisAdapter.js'),
  import('../src/utils/auth.js'),
])

function account(id) {
  return {
    _id: id,
    id,
    role: 'student',
    isActive: true,
    isVerified: true,
    status: 'active',
    tokenVersion: 0,
  }
}

const studentA = account('64b0000000000000000000c1')
const studentB = account('64b0000000000000000000c2')
const usersById = new Map([studentA, studentB].map((user) => [user._id, user]))

function query(value) {
  const promise = Promise.resolve(value)
  return Object.assign(promise, { select: () => query(value), lean: () => promise })
}

async function startInstance() {
  const httpServer = http.createServer()
  const io = new Server(httpServer)
  const closeAdapter = await attachRedisAdapter(io, { url: redisUrl })
  configureSockets(io)
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve))
  return {
    io,
    url: `http://127.0.0.1:${httpServer.address().port}`,
    async close() {
      await io.close()
      await closeAdapter()
    },
  }
}

function connect(url, user) {
  const socket = connectClient(url, {
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    auth: { token: issueAccessToken(user) },
  })
  const received = []
  socket.onAny((event, payload) => received.push({ event, payload }))
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve({ socket, received }))
    socket.once('connect_error', reject)
  })
}

describeWithRedis('Socket.IO Redis adapter across API instances', () => {
  let instanceA
  let instanceB
  const sockets = []

  beforeAll(async () => {
    jest
      .spyOn(User, 'findById')
      .mockImplementation((id) => query(usersById.get(String(id)) || null))
    instanceA = await startInstance()
    instanceB = await startInstance()
  })

  afterAll(async () => {
    for (const { socket } of sockets) socket.disconnect()
    await instanceA?.close()
    await instanceB?.close()
    jest.restoreAllMocks()
  })

  test("an event published on one instance reaches only the owner's socket on another", async () => {
    const a = await connect(instanceB.url, studentA)
    const b = await connect(instanceB.url, studentB)
    sockets.push(a, b)

    // Published on instance A; both sockets are connected to instance B.
    realtime.publish(
      instanceA.io,
      realtime.REALTIME_EVENTS.applicationStatusChanged,
      { applicationId: 'app-1', status: 'more_info_needed' },
      [realtime.realtimeRooms.student(studentB._id)],
    )

    const deadline = Date.now() + 3000
    while (!b.received.length && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    await new Promise((resolve) => setTimeout(resolve, 200))

    expect(b.received).toEqual([
      {
        event: 'application.status_changed',
        payload: { applicationId: 'app-1', status: 'more_info_needed' },
      },
    ])
    expect(a.received).toEqual([])
  })
})
