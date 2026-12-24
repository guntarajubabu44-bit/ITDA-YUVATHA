import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import StateAdminApplicationPage from './StateAdminApplicationPage'
import { decideStateApplication, fetchStateApplication } from './api'

vi.mock('./api', () => ({
  decideStateApplication: vi.fn(),
  fetchStateApplication: vi.fn(),
  fetchStateDocumentFile: vi.fn(),
}))

const application = {
  _id: 'application-1',
  applicationNo: 'YUV-2026-000001',
  status: 'itda_verified',
  createdAt: '2026-09-30T10:00:00.000Z',
  forwardedAt: '2026-10-01T10:00:00.000Z',
  decisionAt: null,
  autoDecided: false,
  schemeId: {
    title: 'Education Grant',
    eligibility: { ageRange: { min: 18, max: 30 }, categories: ['ST'], education: ['degree'] },
  },
  districtId: { name: 'Alluri Sitharama Raju' },
  itdaId: { name: 'Rampachodavaram ITDA' },
  studentId: { fullName: 'Sita Reddy', mobile: '******1234', qualification: 'degree' },
  studentProfile: { category: 'ST', education: 'degree' },
  documents: [],
  itdaVerificationRemarks: [],
  statusHistory: [{ status: 'itda_verified', at: '2026-10-01T10:00:00.000Z' }],
}

function renderPage(route = '/admin/applications/application-1') {
  return renderWithProviders(
    <Routes>
      <Route path="/admin/applications/:id" element={<StateAdminApplicationPage />} />
      <Route path="/super-admin/application-review/:id" element={<StateAdminApplicationPage />} />
    </Routes>,
    { route },
  )
}

describe('State application review detail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchStateApplication.mockResolvedValue(application)
    useAuthStore.setState({
      accessToken: 'access-token',
      user: { role: 'state_admin', name: 'State Reviewer' },
      hydrated: true,
    })
  })

  it('lets Super Admins review details without showing decision controls', async () => {
    useAuthStore.setState({ user: { role: 'super_admin', name: 'Super Admin' } })
    renderPage('/super-admin/application-review/application-1')

    expect(await screen.findByRole('heading', { name: 'Decision record' })).toBeVisible()
    expect(screen.getAllByText(/Super Admin access is read-only/i)).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'Eligibility information' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Submit decision' })).not.toBeInTheDocument()
    expect(decideStateApplication).not.toHaveBeenCalled()
  })

  it('requires a remark when the State Admin chooses to reject', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('heading', { name: 'State decision' })
    await user.selectOptions(screen.getByLabelText('Decision'), 'reject')

    expect(screen.getByLabelText('Remark (required)')).toBeRequired()
  })

  it('submits an approval and immediately reflects the State decision', async () => {
    const user = userEvent.setup()
    fetchStateApplication
      .mockResolvedValueOnce(application)
      .mockResolvedValue({ ...application, status: 'state_approved' })
    decideStateApplication.mockResolvedValue({
      applicationNo: application.applicationNo,
      status: 'state_approved',
      decisionAt: '2026-10-02T10:00:00.000Z',
      remark: '',
    })
    renderPage()

    await screen.findByRole('heading', { name: 'State decision' })
    await user.selectOptions(screen.getByLabelText('Decision'), 'approve')
    await user.click(screen.getByRole('button', { name: 'Submit decision' }))

    expect(await screen.findByText('Application YUV-2026-000001 was Approved.')).toBeVisible()
    expect(decideStateApplication).toHaveBeenCalledWith('application-1', {
      decision: 'approve',
      remark: '',
    })
  })
})
