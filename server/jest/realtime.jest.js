import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import http from 'node:http'
import jwt from 'jsonwebtoken'
import { Server } from 'socket.io'
import { io as connectClient } from 'socket.io-client'

process.env.JWT_SECRET = 'a'.repeat(32)
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32)
process.env.OTP_PEPPER = 'c'.repeat(32)
process.env.TOTP_ENCRYPTION_KEY = 'd'.repeat(32)
process.env.MONGO_TRANSACTIONS = 'false'

const [
  { default: User },
  { default: Itda },
  { default: Application },
  { default: AuditLog },
  { default: Notification },
  { configureSockets },
  realtime,
  { transitionApplication },
  { issueAccessToken },
] = await Promise.all([
  import('../src/models/User.js'),
  import('../src/models/Itda.js'),
  import('../src/models/Application.js'),
  import('../src/models/AuditLog.js'),
  import('../src/models/Notification.js'),
  import('../src/socket.js'),
  import('../src/realtime/index.js'),
  import('../src/services/applicationWorkflow.js'),
  import('../src/utils/auth.js'),
])

const stateId = '64b000000000000000000001'
const itdaA = '64b0000000000000000000a1'
const itdaB = '64b0000000000000000000b1'

function account(id, role, extra = {}) {
  return {
    _id: id,
    id,
    role,
    isActive: true,
    isVerified: true,
    status: 'active',
    tokenVersion: 0,
    ...extra,
  }
}

const users = {
  studentA: account('64b0000000000000000000c1', 'student', { itdaId: 'itda-a' }),
  studentB: account('64b0000000000000000000c2', 'student', { itdaId: 'itda-b' }),
  itdaAdminA: account('64b0000000000000000000d1', 'itda_admin', { assignedItda: itdaA }),
  itdaAdminB: account('64b0000000000000000000d2', 'itda_admin', { assignedItda: itdaB }),
  stateAdmin: account('64b0000000000000000000e1', 'state_admin', { assignedState: stateId }),
  superAdmin: account('64b0000000000000000000f1', 'super_admin'),
}
const usersById = new Map(Object.values(users).map((user) => [user._id, user]))
const itdas = new Map([
  [itdaA, { _id: itdaA, code: 'itda-a', stateId }],
  [itdaB, { _id: itdaB, code: 'itda-b', stateId }],
])

// A Mongoose-like query: awaitable, and chainable with select().lean().
function query(value) {
  const promise = Promise.resolve(value)
  return Object.assign(promise, { select: () => query(value), lean: () => promise })
}

let httpServer
let io
let url
const sockets = []

beforeAll(async () => {
  jest.spyOn(User, 'findById').mockImplementation((id) => query(usersById.get(String(id)) || null))
  jest.spyOn(Itda, 'findById').mockImplementation((id) => query(itdas.get(String(id)) || null))
  jest
    .spyOn(Itda, 'findOne')
    .mockImplementation(({ code }) =>
      query([...itdas.values()].find((itda) => itda.code === code) || null),
    )
  jest.spyOn(AuditLog, 'create').mockResolvedValue({})
  jest
    .spyOn(Notification, 'insertMany')
    .mockImplementation(async (docs) =>
      docs.map((doc, index) => ({ _id: `64b00000000000000000010${index}`, ...doc })),
    )

  httpServer = http.createServer()
  io = new Server(httpServer)
  const app = { get: (key) => (key === 'io' ? io : undefined) }
  realtime.setRealtimeServer(io)
  configureSockets(io)
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve))
  url = `http://127.0.0.1:${httpServer.address().port}`
  globalThis.realtimeTestApp = app
})

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.disconnect()
  realtime.clearRealtimeCaches()
})

afterAll(async () => {
  realtime.setRealtimeServer(null)
  await io.close()
  jest.restoreAllMocks()
})

function connect(user, options = {}) {
  const token = options.token || issueAccessToken(user)
  const socket = connectClient(url, {
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    auth: { token, ...(options.auth || {}) },
    query: options.query,
  })
  sockets.push(socket)
  const received = []
  socket.onAny((event, payload) => received.push({ event, payload }))
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve({ socket, received }))
    socket.once('connect_error', reject)
  })
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 250))
const named = (received, event) => received.filter((entry) => entry.event === event)

async function itdaDecision({ student, itdaId, fromStatus, toStatus, actor }) {
  const application = {
    _id: '64b000000000000000000201',
    applicationNo: 'YUV-2026-000201',
    studentId: student._id,
    itdaId,
    schemeId: '64b000000000000000000301',
    status: fromStatus,
  }
  jest
    .spyOn(Application, 'findOneAndUpdate')
    .mockResolvedValueOnce({ ...application, status: toStatus, updatedAt: new Date() })
  return transitionApplication({
    application,
    toStatus,
    actor,
    request: { app: globalThis.realtimeTestApp, ip: '127.0.0.1', get: () => 'jest' },
    remark: toStatus === 'more_info_needed' ? 'Upload a clearer fee receipt.' : '',
    filter: { itdaId },
  })
}

