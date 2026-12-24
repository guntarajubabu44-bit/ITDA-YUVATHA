import { beforeEach, describe, expect, it, vi } from 'vitest'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('../../services/axios', () => ({ default: { get } }))

import { fetchItdas } from './api'

describe('fetchItdas', () => {
  beforeEach(() => {
    get.mockReset()
  })

  it('uses the stable ITDA ID when an older cached response has no slug', async () => {
    get.mockResolvedValue({
      data: {
        items: [{ id: 'paderu', name: 'Paderu' }],
        isDemo: false,
      },
    })

    await expect(fetchItdas()).resolves.toEqual({
      items: [{ id: 'paderu', name: 'Paderu', slug: 'paderu' }],
      isDemo: false,
    })
  })
})
