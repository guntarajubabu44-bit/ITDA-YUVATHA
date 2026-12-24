import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import i18n from '../../i18n'
import { clearDrafts } from '../lib/drafts'
import ApplyFlow, { applicationStepIsValid, APPLY_STEPS, checkDocument } from './ApplyFlow'

const mocks = vi.hoisted(() => ({
  fetchScheme: vi.fn(),
  fetchSchemes: vi.fn(),
  fetchStudentApplication: vi.fn(),
  fetchStudentProfile: vi.fn(),
  fetchStudentApplications: vi.fn(),
  submitSchemeApplication: vi.fn(),
}))

vi.mock('../../features/schemes/api', () => mocks)

const profile = {
  fullName: 'A Student',
  mobile: '9876543210',
  dateOfBirth: '2004-05-10',
  gender: 'female',
  address: 'Village address',
  districtId: 'district-1',
  mandalId: 'mandal-1',
  villageId: 'village-1',
  education: 'Intermediate',
}

describe('five step scheme application', () => {
  beforeEach(async () => {
    await clearDrafts()
    await i18n.changeLanguage('en')
    useAuthStore.setState({ user: { id: 'student-1', role: 'student' } })
    mocks.fetchScheme.mockResolvedValue({
      id: 'scheme-1',
      title: 'Youth Skills Scholarship',
      description: 'Training support',
      department: 'Tribal Welfare',
      benefits: 'Training fees',
      requiredDocuments: [],
      startDate: '2026-01-01',
      endDate: '2027-12-31',
      eligibility: {},
    })
    mocks.fetchStudentProfile.mockResolvedValue({
      ...profile,
      email: 'student@example.test',
      category: 'ST',
      itdaId: 'itda-1',
      districtName: 'District One',
      mandalName: 'Mandal One',
      villageName: 'Village One',
    })
    mocks.fetchStudentApplications.mockResolvedValue([])
    mocks.submitSchemeApplication.mockResolvedValue({
      id: 'application-1',
      applicationNo: 'YUV-2026-000001',
    })
  })

  it('orders personal, education, eligibility, documents and review', () => {
    expect(APPLY_STEPS).toEqual(['personal', 'education', 'eligibility', 'documents', 'review'])
  })

  it('requires the saved profile fields and qualification before continuing', () => {
    expect(applicationStepIsValid('personal', profile)).toBe(true)
    expect(applicationStepIsValid('personal', { ...profile, address: '' })).toBe(false)
    expect(applicationStepIsValid('education', profile)).toBe(true)
    expect(applicationStepIsValid('education', { ...profile, education: '' })).toBe(false)
  })

  it('requires scheme eligibility, every required document and a declaration', () => {
    expect(applicationStepIsValid('eligibility', profile, true)).toBe(true)
    expect(applicationStepIsValid('eligibility', profile, false)).toBe(false)
    expect(applicationStepIsValid('documents', profile, true, ['Aadhaar'], {})).toBe(false)
    expect(applicationStepIsValid('documents', profile, true, ['Aadhaar'], { Aadhaar: true })).toBe(true)
    expect(applicationStepIsValid('review', profile, true, [], {}, false)).toBe(false)
    expect(applicationStepIsValid('review', profile, true, [], {}, true)).toBe(true)
  })

  it('accepts only the existing PDF and JPG upload types within size limits', () => {
    const t = (key) => key
    expect(checkDocument({ type: 'application/pdf', size: 100 }, 'Aadhaar', t)).toBe('')
    expect(checkDocument({ type: 'image/png', size: 100 }, 'Aadhaar', t)).toBe(
      'apply.documents.typeError',
    )
  })

  it('lets a student review all five steps and submit with the declaration', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/schemes/:id/apply" element={<ApplyFlow />} />
      </Routes>,
      { route: '/schemes/scheme-1/apply' },
    )

    expect(await screen.findByText('Full name')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Qualification')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Department')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(
      await screen.findByText('Upload a clear photo (JPG) or PDF of each document, up to 2 MB each.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Your details')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Submit application' }))
    expect(await screen.findByTestId('reference-number')).toHaveTextContent('YUV-2026-000001')
    expect(mocks.submitSchemeApplication).toHaveBeenCalledWith(
      'scheme-1',
      [],
      expect.objectContaining({
        declaration: true,
        onUploadProgress: expect.any(Function),
      }),
    )
  })
})
