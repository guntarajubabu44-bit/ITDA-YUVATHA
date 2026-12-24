import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applicationStatuses,
  applicationTransitions,
  assertValidApplicationTransition,
  isValidApplicationTransition,
} from '../src/application.js'

const expectedStatuses = [
  'submitted',
  'under_itda_review',
  'itda_verified',
  'itda_rejected',
  'state_approved',
  'state_rejected',
  'more_info_needed',
  'withdrawn',
]

const expectedTransitions = {
  submitted: ['under_itda_review', 'withdrawn'],
  under_itda_review: ['itda_verified', 'itda_rejected', 'more_info_needed'],
  itda_verified: ['state_approved', 'state_rejected'],
  more_info_needed: ['submitted', 'withdrawn'],
}

test('preserves the application status list and valid workflow transitions', () => {
  assert.deepEqual(applicationStatuses, expectedStatuses)
  assert.deepEqual(applicationTransitions, expectedTransitions)

  for (const [fromStatus, destinations] of Object.entries(expectedTransitions)) {
    for (const toStatus of destinations) {
      assert.equal(isValidApplicationTransition(fromStatus, toStatus), true)
      assert.doesNotThrow(() => assertValidApplicationTransition(fromStatus, toStatus))
    }
  }
})

test('rejects invalid and unknown transitions with the existing HTTP 409 error', () => {
  for (const fromStatus of expectedStatuses) {
    for (const toStatus of expectedStatuses) {
      if (expectedTransitions[fromStatus]?.includes(toStatus)) continue
      assert.equal(isValidApplicationTransition(fromStatus, toStatus), false)
      assert.throws(
        () => assertValidApplicationTransition(fromStatus, toStatus),
        (error) => {
          assert.equal(error.status, 409)
          assert.equal(
            error.message,
            `Application status cannot change from ${fromStatus} to ${toStatus}.`,
          )
          return true
        },
      )
    }
  }

  assert.equal(isValidApplicationTransition('unknown', 'submitted'), false)
  assert.throws(
    () => assertValidApplicationTransition('unknown', 'submitted'),
    (error) => error.status === 409,
  )
})
