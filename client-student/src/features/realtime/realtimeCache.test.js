import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import {
  applyStudentNotification,
  applyStudentRealtimeEvent,
  refreshStudentRealtimeQueries,
} from './realtimeCache'

describe('student real-time cache updates', () => {
  it('patches the status in lists and details at once, then refetches', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(
      ['student', 'applications'],
      [
        { id: 'a1', status: 'under_itda_review' },
        { id: 'a2', status: 'submitted' },
      ],
    )
    queryClient.setQueryData(['student', 'applications', 'a1'], {
      id: 'a1',
      status: 'under_itda_review',
      timeline: [],
    })
    queryClient.setQueryData(['student', 'application', 'a1'], { id: 'a1', status: 'submitted' })
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    const handled = applyStudentRealtimeEvent(queryClient, 'application.status_changed', {
      applicationId: 'a1',
      status: 'more_info_needed',
    })

    expect(handled).toBe(true)
    expect(queryClient.getQueryData(['student', 'applications'])).toEqual([
      { id: 'a1', status: 'more_info_needed' },
      { id: 'a2', status: 'submitted' },
    ])
    expect(queryClient.getQueryData(['student', 'applications', 'a1'])).toMatchObject({
      status: 'more_info_needed',
      timeline: [],
    })
    expect(queryClient.getQueryData(['student', 'application', 'a1']).status).toBe(
      'more_info_needed',
    )
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['student', 'applications'] })
  })

  it('refetches on document decisions and ignores unknown events', () => {
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    expect(
      applyStudentRealtimeEvent(queryClient, 'document.verified', { applicationId: 'a1' }),
    ).toBe(true)
    expect(invalidate).toHaveBeenCalled()
    invalidate.mockClear()
    expect(applyStudentRealtimeEvent(queryClient, 'report.ready', { applicationId: 'a1' })).toBe(
      false,
    )
    expect(applyStudentRealtimeEvent(queryClient, 'application.status_changed', {})).toBe(false)
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('refreshes scheme queries when an ITDA publishes a scheme', () => {
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    expect(applyStudentNotification(queryClient, { type: 'scheme_published' })).toBe(true)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['schemes'] })

    invalidate.mockClear()
    expect(applyStudentNotification(queryClient, { type: 'scheme_approved' })).toBe(false)
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('refreshes scheme and notification queries when a scheme changes in real time', () => {
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    expect(applyStudentRealtimeEvent(queryClient, 'scheme.changed', { schemeId: 's1' })).toBe(true)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['schemes'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] })
  })

  it('refreshes scheme queries when the realtime connection reconnects', () => {
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    refreshStudentRealtimeQueries(queryClient)

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['schemes'] })
  })
})
