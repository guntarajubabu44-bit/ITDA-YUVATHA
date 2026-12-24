import { describe, expect, it } from 'vitest'
import { daysUntilDeadline } from './dates'

describe('daysUntilDeadline (Asia/Kolkata calendar days)', () => {
  it('treats different UTC instants on the same India date as today', () => {
    expect(daysUntilDeadline('2027-01-01T00:00:00Z', new Date('2026-12-31T19:00:00Z'))).toBe(0)
  })

  it('counts tomorrow across UTC and Kolkata midnight boundaries', () => {
    expect(daysUntilDeadline('2027-01-01T20:00:00Z', new Date('2027-01-01T17:59:59Z'))).toBe(1)
  })

  it('returns null for invalid dates', () => {
    expect(daysUntilDeadline('not-a-date')).toBeNull()
  })
})
