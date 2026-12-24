import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applicationDecisionAt,
  applicationForwardedAt,
  superAdminCanAccessStateRoute,
  validateDecisionRemark,
  wasAutoForwarded,
} from './state.js'

test('Super Admin can monitor applications and override only final State decisions', () => {
  assert.equal(superAdminCanAccessStateRoute('GET', '/applications', 'true'), true)
  assert.equal(
    superAdminCanAccessStateRoute(
      'PATCH',
      '/applications/507f1f77bcf86cd799439012/decision-override',
    ),
    true,
  )
  assert.equal(
    superAdminCanAccessStateRoute('PATCH', '/applications/507f1f77bcf86cd799439012/decision'),
    false,
  )
  assert.equal(superAdminCanAccessStateRoute('GET', '/overview'), false)
  assert.equal(superAdminCanAccessStateRoute('GET', '/schemes/approval-queue'), false)
  assert.equal(
    superAdminCanAccessStateRoute(
      'PATCH',
      '/schemes/507f1f77bcf86cd799439012/decision',
    ),
    false,
  )
  assert.equal(
    superAdminCanAccessStateRoute(
      'POST',
      '/applications/507f1f77bcf86cd799439012/decision-override',
    ),
    false,
  )
})

test('State approval accepts an omitted or empty remark', () => {
  assert.equal(validateDecisionRemark('approve'), '')
  assert.equal(validateDecisionRemark('approve', ''), '')
})

test('State rejection requires a non-empty remark and trims accepted remarks', () => {
  assert.throws(
    () => validateDecisionRemark('reject', '   '),
    (error) => error.status === 400,
  )
  assert.equal(validateDecisionRemark('reject', '  Ineligible  '), 'Ineligible')
})

test('State decision remarks reject non-string and overlong input', () => {
  assert.throws(
    () => validateDecisionRemark('approve', 42),
    (error) => error.status === 400,
  )
  assert.throws(
    () => validateDecisionRemark('approve', 'r'.repeat(3001)),
    (error) => error.status === 400,
  )
})

test('review metadata uses the ITDA forwarding and State decision history entries', () => {
  const forwardedAt = new Date('2026-10-01T10:00:00.000Z')
  const decisionAt = new Date('2026-10-03T10:00:00.000Z')
  const application = {
    statusHistory: [
      { status: 'submitted', at: new Date('2026-09-30T10:00:00.000Z') },
      { status: 'itda_verified', at: forwardedAt },
      { status: 'state_approved', at: decisionAt },
    ],
  }

  assert.equal(applicationForwardedAt(application), forwardedAt)
  assert.equal(applicationDecisionAt(application), decisionAt)
  assert.equal(wasAutoForwarded(application), false)
})

test('review metadata identifies only the existing automatic-forward history remark', () => {
  assert.equal(
    wasAutoForwarded({
      statusHistory: [
        {
          status: 'itda_verified',
          remark:
            'No ITDA decision within 5 hours, so the application was forwarded for State review automatically.',
        },
      ],
    }),
    true,
  )
  assert.equal(
    wasAutoForwarded({
      statusHistory: [{ status: 'itda_verified', remark: 'Forwarded after manual review.' }],
    }),
    false,
  )
})
