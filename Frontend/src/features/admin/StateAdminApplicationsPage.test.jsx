import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import StateAdminApplicationsPage from './StateAdminApplicationsPage'
import { fetchStateApplications, fetchStateReviewFilters, fetchStateReviewSummary } from './api'

vi.mock('./api', () => ({
  fetchStateApplications: vi.fn(),
  fetchStateReviewFilters: vi.fn(),
  fetchStateReviewSummary: vi.fn(),
}))

const applicationsResponse = {
  items: [
    {
      id: 'application-1',
      applicationNo: 'YUV-2026-000001',
      status: 'itda_verified',
      forwardedAt: '2026-10-01T10:00:00.000Z',
      decisionAt: null,
      autoDecided: true,
      mandal: 'Rampachodavaram',
      student: { name: 'Sita Reddy', mobile: '******1234' },
      itda: { name: 'Rampachodavaram ITDA' },
      district: { name: 'Alluri Sitharama Raju' },
    },
  ],
  pagination: { page: 1, total: 1, totalPages: 1 },
}

describe('State Admin application review', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      accessToken: 'access-token',
      user: { role: 'state_admin' },
      hydrated: true,
    })
    fetchStateApplications.mockResolvedValue(applicationsResponse)
    fetchStateReviewFilters.mockResolvedValue({
      itdas: [{ id: 'itda-1', name: 'Rampachodavaram ITDA', districtId: 'district-1' }],
      districts: [{ id: 'district-1', name: 'Alluri Sitharama Raju' }],
      mandals: [
        {
          id: 'mandal-1',
          name: 'Rampachodavaram',
          itdaId: 'itda-1',
          districtId: 'district-1',
        },
      ],
    })
    fetchStateReviewSummary.mockResolvedValue({
      totalForwarded: 8,
      pending: 4,
      approved: 2,
      rejected: 2,
      autoDecided: 1,
    })
  })

  it('shows review summary cards, forwarded applications, and required filters', async () => {
    renderWithProviders(<StateAdminApplicationsPage />)

    expect(await screen.findByText('YUV-2026-000001')).toBeVisible()
    expect(screen.getByText('Total forwarded applications')).toBeVisible()
    expect(screen.getByText('Auto-decided applications')).toBeVisible()
    expect(screen.getAllByText('Rampachodavaram ITDA').length).toBeGreaterThan(0)
    expect(screen.getByText('Auto-forwarded')).toBeVisible()
    expect(
      screen.getByRole('searchbox', { name: /search student name or application id/i }),
    ).toBeVisible()
    expect(screen.getByLabelText('ITDA')).toBeVisible()
    expect(screen.getByLabelText('District')).toBeVisible()
    expect(screen.getByLabelText('Mandal')).toBeVisible()
    expect(screen.getByLabelText('Application status')).toBeVisible()
    expect(screen.getByLabelText('Forwarded from')).toBeVisible()
    expect(screen.getByLabelText('Forwarded to')).toBeVisible()
    expect(fetchStateApplications).toHaveBeenCalledWith(
      expect.objectContaining({ review: 'true', page: 1, limit: 20 }),
    )
  })

  it('applies the selected district to the backend review query', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StateAdminApplicationsPage />)
    await screen.findByText('YUV-2026-000001')

    await user.selectOptions(screen.getByLabelText('District'), 'district-1')

    await waitFor(() => {
      expect(fetchStateApplications).toHaveBeenLastCalledWith(
        expect.objectContaining({ review: 'true', district: 'district-1' }),
      )
    })
  })

  it('links Super Admins to the dedicated review route', async () => {
    useAuthStore.setState({ user: { role: 'super_admin' } })
    renderWithProviders(<StateAdminApplicationsPage />)

    const reviewLink = await screen.findByRole('link', { name: 'Review details' })
    expect(reviewLink).toHaveAttribute('href', '/super-admin/application-review/application-1')
    expect(screen.getByText(/Super Admin access is read-only/)).toBeVisible()
  })
})
