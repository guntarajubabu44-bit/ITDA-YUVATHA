import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import api from '../../services/axios'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import AdminDashboardPage from './AdminDashboardPage'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn() } }))
vi.mock('../../services/runtimeConfig', () => ({ USE_MOCK_API: false }))

describe('ITDA Admin dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      accessToken: 'token',
      user: { id: 'itda-admin-1', role: 'itda_admin', itdaId: 'paderu' },
      hydrated: true,
    })
    api.get.mockImplementation((url) =>
      Promise.resolve({
        data:
          url === '/admin/overview'
            ? {
                kpis: { registeredYouth: 4, activeTrainings: 2, applications: 9, notificationsSent: 1 },
                itdaCounts: [],
                ageDistribution: [],
                qualificationSplit: [],
                applicationFunnel: [],
                monthlyTrend: [],
              }
            : {
                items: [
                  {
                    id: 'application-1',
                    applicationNo: 'YUV-2026-000001',
                    youthName: 'Ravi',
                    opportunityTitle: 'Education Grant',
                    status: 'under_itda_review',
                    updatedAt: '2026-12-18T10:00:00.000Z',
                  },
                ],
                summary: {
                  byStatus: {
                    submitted: 1,
                    under_itda_review: 2,
                    itda_verified: 3,
                    itda_rejected: 1,
                    more_info_needed: 2,
                  },
                  total: 9,
                },
              },
      }),
    )
  })

  it('shows ITDA workflow totals and the latest application activity', async () => {
    renderWithProviders(<AdminDashboardPage />)

    expect(await screen.findByText('Total applications received')).toBeVisible()
    expect(screen.getByText('Pending applications')).toBeVisible()
    expect(screen.getByText('Applications under review')).toBeVisible()
    expect(screen.getByText('Verified applications')).toBeVisible()
    expect(screen.getByText('Rejected applications')).toBeVisible()
    expect(screen.getByText('More information requested')).toBeVisible()
    expect(screen.getByText(/YUV-2026-000001/)).toBeVisible()
    expect(screen.getByText('Ravi')).toBeVisible()
    expect(api.get).toHaveBeenCalledWith(
      '/admin/applications',
      expect.objectContaining({
        params: expect.objectContaining({ itdaId: 'paderu', limit: 5, sort: 'updated' }),
      }),
    )
  })
})
