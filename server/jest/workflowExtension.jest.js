import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import express from 'express'
import request from 'supertest'

// Table-driven tests for the workflow extension, plus a concurrency test. The Application model
// is replaced by an in-memory store whose findOneAndUpdate is a compare-and-set, as MongoDB's is:
// it only applies when the filter (including the status that was read) still matches.

const store = new Map()
const createAudit = jest.fn()
const sendNotificationToUser = jest.fn()
const tick = () => new Promise((resolve) => setImmediate(resolve))
const clone = (value) => structuredClone(value)

function matches(doc, filter) {
  return Object.entries(filter).every(([key, condition]) => {
    const value = key.split('.').reduce((current, part) => current?.[part], doc)
    if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
      if ('$in' in condition) return condition.$in.map(String).includes(String(value))
      if ('$exists' in condition) return (value !== undefined) === condition.$exists
    }
    return String(value) === String(condition)
  })
}

function setPath(doc, key, value) {
  const parts = key.split('.')
  let target = doc
  for (const part of parts.slice(0, -1)) target = target[part] ??= {}
  target[parts.at(-1)] = value
}

const findOneAndUpdate = jest.fn(async (filter, update) => {
  await tick()
  const doc = store.get(String(filter._id))
  if (!doc || !matches(doc, filter)) return null
  for (const [key, value] of Object.entries(update.$set || {})) setPath(doc, key, clone(value))
  for (const [key, value] of Object.entries(update.$push || {}))
    (doc[key] ??= []).push(clone(value))
  doc.updatedAt = new Date()
  return clone(doc)
})

const findOne = jest.fn((filter) => ({
  select: async () => {
    await tick()
    const doc = [...store.values()].find((candidate) => matches(candidate, filter))
    return doc ? clone(doc) : null
  },
}))

jest.unstable_mockModule('../src/models/Application.js', () => ({
  default: { findOne, findOneAndUpdate },
}))
jest.unstable_mockModule('../src/models/AuditLog.js', () => ({ default: { create: createAudit } }))
jest.unstable_mockModule('../src/services/notificationService.js', () => ({
  sendNotificationToUser,
  notifyUsers: jest.fn(),
}))
const studentId = '507f1f77bcf86cd799439012'
jest.unstable_mockModule('../src/middleware/authenticate.js', () => ({
  authenticateStudent: (req, _res, next) => {
    req.user = { _id: studentId, role: 'student' }
    next()
  },
  authenticateAdmin: (_req, _res, next) => next(),
  authenticateAnyUser: (_req, _res, next) => next(),
  authorizeRoles: () => (_req, _res, next) => next(),
}))

const { config } = await import('../src/config/env.js')
const shared = await import('@yuvatha/shared/application')
const { transitionApplicationExtended } =
  await import('../src/services/applicationWorkflowExtended.js')
const { assertValidApplicationTransition } = await import('../src/services/applicationWorkflow.js')
const { studentWorkflowRoutes, stateWorkflowRoutes } =
  await import('../src/routes/workflowExtension.js')

const {
  allApplicationStatuses,
  applicationTransitions,
  extendedApplicationTransitions,
  newApplicationTransitions,
} = shared

const applicationId = '507f1f77bcf86cd799439011'
const districtId = '507f1f77bcf86cd799439020'
const stateActor = { _id: '507f1f77bcf86cd799439013', role: 'state_admin' }

function seed(status, extra = {}) {
  store.clear()
  store.set(applicationId, {
    _id: applicationId,
    applicationNo: 'YUV-2026-000001',
    studentId,
    itdaId: '507f1f77bcf86cd799439030',
    districtId,
    status,
    statusHistory: [{ status, at: new Date() }],
    updatedAt: new Date(),
    ...extra,
  })
}

const errorHandler = (error, _req, res, _next) =>
  res.status(error.status || 500).json({ message: error.message })

const serviceApp = express()
serviceApp.use(express.json())
serviceApp.post('/transition', async (req, res, next) => {
  try {
    const { application } = await transitionApplicationExtended({
      application: { _id: applicationId, studentId, status: req.body.fromStatus },
      toStatus: req.body.toStatus,
      actor: stateActor,
      request: { ip: '127.0.0.1', get: () => 'jest' },
      remark: req.body.remark || '',
    })
    res.json({ status: application.status })
  } catch (error) {
    next(error)
  }
})
serviceApp.use(errorHandler)

