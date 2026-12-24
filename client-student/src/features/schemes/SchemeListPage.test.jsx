import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import { fetchStudentProfile, fetchSchemes } from './api'
import SchemeListPage from './SchemeListPage'

vi.mock('./api', () => ({
  fetchStudentProfile: vi.fn(),
  fetchSchemes: vi.fn(),
}))

describe('SchemeListPage filters', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchSchemes.mockResolvedValue([
      {
        id: 'scheme-1',
        title: 'Paderu youth scholarship',
        department: 'Tribal Welfare',
        description: 'Higher education support.',
        schemeType: 'government',
        category: 'scholarship',
        endDate: '2027-06-30T23:59:59.999Z',
        requiredDocuments: [],
        eligibility: {
          ageRange: { min: 20, max: 30 },
          categories: ['ST'],
          education: ['Degree'],
          districts: [{ id: 'district-1', name: 'Alluri Sitharama Raju' }],
          itdas: [{ id: 'itda-1', name: 'Paderu' }],
        },
        targetItda: { id: 'itda-1', name: 'Paderu' },
      },
      {
        id: 'scheme-2',
        title: 'Other ITDA scholarship',
        department: 'Tribal Welfare',
        description: 'Another education scheme.',
        schemeType: 'government',
        category: 'scholarship',
        endDate: '2027-06-30T23:59:59.999Z',
        requiredDocuments: [],
        eligibility: {
          ageRange: { min: 18, max: 21 },
          categories: ['ST'],
          education: ['Intermediate'],
          districts: [{ id: 'district-2', name: 'Vizianagaram' }],
          itdas: [{ id: 'itda-2', name: 'Parvathipuram' }],
        },
        targetItda: { id: 'itda-2', name: 'Parvathipuram' },
      },
    ])
    fetchStudentProfile.mockResolvedValue(null)
  })

  it('filters live schemes by age, qualification, ITDA, and district', async () => {
    renderWithProviders(<SchemeListPage />)

    expect(await screen.findByRole('link', { name: 'Paderu youth scholarship' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Other ITDA scholarship' })).toBeVisible()
    expect(fetchSchemes).toHaveBeenLastCalledWith({ status: 'active' })

    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '24' } })
    fireEvent.change(screen.getByLabelText('Qualification'), { target: { value: 'Degree' } })
    fireEvent.change(screen.getByLabelText('ITDA'), { target: { value: 'itda-1' } })
    fireEvent.change(screen.getByLabelText('District'), { target: { value: 'district-1' } })

    expect(screen.getByRole('link', { name: 'Paderu youth scholarship' })).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Other ITDA scholarship' })).not.toBeInTheDocument()
  })

  it('requests closed schemes and does not link them to application details', async () => {
    fetchSchemes.mockImplementation(async ({ status }) => [
      {
        id: 'closed-scheme',
        title: 'Closed youth scholarship',
        department: 'Tribal Welfare',
        description: 'This application period has ended.',
        endDate: '2025-01-01T00:00:00.000Z',
        isClosed: status === 'closed',
        requiredDocuments: [],
        eligibility: {},
      },
    ])
    renderWithProviders(<SchemeListPage />)

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'closed' } })

    expect(await screen.findByRole('heading', { name: 'Closed youth scholarship' })).toBeVisible()
    expect(fetchSchemes).toHaveBeenLastCalledWith({ status: 'closed' })
    expect(screen.queryByRole('link', { name: 'Closed youth scholarship' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'View scheme details' })).not.toBeInTheDocument()
  })
})
