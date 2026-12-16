import { afterEach, describe, expect, it, vi } from 'vitest'
import { withAdminSessionRefreshLock } from './sessionRefresh'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('withAdminSessionRefreshLock', () => {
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
      withAdminSessionRefreshLock(refresh),
      withAdminSessionRefreshLock(refresh),
    ])

    expect(results).toEqual(['refreshed', 'refreshed'])
    expect(maximumActive).toBe(1)
    expect(request).toHaveBeenCalledTimes(2)
    expect(request).toHaveBeenCalledWith('yuvatha-admin-session-refresh', expect.any(Function))
  })

  it('refreshes without locking when the browser has no Web Locks API', async () => {
    vi.stubGlobal('navigator', {})
    const refresh = vi.fn().mockResolvedValue('refreshed')

    await expect(withAdminSessionRefreshLock(refresh)).resolves.toBe('refreshed')
    expect(refresh).toHaveBeenCalledOnce()
  })
})