const routeApp = express()
routeApp.use(express.json())
routeApp.use('/api', studentWorkflowRoutes)
routeApp.use(
  '/api/state',
  (req, _res, next) => {
    req.user = stateActor
    next()
  },
  stateWorkflowRoutes(async () => ({
    districtIds: [districtId],
    itdaIds: [],
    state: { _id: 'state' },
  })),
)
routeApp.use(errorHandler)

beforeEach(() => {
  config.workflowExtensionsEnabled = true
})
afterEach(() => {
  findOne.mockClear()
  findOneAndUpdate.mockClear()
  createAudit.mockReset()
  sendNotificationToUser.mockReset()
})

const allowedPairs = Object.entries(extendedApplicationTransitions).flatMap(([from, targets]) =>
  targets.map((to) => [from, to]),
)
const forbiddenPairs = allApplicationStatuses.flatMap((from) =>
  allApplicationStatuses
    .filter((to) => !extendedApplicationTransitions[from]?.includes(to))
    .map((to) => [from, to]),
)
const newOnlyPairs = Object.entries(newApplicationTransitions).flatMap(([from, targets]) =>
  targets.filter((to) => !applicationTransitions[from]?.includes(to)).map((to) => [from, to]),
)

describe('extended transition table', () => {
  test('keeps every original transition', () => {
    for (const [from, targets] of Object.entries(applicationTransitions)) {
      expect(extendedApplicationTransitions[from]).toEqual(expect.arrayContaining(targets))
    }
  })

  test.each(allowedPairs)(
    'allows %s -> %s: statusHistory, audit log, notification',
    async (from, to) => {
      seed(from)
      const response = await request(serviceApp)
        .post('/transition')
        .send({ fromStatus: from, toStatus: to })

      expect(response.status).toBe(200)
      expect(response.body.status).toBe(to)
      const [filter, update] = findOneAndUpdate.mock.calls[0]
      expect(filter).toEqual(expect.objectContaining({ _id: applicationId, status: from }))
      expect(update.$push.statusHistory).toEqual(
        expect.objectContaining({ status: to, by: stateActor._id }),
      )
      expect(store.get(applicationId).statusHistory.at(-1).status).toBe(to)
      expect(createAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          action: `application.status.${to}`,
          entity: 'Application',
          before: { status: from },
          after: expect.objectContaining({ status: to }),
        }),
      )
      expect(sendNotificationToUser).toHaveBeenCalledWith(
        expect.objectContaining({ userId: studentId, target: { applicationId, status: to } }),
      )
    },
  )

  test.each(forbiddenPairs)('forbids %s -> %s with 409 and writes nothing', async (from, to) => {
    seed(from)
    const response = await request(serviceApp)
      .post('/transition')
      .send({ fromStatus: from, toStatus: to })

    expect(response.status).toBe(409)
    expect(response.body.message).toBe(`Application status cannot change from ${from} to ${to}.`)
    expect(findOneAndUpdate).not.toHaveBeenCalled()
    expect(createAudit).not.toHaveBeenCalled()
    expect(sendNotificationToUser).not.toHaveBeenCalled()
  })

  test.each(newOnlyPairs)('the original workflow still refuses the new %s -> %s', (from, to) => {
    expect(() => assertValidApplicationTransition(from, to)).toThrow(
      expect.objectContaining({
        status: 409,
        message: `Application status cannot change from ${from} to ${to}.`,
      }),
    )
  })

  test('a status changed after it was read is a 409 and writes nothing else', async () => {
    seed('sanctioned')
    const response = await request(serviceApp)
      .post('/transition')
      .send({ fromStatus: 'state_approved', toStatus: 'sanctioned' })

    expect(response.status).toBe(409)
    expect(response.body.message).toBe('The application has already been updated.')
    expect(createAudit).not.toHaveBeenCalled()
    expect(sendNotificationToUser).not.toHaveBeenCalled()
  })
})

