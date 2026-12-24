import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import { fetchScheme, fetchStudentProfile, submitSchemeApplication } from './api'
import SchemeApplyPage from './SchemeApplyPage'

vi.mock('./api', () => ({
  fetchScheme: vi.fn(),
  fetchStudentProfile: vi.fn(),
  submitSchemeApplication: vi.fn(),
}))

const scheme = {
  id: 'scheme-1',
  title: 'Youth Skills Scholarship',
  requiredDocuments: ['Education certificate'],
  eligibility: {},
}
const profile = {
  fullName: 'Sample Student',
  profileCompletePercent: 100,
  dateOfBirth: '2000-01-01',
  gender: 'female',
  category: 'ST',
  education: 'Intermediate',
  districtId: 'district-1',
  mandalId: 'mandal-1',
  villageId: 'village-1',
  itdaId: 'itda-1',
  address: 'Sample address',
}

describe('scheme application flow', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useAuthStore.setState({
      accessToken: 'student-token',
      user: { id: 'student-1', role: 'student' },
      hydrated: true,
    })
    fetchScheme.mockResolvedValue(scheme)
    fetchStudentProfile.mockResolvedValue(profile)
    submitSchemeApplication.mockResolvedValue({
      id: 'application-1',
      applicationNo: 'YUV-2026-000001',
    })
  })

  it('reviews a valid document and submits the scheme application', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/schemes/:id/apply" element={<SchemeApplyPage />} />
        <Route path="/schemes/:id" element={<p>Scheme details</p>} />
      </Routes>,
      { route: '/schemes/scheme-1/apply' },
    )

    const file = new File(['%PDF-1.7 sample'], 'education.pdf', { type: 'application/pdf' })
    await user.upload(await screen.findByLabelText(/Education certificate/), file)
    await user.click(screen.getByRole('button', { name: 'Review application' }))
    expect(await screen.findByText('Education certificate')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Submit application' }))
    expect(
      await screen.findByText(
        (_, element) =>
          element?.tagName === 'P' && element.textContent?.includes('YUV-2026-000001'),
      ),
    ).toBeInTheDocument()
    expect(submitSchemeApplication).toHaveBeenCalledWith('scheme-1', [
      { type: 'Education certificate', file },
    ])
  })
})
