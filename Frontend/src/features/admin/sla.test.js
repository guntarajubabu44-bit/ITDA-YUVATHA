import { describe, expect, it } from 'vitest'
import { countSlaLevels, slaState } from './sla'

const now = Date.parse('2026-12-18T10:00:00Z')
const inMinutes = (minutes) => new Date(now + minutes * 60_000).toISOString()

describe('slaState', () => {
  it('returns null when there is no deadline', () => {
    expect(slaState(null, now)).toBeNull()
    expect(slaState('not a date', now)).toBeNull()
  })

  it('grades the time left', () => {
    expect(slaState(inMinutes(200), now)).toMatchObject({ level: 'ok', hours: 3, minutes: 20 })
    expect(slaState(inMinutes(119), now).level).toBe('soon')
    expect(slaState(inMinutes(29), now).level).toBe('urgent')
    expect(slaState(inMinutes(-5), now)).toMatchObject({ level: 'overdue', hours: 0, minutes: 5 })
  })

  it('counts applications by level', () => {
    const items = [{ decisionDueAt: inMinutes(300) }, { decisionDueAt: inMinutes(10) }, { decisionDueAt: inMinutes(-1) }, {}]
    expect(countSlaLevels(items, now)).toEqual({ ok: 1, soon: 0, urgent: 1, overdue: 1 })
  })
})
