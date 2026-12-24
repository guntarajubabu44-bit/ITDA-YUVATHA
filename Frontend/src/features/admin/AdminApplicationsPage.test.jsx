import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import api from '../../services/axios'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import AdminApplicationsPage from './AdminApplicationsPage'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), patch: vi.fn() } }))
vi.mock('../../services/runtimeConfig', () => ({ USE_MOCK_API: false }))

const applications = [
  { id: 'a1', applicationNo: 'YUV-2026-000001', youthName: 'Ravi', opportunityTitle: 'Skill grant', itdaName: 'Paderu', status: 'under_itda_review', submittedAt: '2026-12-01T00:00:00Z' },
  { id: 'a2', applicationNo: 'YUV-2026-000002', youthName: 'Lakshmi', opportunityTitle: 'Skill grant', itdaName: 'Paderu', status: 'itda_verified', submittedAt: '2026-12-02T00:00:00Z' },
]

function mockList() {
  api.get.mockImplementation((url) => Promise.resolve({
    data: url === '/admin/applications/schemes'
      ? { items: [{ id: 's1', title: 'Skill grant' }] }
      : { items: applications, pagination: { page: 1, pageSize: 100, total: 2, totalPages: 1 } },
  }))
}

describe('AdminApplicationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ accessToken: 'token', user: { id: 'itda-1', role: 'itda_admin', itdaId: 'paderu' }, hydrated: true })
  })

  it('sends a workflow decision with a remark and lists the applications that could not be updated', async () => {
    const user = userEvent.setup()
    mockList()
    api.patch.mockResolvedValue({ data: { updated: 1, failed: [{ id: 'a2', message: 'This application is no longer in ITDA review.' }], notified: true } })
    renderWithProviders(<AdminApplicationsPage />)

    await user.click(await screen.findByRole('checkbox', { name: 'Select all visible applicants' }))
    await user.selectOptions(screen.getByLabelText('Decision'), 'more_info_needed')
    const apply = screen.getByRole('button', { name: 'Update 2 selected' })
    expect(apply).toBeDisabled()
    await user.type(screen.getByLabelText(/Remarks/), 'Upload a clearer caste certificate')
    await user.click(apply)

    expect(api.patch).toHaveBeenCalledWith(
      '/admin/applications/bulk-status',
      { applicationIds: ['a1', 'a2'], status: 'more_info_needed', remarks: 'Upload a clearer caste certificate' },
      { params: { itdaId: 'paderu' } },
    )
    expect(await screen.findByText(/1 updated\. 1 could not be updated/)).toBeInTheDocument()
    expect(screen.getByText(/YUV-2026-000002: This application is no longer in ITDA review\./)).toBeInTheDocument()
  })

  it('shows Super Admins the list without decision controls', async () => {
    useAuthStore.setState({ accessToken: 'token', user: { id: 'super-1', role: 'super_admin' }, hydrated: true })
    mockList()
    renderWithProviders(<AdminApplicationsPage />)

    expect(await screen.findByText('YUV-2026-000001')).toBeInTheDocument()
    expect(screen.queryByLabelText('Decision')).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('sends student, status, date, scheme, and submission-sort filters to the existing queue API', async () => {
    const user = userEvent.setup()
    mockList()
    renderWithProviders(<AdminApplicationsPage />)

    await screen.findByText('YUV-2026-000001')
    await user.selectOptions(screen.getByLabelText('Scheme'), 's1')
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'under_itda_review')
    await user.type(screen.getByLabelText('Search by student name or application ID'), 'Ravi')
    fireEvent.change(screen.getByLabelText('Submitted from'), {
      target: { value: '2026-12-01' },
    })
    fireEvent.change(screen.getByLabelText('Submitted to'), {
      target: { value: '2026-12-18' },
    })
    await user.selectOptions(screen.getByLabelText('Sort by submission date'), 'newest')

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(
        '/admin/applications',
        expect.objectContaining({
          params: expect.objectContaining({
            itdaId: 'paderu',
            opportunityId: 's1',
            status: 'under_itda_review',
            q: 'Ravi',
            from: '2026-12-01',
            to: '2026-12-18',
            sort: 'newest',
            page: 1,
            limit: 20,
          }),
        }),
      )
    })
  })
})
