import assert from 'node:assert/strict'
import test from 'node:test'
import { validateDecisionRemark } from './state.js'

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
