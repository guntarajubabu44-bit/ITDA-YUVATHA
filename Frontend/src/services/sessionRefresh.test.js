import { afterEach, describe, expect, it, vi } from 'vitest'
import { withAdminSessionRefreshLock, withStudentSessionRefreshLock } from './sessionRefresh'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('withStudentSessionRefreshLock', () => {
  it('serializes refresh requests from multiple tabs', async () => {
    let tail = Promise.resolve()
    let active = 0
    let maximumActive = 0
    const request = vi.fn(async (_name, callback) => {
      const previous = tail
      let release
      tail = new Promise((resolve) => { release = resolve })
      await previous
      try {
        return await callback()
      } finally {
        release()
      }
    })
    vi.stubGlobal('navigator', { locks: { request } })

    const refresh = async () => {
      active += 1
      maximumActive = Math.max(maximumActive, active)
      await new Promise((resolve) => setTimeout(resolve, 5))
      active -= 1
      return 'refreshed'
    }

    const results = await Promise.all([
      withStudentSessionRefreshLock(refresh),
      withStudentSessionRefreshLock(refresh),
    ])

    expect(results).toEqual(['refreshed', 'refreshed'])
    expect(maximumActive).toBe(1)
    expect(request).toHaveBeenCalledTimes(2)
    expect(request).toHaveBeenCalledWith('yuvatha-student-session-refresh', expect.any(Function))
  })

  it('refreshes without locking when the browser has no Web Locks API', async () => {
    vi.stubGlobal('navigator', {})
    const refresh = vi.fn().mockResolvedValue('refreshed')

    await expect(withStudentSessionRefreshLock(refresh)).resolves.toBe('refreshed')
    expect(refresh).toHaveBeenCalledOnce()
  })
})

describe('withAdminSessionRefreshLock', () => {
  it('uses a separate lock for administrator refresh requests', async () => {
    const request = vi.fn((_name, callback) => callback())
    vi.stubGlobal('navigator', { locks: { request } })
    const refresh = vi.fn().mockResolvedValue('refreshed')

    await expect(withAdminSessionRefreshLock(refresh)).resolves.toBe('refreshed')
    expect(request).toHaveBeenCalledWith('yuvatha-admin-session-refresh', expect.any(Function))
    expect(refresh).toHaveBeenCalledOnce()
  })
})
