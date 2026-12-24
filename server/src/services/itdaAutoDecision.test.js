import test from 'node:test'
import assert from 'node:assert/strict'
import { decisionClockStart } from './itdaAutoDecision.js'

test('the decision clock starts at the application creation time without history', () => {
  const createdAt = new Date('2026-12-18T08:00:00Z')
  assert.deepEqual(decisionClockStart({ createdAt, statusHistory: [] }), createdAt)
})

test('a resubmission after more information restarts the decision clock', () => {
  const resubmittedAt = new Date('2026-12-18T12:00:00Z')
  const application = {
    createdAt: new Date('2026-12-18T08:00:00Z'),
    statusHistory: [
      { status: 'submitted', at: new Date('2026-12-18T08:00:00Z') },
      { status: 'under_itda_review', at: new Date('2026-12-18T09:00:00Z') },
      { status: 'more_info_needed', at: new Date('2026-12-18T10:00:00Z') },
      { status: 'submitted', at: resubmittedAt },
    ],
  }
  assert.deepEqual(decisionClockStart(application), resubmittedAt)
})
