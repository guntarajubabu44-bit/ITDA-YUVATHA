import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import DashboardPage from './DashboardPage'
import { fetchApplications, fetchYouthDashboard } from './api'
import { fetchCertificateEligibility, fetchSchemes, fetchStudentProfile } from '../schemes/api'

vi.mock('./api', () => ({
  fetchApplications: vi.fn(),
  fetchYouthDashboard: vi.fn(),
  fetchSavedOpportunities: vi.fn().mockResolvedValue({ items: [] }),
  removeSavedOpportunity: vi.fn(),
  saveOpportunity: vi.fn(),
}))

vi.mock('../schemes/api', () => ({
  fetchCertificateEligibility: vi.fn(),
  fetchSchemes: vi.fn(),
  fetchStudentProfile: vi.fn(),
}))

describe('student dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchYouthDashboard.mockResolvedValue({
      isDemo: false,
      profileCompleteness: 80,
      applicationSummary: {
        total: 0,
        applied: 0,
        under_review: 0,
        shortlisted: 0,
        selected: 0,
        rejected: 0,
      },
      recommendedOpportunities: [],
      upcomingDeadlines: [],
    })
    fetchApplications.mockResolvedValue({ items: [] })
    fetchSchemes.mockResolvedValue([])
    fetchStudentProfile.mockResolvedValue({
      profileCompletePercent: 100,
      dateOfBirth: '2000-01-01',
      gender: 'female',
      category: 'ST',
      education: 'Degree',
      districtId: 'district-1',
      mandalId: 'mandal-1',
      villageId: 'village-1',
      address: 'Village address',
      itdaId: 'itda-1',
    })
  })

  it('keeps the welcome panel but omits eligibility and certificate status', async () => {
    const { container } = renderWithProviders(<DashboardPage />)

    expect(await screen.findByRole('link', { name: /Explore Opportunities/ })).toBeVisible()
    expect(screen.getByRole('img', { name: 'Student using a laptop outdoors' })).toHaveStyle({
      backgroundImage: "url('/images/student-registration-reference.png')",
    })
    expect(screen.getByRole('img', { name: 'Young professional outdoors' })).toHaveStyle({
      backgroundImage: "url('/images/student-registration-reference.png')",
    })
    expect(container.querySelector('img[src="/images/students-campus.jpg"]')).not.toBeInTheDocument()
    expect(screen.queryByText('Your Eligibility Status')).not.toBeInTheDocument()
    expect(screen.queryByText('Certificate Required')).not.toBeInTheDocument()
    expect(fetchCertificateEligibility).not.toHaveBeenCalled()
  })

  it('shows active published schemes on the classic student dashboard', async () => {
    fetchSchemes.mockResolvedValue([
      {
        id: 'scheme-1',
        title: 'Youth Skills Development',
        department: 'Tribal Welfare',
        description: 'Training support for eligible youth.',
        category: 'training',
        endDate: '2027-06-30T23:59:59.999Z',
        requiredDocuments: ['Aadhaar card'],
        eligibility: { ageRange: {}, categories: [], education: [], districts: [], itdas: [] },
      },
      {
        id: 'scheme-2',
        title: 'Scheme for another category',
        department: 'Tribal Welfare',
        description: 'This scheme is not suitable for this profile.',
        category: 'scholarship',
        endDate: '2027-06-30T23:59:59.999Z',
        requiredDocuments: [],
        eligibility: { ageRange: {}, categories: ['BC'], education: [], districts: [], itdas: [] },
      },
    ])

    renderWithProviders(<DashboardPage />)

    expect(await screen.findByRole('heading', { name: 'Government schemes' })).toBeVisible()
    expect(await screen.findByRole('link', { name: 'Youth Skills Development' })).toHaveAttribute(
      'href',
      '/schemes/scheme-1',
    )
    expect(await screen.findByRole('link', { name: 'Apply for this scheme' })).toHaveAttribute(
      'href',
      '/schemes/scheme-1/apply',
    )
    expect(
      screen.queryByRole('link', { name: 'Scheme for another category' }),
    ).not.toBeInTheDocument()
  })
})
