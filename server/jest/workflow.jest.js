import { afterEach, describe, expect, jest, test } from '@jest/globals'
import express from 'express'
import request from 'supertest'

const findOneAndUpdate = jest.fn()
const createAudit = jest.fn()
const sendNotificationToUser = jest.fn()

jest.unstable_mockModule('../src/models/Application.js', () => ({
  default: { findOneAndUpdate },
}))
jest.unstable_mockModule('../src/models/AuditLog.js', () => ({
  default: { create: createAudit },
}))
jest.unstable_mockModule('../src/services/notificationService.js', () => ({
  sendNotificationToUser,
}))

const { applicationTransitions, assertValidApplicationTransition, transitionApplication } =
  await import('../src/services/applicationWorkflow.js')

const app = express()
app.use(express.json())
app.post('/applications/:id/transitions', async (request, response, next) => {
  try {
    const result = await transitionApplication({
      application: {
        _id: request.params.id,
        studentId: '507f1f77bcf86cd799439012',
        status: request.body.fromStatus,
      },
      toStatus: request.body.toStatus,
      actor: { _id: '507f1f77bcf86cd799439013', role: 'itda_admin' },
      request: { ip: '127.0.0.1', get: () => 'jest' },
      remark: request.body.remark || '',
    })
    return response.json({ application: result.application })
  } catch (error) {
    return next(error)
  }
})
app.use((error, _request, response, _next) =>
  response.status(error.status || 500).json({ message: error.message }),
)

afterEach(() => {
  findOneAndUpdate.mockReset()
  createAudit.mockReset()
  sendNotificationToUser.mockReset()
})

describe('application workflow transitions', () => {
  test.each(
    Object.entries(applicationTransitions).flatMap(([from, destinations]) =>
      destinations.map((to) => [from, to]),
    ),
  )('permits %s -> %s and records audit and notification', async (fromStatus, toStatus) => {
    const updated = {
      _id: '507f1f77bcf86cd799439011',
      studentId: '507f1f77bcf86cd799439012',
      status: toStatus,
    }
    findOneAndUpdate.mockResolvedValue(updated)

    const response = await request(app)
      .post('/applications/507f1f77bcf86cd799439011/transitions')
      .send({ fromStatus, toStatus })

    expect(response.status).toBe(200)
    expect(findOneAndUpdate).toHaveBeenCalledTimes(1)
    expect(createAudit).toHaveBeenCalledTimes(1)
    expect(sendNotificationToUser).toHaveBeenCalledTimes(1)
  })

  test('rejects an invalid transition with HTTP 409 and performs no writes', async () => {
    const response = await request(app)
      .post('/applications/507f1f77bcf86cd799439011/transitions')
      .send({ fromStatus: 'submitted', toStatus: 'state_approved' })

    expect(response.status).toBe(409)
    expect(findOneAndUpdate).not.toHaveBeenCalled()
    expect(createAudit).not.toHaveBeenCalled()
    expect(sendNotificationToUser).not.toHaveBeenCalled()
  })

  test('rejects every invalid status pair', () => {
    const statuses = [
      'submitted',
      'under_itda_review',
      'itda_verified',
      'itda_rejected',
      'state_approved',
      'state_rejected',
      'more_info_needed',
    ]
    for (const from of statuses) {
      for (const to of statuses) {
        if (applicationTransitions[from]?.includes(to)) continue
        let thrown
        try {
          assertValidApplicationTransition(from, to)
        } catch (error) {
          thrown = error
        }
        expect(thrown).toEqual(expect.objectContaining({ status: 409 }))
      }
    }
  })
})