describe('concurrency', () => {
  test('two simultaneous withdrawals: one succeeds, the other gets 409', async () => {
    seed('under_itda_review')
    const send = () =>
      request(routeApp).post(`/api/student/applications/${applicationId}/withdraw`).send({})
    const responses = await Promise.all([send(), send()])

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409])
    expect(responses.find((r) => r.status === 409).body.message).toBe(
      'The application has already been updated.',
    )
    expect(
      store.get(applicationId).statusHistory.filter((entry) => entry.status === 'withdrawn'),
    ).toHaveLength(1)
    expect(createAudit).toHaveBeenCalledTimes(1)
    expect(sendNotificationToUser).toHaveBeenCalledTimes(1)
  })

  test('two simultaneous sanctions: exactly one applies', async () => {
    seed('state_approved')
    const [first, second] = await Promise.all([
      request(routeApp)
        .patch(`/api/state/applications/${applicationId}/sanction`)
        .send({ amount: 5000 }),
      request(routeApp)
        .patch(`/api/state/applications/${applicationId}/sanction`)
        .send({ amount: 6000 }),
    ])
    expect([first.status, second.status].sort()).toEqual([200, 409])
    expect(
      store.get(applicationId).statusHistory.filter((entry) => entry.status === 'sanctioned'),
    ).toHaveLength(1)
  })

  test('two simultaneous appeals: only one is recorded', async () => {
    seed('state_rejected')
    const send = () =>
      request(routeApp)
        .post(`/api/student/applications/${applicationId}/appeal`)
        .send({ reason: 'Documents were valid.' })
    const responses = await Promise.all([send(), send()])
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409])
  })
})

