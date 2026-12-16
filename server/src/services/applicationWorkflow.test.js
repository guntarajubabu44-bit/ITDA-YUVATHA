import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applicationTransitions,
  assertValidApplicationTransition,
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
