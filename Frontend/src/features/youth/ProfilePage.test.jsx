import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import api from '../../services/axios'
import { renderWithProviders } from '../../test/renderWithProviders'
import ProfilePage from './ProfilePage'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn() } }))

describe('ProfilePage Census locations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads and saves a Paderu Census 2011 village without a Panchayat ID', async () => {
    const user = userEvent.setup()
    const village = { id: '584104', censusCode: '584104', name: 'Karaiguda' }
    const profile = {
      fullName: 'Test Youth',
      dateOfBirth: '2000-01-01',
      gender: 'female',
      mobile: '9876543210',
      email: 'youth@example.com',
      district: 'Alluri Sitharama Raju',
      category: 'ST',
      address: 'Village address',
      itdaId: 'paderu',
      itdaSlug: 'paderu',
      itdaName: 'Paderu',
      mandalId: '04845',
      mandal: 'Ananthagiri',
      villageId: '584104',
      village: 'Karaiguda',
      censusLocation: {
        year: 2011,
        mandalCode: '04845',
        villageRecordId: '584104',
        villageCode: '584104',
      },
      qualification: 'degree',
      specialization: '',
      experience: '',
      skills: [],
      interests: ['jobs'],
      notificationPreferences: {
        dashboard: true,
        sms: false,
        whatsapp: false,
        email: false,
        push: false,
      },
    }

    api.get.mockImplementation((path) => {
      if (path === '/youth/profile') return Promise.resolve({ data: profile })
      if (path === '/itdas') {
        return Promise.resolve({
          data: { items: [{ id: 'paderu', slug: 'paderu', locationId: 'paderu-location-id', dataYear: 2011, name: 'Paderu' }] },
        })
      }
      if (path === '/itdas/paderu') {
        return Promise.resolve({
          data: {
            villageData: { year: 2011, censusDistrictCode: '544' },
            mandals: [{ id: '04845', name: 'Ananthagiri', villages: [village] }],
          },
        })
      }
      if (path === '/itdas/paderu/mandals') {
        return Promise.resolve({
          data: {
            items: [{
              id: '04845',
              name: 'Ananthagiri',
              lgdCode: null,
              hasGramPanchayatHierarchy: false,
              villages: [village],
            }],
          },
        })
      }
      throw new Error(`Unexpected API request: ${path}`)
    })
    api.patch.mockImplementation((_path, values) =>
      Promise.resolve({ data: { ...profile, ...values, profileComplete: true } }),
    )

    renderWithProviders(
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/student/dashboard" element={<p>Dashboard after profile</p>} />
      </Routes>,
      { route: '/profile' },
    )

    await waitFor(() => {
      expect(screen.getByLabelText('Full name')).toHaveValue('Test Youth')
      expect(screen.getByLabelText('Mobile number')).toHaveValue('9876543210')
      expect(screen.getByLabelText('Email address')).toHaveValue('youth@example.com')
    })
    await screen.findByText('Ananthagiri')
    expect(screen.getByLabelText('Gram Panchayat')).toBeDisabled()
    expect(screen.getByText('Not available in Census 2011 data')).toBeInTheDocument()
    expect(screen.getByLabelText('Village')).toHaveValue('584104')
    expect(screen.getByText(/does not provide a verified Gram Panchayat-to-village mapping/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    expect(await screen.findByText('Dashboard after profile')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/itdas/paderu/mandals')
    expect(api.patch).toHaveBeenCalledWith('/youth/profile', expect.objectContaining({
      itdaId: 'paderu',
      mandalId: '04845',
      village: 'Karaiguda',
      censusLocation: {
        year: 2011,
        mandalCode: '04845',
        villageRecordId: '584104',
      },
    }))
    expect(api.patch.mock.calls[0][1]).not.toHaveProperty('location')
  })

  it('uses the bundled Nellore directory instead of the database ITDA ID', async () => {
    api.get.mockImplementation((path) => {
      if (path === '/youth/profile') {
        return Promise.resolve({
          data: {
            fullName: 'Test Youth',
            dateOfBirth: '2000-01-01',
            gender: 'female',
            mobile: '9876543210',
            email: 'youth@example.com',
            district: 'Nellore',
            itdaId: 'nellore',
            itdaSlug: 'nellore',
            mandalId: '05153',
            village: 'Chinthodu',
            villageId: '591604',
            qualification: 'degree',
            category: 'ST',
            address: 'Village address',
            interests: ['jobs'],
            skills: [],
          },
        })
      }
      if (path === '/youth/documents') return Promise.resolve({ data: { items: [] } })
      if (path === '/itdas') {
        return Promise.resolve({
          data: {
            items: [{
              id: 'nellore',
              slug: 'nellore',
              locationId: 'nellore-database-id',
              dataYear: 2011,
              name: 'Nellore',
            }],
          },
        })
      }
      if (path === '/itdas/nellore') {
        return Promise.resolve({
          data: {
            villageData: { year: 2011 },
            mandals: [{
              id: '05153',
              name: 'Seetharamapuram',
              villages: [{ id: '591604', name: 'Chinthodu' }],
            }],
          },
        })
      }
      if (path === '/itdas/nellore/mandals') {
        return Promise.resolve({
          data: { items: [{ id: '05153', name: 'Seetharamapuram' }] },
        })
      }
      throw new Error(`Unexpected API request: ${path}`)
    })

    renderWithProviders(<ProfilePage />)

    expect(await screen.findByRole('option', { name: 'Seetharamapuram' })).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/itdas/nellore/mandals')
  })
})