describe('route rules', () => {
  test('every new route answers 404 while the flag is off', async () => {
    config.workflowExtensionsEnabled = false
    seed('submitted')
    const calls = [
      request(routeApp).post(`/api/student/applications/${applicationId}/withdraw`).send({}),
      request(routeApp)
        .post(`/api/student/applications/${applicationId}/appeal`)
        .send({ reason: 'x' }),
      request(routeApp).get('/api/student/grievances'),
      request(routeApp)
        .patch(`/api/state/applications/${applicationId}/return`)
        .send({ remark: 'x' }),
      request(routeApp)
        .patch(`/api/state/applications/${applicationId}/sanction`)
        .send({ amount: 1 }),
      request(routeApp)
        .patch(`/api/state/applications/${applicationId}/payment`)
        .send({ status: 'initiate' }),
    ]
    for (const response of await Promise.all(calls)) expect(response.status).toBe(404)
    expect(findOneAndUpdate).not.toHaveBeenCalled()
  })

  test.each([
    ['draft', 200],
    ['submitted', 200],
    ['more_info_needed', 200],
    ['under_itda_review', 200],
    ['itda_verified', 200],
    ['returned_to_itda', 200],
    ['itda_rejected', 409],
    ['state_approved', 409],
    ['state_rejected', 409],
    ['withdrawn', 409],
    ['appealed', 409],
    ['sanctioned', 409],
    ['payment_initiated', 409],
    ['paid', 409],
    ['payment_failed', 409],
  ])('withdraw from %s -> %i', async (status, expected) => {
    seed(status)
    const response = await request(routeApp)
      .post(`/api/student/applications/${applicationId}/withdraw`)
      .send({ reason: 'Moving away' })
    expect(response.status).toBe(expected)
    if (expected === 200) expect(store.get(applicationId).withdrawal.reason).toBe('Moving away')
  })

  test('a student cannot withdraw another student’s application', async () => {
    seed('submitted', { studentId: '507f1f77bcf86cd799439099' })
    const response = await request(routeApp)
      .post(`/api/student/applications/${applicationId}/withdraw`)
      .send({})
    expect(response.status).toBe(404)
  })

  test('appeal needs a reason, a rejection, the window and no earlier appeal', async () => {
    const appeal = (body = { reason: 'Please review again.' }) =>
      request(routeApp).post(`/api/student/applications/${applicationId}/appeal`).send(body)

    seed('itda_rejected')
    expect((await appeal({})).status).toBe(400)
    seed('state_approved')
    expect((await appeal()).status).toBe(409)
    seed('itda_rejected', {
      statusHistory: [
        {
          status: 'itda_rejected',
          at: new Date(Date.now() - (config.appealWindowDays + 1) * 86_400_000),
        },
      ],
    })
    expect((await appeal()).body.message).toMatch(/within \d+ days/)
    seed('state_rejected', { appeal: { filedAt: new Date(), fromStatus: 'itda_rejected' } })
    expect((await appeal()).body.message).toBe('This application has already been appealed once.')
    seed('itda_rejected')
    const ok = await appeal()
    expect(ok.status).toBe(201)
    expect(store.get(applicationId).appeal).toEqual(
      expect.objectContaining({ fromStatus: 'itda_rejected' }),
    )
  })

  test.each([
    ['initiate', 'sanctioned', {}, 200, 'payment_initiated'],
    ['initiate', 'payment_failed', {}, 200, 'payment_initiated'],
    ['paid', 'payment_initiated', { reference: 'UTR123' }, 200, 'paid'],
    [
      'failed',
      'payment_initiated',
      { reference: 'UTR123', reason: 'Account closed' },
      200,
      'payment_failed',
    ],
    ['paid', 'payment_initiated', {}, 400, 'payment_initiated'],
    ['failed', 'payment_initiated', { reference: 'UTR1' }, 400, 'payment_initiated'],
    ['paid', 'sanctioned', { reference: 'UTR123' }, 409, 'sanctioned'],
    ['initiate', 'state_approved', {}, 409, 'state_approved'],
    ['initiate', 'paid', {}, 409, 'paid'],
    ['refund', 'paid', {}, 400, 'paid'],
  ])('payment %s from %s -> %i', async (status, from, body, expected, finalStatus) => {
    seed(from, { sanction: { amount: 5000 } })
    const response = await request(routeApp)
      .patch(`/api/state/applications/${applicationId}/payment`)
      .send({ status, ...body })
    expect(response.status).toBe(expected)
    expect(store.get(applicationId).status).toBe(finalStatus)
  })

  test('payment attempts are counted across retries', async () => {
    seed('sanctioned', { sanction: { amount: 5000 } })
    const pay = (body) =>
      request(routeApp).patch(`/api/state/applications/${applicationId}/payment`).send(body)
    await pay({ status: 'initiate' })
    await pay({ status: 'failed', reference: 'UTR1', reason: 'Bank down' })
    await pay({ status: 'initiate' })
    expect(store.get(applicationId).payment).toEqual(
      expect.objectContaining({ status: 'initiated', attempts: 2, amount: 5000 }),
    )
  })

  test('return needs a remark and an application awaiting the State', async () => {
    const send = (body) =>
      request(routeApp).patch(`/api/state/applications/${applicationId}/return`).send(body)
    seed('itda_verified')
    expect((await send({})).status).toBe(400)
    expect((await send({ remark: 'Recheck income certificate' })).status).toBe(200)
    seed('state_approved')
    expect((await send({ remark: 'x' })).status).toBe(409)
    seed('appealed', { appeal: { filedAt: new Date() } })
    expect((await send({ remark: 'Recheck' })).status).toBe(200)
    expect(store.get(applicationId).appeal.outcome).toBe('returned_to_itda')
  })

  test('sanction validates the amount and only applies to approved applications', async () => {
    const send = (body) =>
      request(routeApp).patch(`/api/state/applications/${applicationId}/sanction`).send(body)
    seed('state_approved')
    expect((await send({})).status).toBe(400)
    expect((await send({ amount: -5 })).status).toBe(400)
    seed('itda_verified')
    expect((await send({ amount: 5000 })).status).toBe(409)
    seed('state_approved')
    const ok = await send({ amount: 5000, orderNo: 'GO-12' })
    expect(ok.status).toBe(200)
    expect(store.get(applicationId).sanction).toEqual(
      expect.objectContaining({ amount: 5000, orderNo: 'GO-12' }),
    )
  })

  test('appeal decision settles an appeal', async () => {
    const send = (body) =>
      request(routeApp).patch(`/api/state/applications/${applicationId}/appeal-decision`).send(body)
    seed('appealed', { appeal: { filedAt: new Date() } })
    expect((await send({ decision: 'dismiss' })).status).toBe(400)
    expect((await send({ decision: 'uphold' })).status).toBe(200)
    expect(store.get(applicationId)).toEqual(
      expect.objectContaining({
        status: 'state_approved',
        appeal: expect.objectContaining({ outcome: 'upheld' }),
      }),
    )
    seed('state_rejected')
    expect((await send({ decision: 'uphold' })).status).toBe(409)
  })
})
