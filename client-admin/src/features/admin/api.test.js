import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../services/axios'
import { createAdminOpportunity } from './api'

vi.mock('../../services/axios', () => ({ default: { post: vi.fn() } }))

describe('targeted admin delivery', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.post.mockResolvedValue({ data: { notificationCount: 3 } })
  })

  it('creates a training with geographic and eligibility targeting', async () => {
    const target = {
      itdaIds: ['nellore'],
      mandalIds: ['mandal-1'],
      panchayatIds: ['panchayat-1'],
      gramPanchayatIds: [],
      villageIds: ['village-1'],
      ageMin: 18,
      ageMax: 25,
      qualifications: ['degree'],
      interests: ['training'],
      gender: 'female',
    }

    await createAdminOpportunity(
      { role: 'itda_admin', itdaId: 'nellore' },
      {
        type: 'training',
        title: 'Training opportunity',
        description: 'Training details',
        startDate: '2026-07-01',
        targeting: target,
      },
    )

    expect(api.post).toHaveBeenCalledWith(
      '/admin/trainings',
      {
        title: 'Training opportunity',
        description: 'Training details',
        startsAt: '2026-07-01',
        target,
      },
      { params: { itdaId: 'nellore' } },
    )
  })

  it('creates a notification with the same targeting filters', async () => {
    const target = {
      itdaIds: ['nellore'],
      mandalIds: [],
      panchayatIds: [],
      gramPanchayatIds: [],
      villageIds: [],
      ageMin: 18,
      ageMax: 30,
      qualifications: [],
      interests: [],
      gender: '',
    }

    await createAdminOpportunity(
      { role: 'state_admin' },
      {
        type: 'notification',
        title: 'Notice',
        description: 'Notice details',
        targeting: target,
      },
    )

    expect(api.post).toHaveBeenCalledWith(
      '/admin/notifications',
      {
        title: 'Notice',
        message: 'Notice details',
        target,
      },
      { params: {} },
    )
  })
})
