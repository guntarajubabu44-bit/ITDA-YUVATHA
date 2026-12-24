import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applicationTransitions,
  assertCanOverrideStateDecision,
  assertValidApplicationTransition,
  emitApplicationChanged,
  isValidApplicationTransition,
} from './applicationWorkflow.js'

const statuses = [
  'submitted',
  'under_itda_review',
  'itda_verified',
  'itda_rejected',
  'state_approved',
  'state_rejected',
  'more_info_needed',
  'withdrawn',
]

for (const [fromStatus, destinations] of Object.entries(applicationTransitions)) {
  for (const toStatus of destinations) {
    test(`allows ${fromStatus} -> ${toStatus}`, () => {
      assert.equal(isValidApplicationTransition(fromStatus, toStatus), true)
      assert.doesNotThrow(() => assertValidApplicationTransition(fromStatus, toStatus))
    })
  }
}

for (const fromStatus of statuses) {
  for (const toStatus of statuses) {
    if (applicationTransitions[fromStatus]?.includes(toStatus)) continue
    test(`rejects ${fromStatus} -> ${toStatus} with HTTP 409`, () => {
      assert.equal(isValidApplicationTransition(fromStatus, toStatus), false)
      assert.throws(
        () => assertValidApplicationTransition(fromStatus, toStatus),
        (error) => error.status === 409,
      )
    })
  }
}

test('rejects unknown statuses with HTTP 409', () => {
  assert.equal(isValidApplicationTransition('unknown', 'submitted'), false)
  assert.throws(
    () => assertValidApplicationTransition('unknown', 'submitted'),
    (error) => error.status === 409,
  )
})

test('allows only Super Admin to change an existing final State decision', () => {
  assert.doesNotThrow(() =>
    assertCanOverrideStateDecision('super_admin', 'state_approved', 'state_rejected'),
  )
  assert.throws(
    () => assertCanOverrideStateDecision('state_admin', 'state_approved', 'state_rejected'),
    (error) => error.status === 403,
  )
  assert.throws(
    () => assertCanOverrideStateDecision('super_admin', 'itda_verified', 'state_approved'),
    (error) => error.status === 409,
  )
  assert.throws(
    () => assertCanOverrideStateDecision('super_admin', 'state_approved', 'state_approved'),
    (error) => error.status === 409,
  )
})

test('emits scoped application changes to the assigned ITDA rooms without student details', () => {
  const events = []
  const io = {
    to(room) {
      return {
        emit(event, payload) {
          events.push({ room, event, payload })
        },
      }
    },
  }
  const request = {
    app: { get: () => io },
    adminScope: { itdaCode: 'paderu' },
  }
  const application = {
    _id: 'application-1',
    applicationNo: 'YUV-2026-000001',
    status: 'under_itda_review',
    itdaId: 'itda-object-id',
    studentId: 'private-student-id',
  }

  emitApplicationChanged(request, application)

  assert.deepEqual(
    events.map(({ room, event }) => ({ room, event })),
    [
      { room: 'itda:itda-object-id', event: 'application:changed' },
      { room: 'itda:paderu', event: 'application:changed' },
    ],
  )
  assert.deepEqual(events[0].payload, {
    applicationId: 'application-1',
    applicationNo: 'YUV-2026-000001',
    status: 'under_itda_review',
    updatedAt: null,
  })
  assert.equal('studentId' in events[0].payload, false)
})

test('emits application updates when the request has no resolved ITDA scope', () => {
  const rooms = []
  const io = {
    to(room) {
      rooms.push(room)
      return { emit() {} }
    },
  }

  emitApplicationChanged(
    { app: { get: () => io } },
    { _id: 'application-1', status: 'submitted', itdaId: 'paderu' },
  )

  assert.deepEqual(rooms, ['itda:paderu'])
})
