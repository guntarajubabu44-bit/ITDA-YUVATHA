import assert from 'node:assert/strict'
import test from 'node:test'
import { applicationDecisionSchema } from '../src/schemas/applicationDecision.js'

test('allows an approval without a remark and normalizes an optional remark', () => {
  assert.deepEqual(applicationDecisionSchema.parse({ decision: 'approve' }), {
    decision: 'approve',
    remark: '',
  })
  assert.deepEqual(applicationDecisionSchema.parse({ decision: 'approve', remark: '  OK  ' }), {
    decision: 'approve',
    remark: 'OK',
  })
})

test('requires a non-empty rejection remark and preserves the 3000 character limit', () => {
  assert.equal(applicationDecisionSchema.safeParse({ decision: 'reject' }).success, false)
  assert.equal(
    applicationDecisionSchema.safeParse({ decision: 'reject', remark: '   ' }).success,
    false,
  )
  assert.equal(
    applicationDecisionSchema.safeParse({
      decision: 'reject',
      remark: 'r'.repeat(3001),
    }).success,
    false,
  )
  assert.deepEqual(
    applicationDecisionSchema.parse({ decision: 'reject', remark: '  Ineligible  ' }),
    {
      decision: 'reject',
      remark: 'Ineligible',
    },
  )
})
