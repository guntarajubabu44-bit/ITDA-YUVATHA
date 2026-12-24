import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import { applicationDateRange, applicationSearchFilter, applicationSort } from './adminWorkspace.js'

describe('ITDA application queue filters', () => {
  test('uses inclusive UTC calendar dates for submission filtering', () => {
    assert.deepEqual(applicationDateRange({ from: '2026-12-01', to: '2026-12-18' }), {
      $gte: new Date('2026-12-01T00:00:00.000Z'),
      $lte: new Date('2026-12-18T23:59:59.999Z'),
    })
  })

  test('rejects invalid and reversed submission date ranges', () => {
    assert.throws(
      () => applicationDateRange({ from: 'not-a-date' }),
      (error) => error.status === 400,
    )
    assert.throws(
      () => applicationDateRange({ from: '2026-12-18', to: '2026-12-01' }),
      (error) => error.status === 400,
    )
  })

  test('searches safely by application ID and matched student IDs', () => {
    const filter = applicationSearchFilter('YUV.[1]', ['student-1'])

    assert.equal(filter.$or[0].applicationNo.test('YUV.[1]'), true)
    assert.equal(filter.$or[0].applicationNo.test('YUVx1'), false)
    assert.deepEqual(filter.$or[1], { studentId: { $in: ['student-1'] } })
    assert.equal(applicationSearchFilter('   ', []), null)
  })

  test('rejects oversized queue searches', () => {
    assert.throws(
      () => applicationSearchFilter('x'.repeat(101), []),
      (error) => error.status === 400,
    )
  })

  test('sorts by submission date or most recent activity', () => {
    assert.deepEqual(applicationSort('oldest'), { createdAt: 1 })
    assert.deepEqual(applicationSort('updated'), { updatedAt: -1 })
    assert.deepEqual(applicationSort('newest'), { createdAt: -1 })
  })
})