describe('real-time rooms come only from the verified token', () => {
  test("a student does not receive another ITDA's application events", async () => {
    const studentA = await connect(users.studentA)
    const studentB = await connect(users.studentB)
    const adminA = await connect(users.itdaAdminA)
    const adminB = await connect(users.itdaAdminB)

    await itdaDecision({
      student: users.studentB,
      itdaId: itdaB,
      fromStatus: 'under_itda_review',
      toStatus: 'more_info_needed',
      actor: users.itdaAdminB,
    })
    await settle()

    const changed = named(studentB.received, 'application.status_changed')
    expect(changed).toHaveLength(1)
    expect(changed[0].payload).toMatchObject({
      applicationId: '64b000000000000000000201',
      status: 'more_info_needed',
      fromStatus: 'under_itda_review',
      itdaId: itdaB,
    })
    // No remarks or personal details travel in the event.
    expect(JSON.stringify(changed[0].payload)).not.toContain('fee receipt')
    expect(named(studentB.received, 'notification.created')).toHaveLength(1)
    expect(named(adminB.received, 'application.status_changed')).toHaveLength(1)

    expect(studentA.received).toEqual([])
    expect(adminA.received).toEqual([])
  })

  test('room names sent by the client are ignored', async () => {
    const studentA = await connect(users.studentA, {
      auth: { rooms: [`itda:${itdaB}`, `student:${users.studentB._id}`, 'super'] },
      query: { room: `itda:${itdaB}` },
    })
    studentA.socket.emit('join', `itda:${itdaB}`)
    studentA.socket.emit('subscribe', { room: `student:${users.studentB._id}` })
    await settle()

    await itdaDecision({
      student: users.studentB,
      itdaId: itdaB,
      fromStatus: 'under_itda_review',
      toStatus: 'itda_rejected',
      actor: users.itdaAdminB,
    })
    realtime.publishDocumentVerified(io, {
      document: { _id: 'doc-1', type: 'Fee receipt', verifiedStatus: 'verified' },
      application: { _id: 'app-1', studentId: users.studentB._id, itdaId: itdaB },
    })
    await settle()

    expect(studentA.received).toEqual([])
  })

  test('the State and Super Admin hear about an application once the ITDA forwards it', async () => {
    const state = await connect(users.stateAdmin)
    const superAdmin = await connect(users.superAdmin)

    await itdaDecision({
      student: users.studentA,
      itdaId: itdaA,
      fromStatus: 'submitted',
      toStatus: 'under_itda_review',
      actor: users.itdaAdminA,
    })
    await settle()
    expect(named(state.received, 'application.status_changed')).toHaveLength(0)
    expect(named(superAdmin.received, 'application.status_changed')).toHaveLength(1)

    await itdaDecision({
      student: users.studentA,
      itdaId: itdaA,
      fromStatus: 'under_itda_review',
      toStatus: 'itda_verified',
      actor: users.itdaAdminA,
    })
    await settle()
    expect(named(state.received, 'application.status_changed')).toHaveLength(1)
    // Notifications are private to their recipient.
    expect(named(state.received, 'notification.created')).toHaveLength(0)
  })

  test('rejects a missing, forged or refresh token', async () => {
    await expect(connect(users.studentA, { token: 'not-a-token' })).rejects.toThrow('Unauthorized')
    const forged = jwt.sign(
      { type: 'access', role: 'super_admin', authType: 'admin' },
      'x'.repeat(32),
      {
        audience: 'admin',
        subject: users.studentA._id,
      },
    )
    await expect(connect(users.studentA, { token: forged })).rejects.toThrow('Unauthorized')
    const refresh = jwt.sign(
      { type: 'refresh', role: 'student', authType: 'student', sessionVersion: 0 },
      process.env.JWT_SECRET,
      { audience: 'student', subject: users.studentA._id },
    )
    await expect(connect(users.studentA, { token: refresh })).rejects.toThrow('Unauthorized')
  })

  test('disconnects a socket when its access token expires', async () => {
    const token = jwt.sign(
      { type: 'access', role: 'student', authType: 'student', sessionVersion: 0 },
      process.env.JWT_SECRET,
      { audience: 'student', subject: users.studentA._id, expiresIn: 1 },
    )
    const { socket } = await connect(users.studentA, { token })
    const reason = await new Promise((resolve) => socket.once('disconnect', resolve))
    expect(reason).toBe('io server disconnect')
  })
})
