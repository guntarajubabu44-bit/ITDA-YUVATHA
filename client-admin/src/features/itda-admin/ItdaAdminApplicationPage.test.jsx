import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import ItdaAdminApplicationPage from './ItdaAdminApplicationPage'
import * as api from './api'

vi.mock('./api', () => ({
  fetchItdaApplication: vi.fn(),
  fetchItdaDocumentFile: vi.fn(),
  forwardItdaApplication: vi.fn(),
  releaseItdaDecisionNotification: vi.fn(),
  verifyItdaDocument: vi.fn(),
}))

describe('ITDA application details', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetchItdaApplication.mockResolvedValue({
      applicationNo: 'YUV-2026-000001',
      status: 'under_itda_review',
      studentId: {
        fullName: 'Sita Reddy',
        mobile: '9876543210',
        email: 'sita@example.com',
      },
      studentProfile: {
        age: 22,
        gender: 'female',
        category: 'ST',
        education: 'Degree',
        district: 'Alluri Sitharama Raju',
        mandal: 'Paderu',
        village: 'Village One',
        address: 'Village One, Paderu',
        skills: ['Computer basics'],
      },
      schemeId: { title: 'Youth support scheme' },
      documents: [],
      statusHistory: [],
    })
  })

  it('shows application-linked student profile and contact details to ITDA reviewers', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/itda-admin/applications/:id" element={<ItdaAdminApplicationPage />} />
      </Routes>,
      { route: '/itda-admin/applications/application-1' },
    )

    const detailsHeading = await screen.findByText('Student details')
    const details = within(detailsHeading.closest('section'))
    expect(details.getByText('Sita Reddy')).toBeVisible()
    expect(details.getByText('sita@example.com')).toBeVisible()
    expect(details.getByText('ST')).toBeVisible()
    expect(details.getByText('Paderu')).toBeVisible()
    expect(details.getByText('Computer basics')).toBeVisible()
  })

  it('lets ITDA release a State decision to the student once the State has decided', async () => {
    const user = userEvent.setup()
    api.fetchItdaApplication.mockResolvedValue({
      applicationNo: 'YUV-2026-000001',
      status: 'state_approved',
      studentId: { fullName: 'Sita Reddy' },
      studentProfile: {},
      schemeId: { title: 'Youth support scheme' },
      documents: [],
      statusHistory: [],
      decisionNotificationSent: false,
    })
    api.releaseItdaDecisionNotification.mockResolvedValue({
      status: 'state_approved',
      releasedAt: '2026-10-04T10:00:00.000Z',
    })
    renderWithProviders(
      <Routes>
        <Route path="/itda-admin/applications/:id" element={<ItdaAdminApplicationPage />} />
      </Routes>,
      { route: '/itda-admin/applications/application-1' },
    )

    await screen.findByRole('heading', { name: 'State decision notification' })
    await user.click(screen.getByRole('button', { name: 'Release decision to student' }))

    expect(
      await screen.findByText('The State decision notification was released to the student.'),
    ).toBeVisible()
    expect(api.releaseItdaDecisionNotification).toHaveBeenCalledWith('application-1')
  })
})
