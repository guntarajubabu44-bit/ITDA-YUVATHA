import assert from 'node:assert/strict'
import test from 'node:test'
import { visibleApplicationStatus } from './studentApplicationVisibility.js'

test('hides an unreleased State decision behind the ITDA review status', () => {
  assert.equal(visibleApplicationStatus({ status: 'state_approved' }), 'itda_verified')
})

test('keeps the previous released decision visible while a new decision awaits ITDA', () => {
  assert.equal(
    visibleApplicationStatus({ status: 'state_rejected' }, 'state_approved'),
    'state_approved',
  )
})

test('shows a State decision after the matching notification is released', () => {
  assert.equal(
    visibleApplicationStatus({ status: 'state_rejected' }, 'state_rejected'),
    'state_rejected',
  )
  assert.equal(visibleApplicationStatus({ status: 'itda_rejected' }), 'itda_rejected')
})
