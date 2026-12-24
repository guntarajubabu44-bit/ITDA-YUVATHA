import { describe, expect, it, vi } from 'vitest'
import { handleItdaApplicationChanged } from './applicationUpdates'

describe('ITDA live application updates', () => {
  it('invalidates ITDA queues and shows a translated notification', () => {
    const queryClient = { invalidateQueries: vi.fn() }
    const setToastNotification = vi.fn()
    const t = vi.fn((key, values) => {
      if (key === 'youth.statuses.under_itda_review') return 'Under review'
      if (key === 'admin.queue.liveUpdateTitle') return 'Application updated'
      if (key === 'admin.queue.liveUpdateBody') {
        return `${values.applicationNo} · ${values.status}`
      }
      return values?.defaultValue || key
    })

    const handled = handleItdaApplicationChanged({
      user: { role: 'itda_admin' },
      payload: {
        applicationId: 'application-1',
        applicationNo: 'YUV-2026-000001',
        status: 'under_itda_review',
        updatedAt: '2026-12-18T10:00:00.000Z',
      },
      queryClient,
      setToastNotification,
      t,
    })

    expect(handled).toBe(true)
    expect(queryClient.invalidateQueries).toHaveBeenNthCalledWith(1, {
      queryKey: ['admin', 'applications'],
    })
    expect(queryClient.invalidateQueries).toHaveBeenNthCalledWith(2, {
      queryKey: ['admin', 'recent-applications'],
    })
    expect(queryClient.invalidateQueries).toHaveBeenNthCalledWith(3, {
      queryKey: ['admin', 'overview'],
    })
    expect(setToastNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Application updated',
        body: 'YUV-2026-000001 · Under review',
        target: { applicationId: 'application-1', status: 'under_itda_review' },
      }),
    )
  })

  it('ignores malformed events and does not expose updates to other roles', () => {
    const queryClient = { invalidateQueries: vi.fn() }
    const setToastNotification = vi.fn()
    const t = (key) => key

    expect(
      handleItdaApplicationChanged({
        user: { role: 'state_admin' },
        payload: { applicationId: 'application-1' },
        queryClient,
        setToastNotification,
        t,
      }),
    ).toBe(false)
    expect(
      handleItdaApplicationChanged({
        user: { role: 'itda_admin' },
        payload: { status: 'submitted' },
        queryClient,
        setToastNotification,
        t,
      }),
    ).toBe(false)
    expect(queryClient.invalidateQueries).not.toHaveBeenCalled()
    expect(setToastNotification).not.toHaveBeenCalled()
  })
})
