import { describe, expect, it } from 'vitest'
import { adminToastFor, isLiveAdminQuery } from './AdminRealtimeProvider'

const t = (key, values) => `${key} ${JSON.stringify(values || {})}`

describe('admin real-time events', () => {
  it('refreshes application lists, details and counts but not file previews', () => {
    expect(isLiveAdminQuery(['itda-admin', 'applications', { page: 1 }])).toBe(true)
    expect(isLiveAdminQuery(['state-admin', 'application', 'a1'])).toBe(true)
    expect(isLiveAdminQuery(['state-admin', 'overview'])).toBe(true)
    expect(isLiveAdminQuery(['super-admin', 'analytics'])).toBe(true)
    expect(isLiveAdminQuery(['state-admin', 'document-file', 'd1'])).toBe(false)
    expect(isLiveAdminQuery(['super-admin', 'states'])).toBe(false)
    expect(isLiveAdminQuery(['auth', 'itdas'])).toBe(false)
  })

  it('toasts new applications, ready reports and notifications only', () => {
    expect(adminToastFor('application.created', { applicationNo: 'YUV-1' }, t).title).toContain(
      'YUV-1',
    )
    expect(adminToastFor('report.ready', { format: 'csv' }, t).title).toContain('CSV')
    expect(adminToastFor('notification.created', { title: 'Hello', body: 'Body' }, t)).toEqual({
      title: 'Hello',
      body: 'Body',
    })
    expect(adminToastFor('application.status_changed', { status: 'itda_verified' }, t)).toBeNull()
  })
})
