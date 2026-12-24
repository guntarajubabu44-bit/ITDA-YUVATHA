import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import StateAdminApplicationPage from './StateAdminApplicationPage'
import {
  decideStateApplication,
  fetchStateApplication,
  overrideStateApplicationDecision,
} from './api'

vi.mock('./api', () => ({
  decideStateApplication: vi.fn(),
  fetchStateApplication: vi.fn(),
  fetchStateDocumentFile: vi.fn(),
  overrideStateApplicationDecision: vi.fn(),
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

function renderPage(route = '/state-admin/applications/application-1') {
  return renderWithProviders(
    <Routes>
      <Route path="/state-admin/applications/:id" element={<StateAdminApplicationPage />} />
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

  it('lets a Super Admin monitor a pending State application without decision controls', async () => {
    useAuthStore.setState({ user: { role: 'super_admin', name: 'Super Admin' } })
    renderPage('/super-admin/application-review/application-1')

    expect(await screen.findByRole('heading', { name: 'Super Admin oversight' })).toBeVisible()
    expect(screen.getByText(/Decision overrides are enabled only after/i)).toBeVisible()
    expect(screen.getByText('Eligibility information')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Save audited override' })).not.toBeInTheDocument()
    expect(decideStateApplication).not.toHaveBeenCalled()
    expect(overrideStateApplicationDecision).not.toHaveBeenCalled()
  })

  it('lets a Super Admin override a final State decision with a reason', async () => {
    const user = userEvent.setup()
    useAuthStore.setState({ user: { role: 'super_admin', name: 'Super Admin' } })
    fetchStateApplication.mockResolvedValue({ ...application, status: 'state_approved' })
    overrideStateApplicationDecision.mockResolvedValue({
      applicationNo: application.applicationNo,
      status: 'state_rejected',
      decisionAt: '2026-10-04T10:00:00.000Z',
      remark: 'Eligibility evidence was invalid.',
    })
    renderPage('/super-admin/application-review/application-1')

    await screen.findByRole('heading', { name: 'Super Admin oversight' })
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Override State decision' }),
      'reject',
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Reason (required)' }),
      'Eligibility evidence was invalid.',
    )
    await user.click(screen.getByRole('button', { name: 'Save audited override' }))

    expect(await screen.findByText(/ITDA must release the updated decision/)).toBeVisible()
    expect(overrideStateApplicationDecision).toHaveBeenCalledWith('application-1', {
      decision: 'reject',
      remark: 'Eligibility evidence was invalid.',
    })
    expect(decideStateApplication).not.toHaveBeenCalled()
  })

  it('requires a remark when the State Admin selects rejection', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('heading', { name: 'State decision' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Decision' }), 'reject')

    expect(screen.getByRole('textbox', { name: 'Remark (required)' })).toBeRequired()
  })

  it('returns the saved State decision to ITDA for student notification release', async () => {
    const user = userEvent.setup()
    let currentApplication = application
    fetchStateApplication.mockImplementation(async () => currentApplication)
    decideStateApplication.mockImplementation(async () => {
      currentApplication = { ...application, status: 'state_approved' }
      return {
        applicationNo: application.applicationNo,
        status: 'state_approved',
        decisionAt: '2026-10-04T10:00:00.000Z',
        remark: '',
      }
    })
    renderPage()

    await screen.findByRole('heading', { name: 'State decision' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Decision' }), 'approve')
    await user.click(screen.getByRole('button', { name: 'Submit decision' }))

    expect(await screen.findByText(/ITDA must release the decision to the student/)).toBeVisible()
    expect(
      screen.getByText(/returned to ITDA for notification release to the student/),
    ).toBeVisible()
  })
})
