import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../services/axios'
import {
  createAdminOpportunity,
  createAdminUser,
  decideStateApplication,
  deleteAdminUser,
  fetchAdminUsers,
  fetchStateApplication,
  fetchStateApplications,
  fetchStateItdaAdmins,
  fetchStateReviewFilters,
  fetchStateReviewSummary,
  fetchStateDocumentFile,
  fetchSuperAdminDistricts,
  fetchSuperAdminItdas,
  fetchSuperAdminStates,
  resetAdminUserPassword,
  updateAdminUser,
  updateAdminUserStatus,
} from './api'

vi.mock('../../services/axios', () => ({
  default: { delete: vi.fn(), get: vi.fn(), patch: vi.fn(), post: vi.fn() },
}))

describe('targeted admin delivery', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.post.mockResolvedValue({ data: { notificationCount: 3 } })
    api.get.mockResolvedValue({ data: { items: [] } })
    api.patch.mockResolvedValue({ data: { user: { id: 'admin-1' } } })
    api.delete.mockResolvedValue({ data: { deleted: true } })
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

    await createAdminOpportunity({ role: 'itda_admin', itdaId: 'nellore' }, {
      type: 'training',
      title: 'Training opportunity',
      description: 'Training details',
      startDate: '2026-07-01',
      targeting: target,
    })

    expect(api.post).toHaveBeenCalledWith('/admin/trainings', {
      title: 'Training opportunity',
      description: 'Training details',
      startsAt: '2026-07-01',
      target,
    }, { params: { itdaId: 'nellore' } })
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

    await createAdminOpportunity({ role: 'state_admin' }, {
      type: 'notification',
      title: 'Notice',
      description: 'Notice details',
      targeting: target,
    })

    expect(api.post).toHaveBeenCalledWith('/admin/notifications', {
      title: 'Notice',
      message: 'Notice details',
      target,
    }, { params: {} })
  })

  it('uses the Super Admin endpoints for account creation and management', async () => {
    const account = {
      name: 'State Administrator',
      email: 'state@example.org',
      mobile: '9876543210',
      password: 'secure-admin-password',
      role: 'state_admin',
      stateId: 'state-1',
    }

    await fetchAdminUsers()
    await fetchSuperAdminStates()
    await fetchSuperAdminDistricts({ stateId: 'state-1' })
    await fetchSuperAdminItdas()
    await fetchStateItdaAdmins()
    await createAdminUser(account)
    await updateAdminUser('admin-1', { name: 'Updated Administrator' })
    await updateAdminUserStatus('admin-1', 'blocked')
    await resetAdminUserPassword('admin-1', 'secure-admin-password')
    await deleteAdminUser('admin-1')

    expect(api.get).toHaveBeenNthCalledWith(1, '/super/admins', { params: {} })
    expect(api.get).toHaveBeenNthCalledWith(2, '/super/states')
    expect(api.get).toHaveBeenNthCalledWith(3, '/super/districts', {
      params: { stateId: 'state-1', isActive: true },
    })
    expect(api.get).toHaveBeenNthCalledWith(4, '/super/itdas', { params: { isActive: true } })
    expect(api.get).toHaveBeenNthCalledWith(5, '/admin/users')
    expect(api.post).toHaveBeenCalledWith('/super/admins', account)
    expect(api.patch).toHaveBeenNthCalledWith(1, '/super/admins/admin-1', {
      name: 'Updated Administrator',
    })
    expect(api.patch).toHaveBeenNthCalledWith(2, '/super/admins/admin-1/status', {
      status: 'blocked',
    })
    expect(api.post).toHaveBeenNthCalledWith(2, '/super/admins/admin-1/reset-password', {
      password: 'secure-admin-password',
    })
    expect(api.delete).toHaveBeenCalledWith('/super/admins/admin-1')
  })

  it('uses the authenticated State review APIs for list, detail, filters, and decisions', async () => {
    await fetchStateApplications({ review: 'true', q: 'YUV-2026' })
    await fetchStateReviewFilters()
    await fetchStateReviewSummary({ district: 'district-1' })
    await fetchStateApplication('application-1')
    await fetchStateDocumentFile('document-1')
    await decideStateApplication('application-1', { decision: 'reject', remark: 'Ineligible' })

    expect(api.get).toHaveBeenNthCalledWith(1, '/state/applications', {
      params: { review: 'true', q: 'YUV-2026' },
    })
    expect(api.get).toHaveBeenNthCalledWith(2, '/state/review-filters')
    expect(api.get).toHaveBeenNthCalledWith(3, '/state/review-summary', {
      params: { district: 'district-1' },
    })
    expect(api.get).toHaveBeenNthCalledWith(4, '/state/applications/application-1')
    expect(api.get).toHaveBeenNthCalledWith(5, '/state/documents/document-1/file', {
      responseType: 'blob',
    })
    expect(api.patch).toHaveBeenCalledWith('/state/applications/application-1/decision', {
      decision: 'reject',
      remark: 'Ineligible',
    })
  })
})
