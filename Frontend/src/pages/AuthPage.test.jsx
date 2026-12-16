import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import api from '../services/axios'
import { useAuthStore } from '../app/store'
import ProtectedRoute from '../app/ProtectedRoute'
import { renderWithProviders } from '../test/renderWithProviders'
import AuthPage from './AuthPage'

vi.mock('../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('../services/runtimeConfig', () => ({ USE_MOCK_API: false }))

describe('AuthPage OTP login', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockReset()
    api.post.mockReset()
    useAuthStore.setState({ accessToken: null, user: null, hydrated: true })
  })

  it('does not expose the Super Admin sign-in link on the regular admin login page', () => {
    renderWithProviders(
      <Routes>
        <Route path="/admin/login" element={<AuthPage />} />
      </Routes>,
      { route: '/admin/login' },
    )

    expect(screen.queryByRole('link', { name: 'Super Admin sign in' })).not.toBeInTheDocument()
  })

  it('authenticates State Admin through the admin endpoint and opens its dashboard', async () => {
    const user = userEvent.setup()
    api.post.mockResolvedValueOnce({
      data: {
        accessToken: 'state-admin-access-token',
        user: { id: 'state-admin-1', role: 'state_admin' },
      },
    })

    renderWithProviders(
      <Routes>
        <Route path="/admin/login" element={<AuthPage />} />
        <Route path="/admin/dashboard" element={<p>State Admin dashboard opened</p>} />
      </Routes>,
      { route: '/admin/login' },
    )

    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.type(screen.getByLabelText('Password'), 'state-admin-password')
    await user.click(screen.getByRole('button', { name: 'Continue to dashboard' }))

    expect(await screen.findByText('State Admin dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/admin-auth/login', {
      mobile: '9876543210',
      password: 'state-admin-password',
    })
  })

  it('completes Super Admin authenticator setup before opening its dashboard', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({
        data: {
          requiresTwoFactor: true,
          setupRequired: true,
          challengeToken: 'super-admin-challenge',
        },
      })
      .mockResolvedValueOnce({
        data: { secret: 'authenticator-secret', authenticatorUri: 'otpauth://setup' },
      })
      .mockResolvedValueOnce({
        data: {
          accessToken: 'super-admin-access-token',
          user: { id: 'super-admin-1', role: 'super_admin' },
        },
      })

    renderWithProviders(
      <Routes>
        <Route path="/super-admin/login" element={<AuthPage />} />
        <Route path="/super-admin/dashboard" element={<p>Super Admin dashboard opened</p>} />
      </Routes>,
      { route: '/super-admin/login' },
    )

    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.type(screen.getByLabelText('Password'), 'super-admin-password')
    await user.click(screen.getByRole('button', { name: 'Continue to dashboard' }))
    await user.type(await screen.findByLabelText('Authenticator code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Enable two-factor authentication' }))

    expect(await screen.findByText('Super Admin dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(1, '/admin-auth/login', {
      mobile: '9876543210',
      password: 'super-admin-password',
    })
    expect(api.post).toHaveBeenNthCalledWith(2, '/admin-auth/2fa/setup', {
      challengeToken: 'super-admin-challenge',
    })
    expect(api.post).toHaveBeenNthCalledWith(3, '/admin-auth/2fa/enable', {
      challengeToken: 'super-admin-challenge',
      code: '123456',
    })
  })

  describe('AuthPage registration', () => {
    beforeEach(() => {
      vi.clearAllMocks()
      api.get.mockReset()
      api.post.mockReset()
      useAuthStore.setState({ accessToken: null, user: null, hydrated: true })
    })

    it('loads the official ITDA mandals and requires a 10-character password', async () => {
      const user = userEvent.setup()
      api.get.mockImplementation((path) => {
        if (path === '/itdas') {
          return Promise.resolve({ data: { items: [{ id: 'paderu', name: 'Paderu' }] } })
        }
        if (path === '/itdas/paderu/mandals') {
          return Promise.resolve({ data: { items: [] } })
        }
        if (path === '/itdas/paderu') {
          return Promise.resolve({
            data: {
              mandals: [
                {
                  id: '4849',
                  name: 'Chintapalli',
                  villages: [
                    { id: 'test-1', name: 'Village One' },
                    { id: 'test-2', name: 'Village Two' },
                  ],
                },
                { id: '4850', name: 'Paderu', villages: [{ id: 'test-3', name: 'Village Three' }] },
              ],
            },
          })
        }
        throw new Error(`Unexpected API request: ${path}`)
      })
      api.post
        .mockResolvedValueOnce({ data: { challengeId: 'registration-challenge', testOtp: '123456' } })
        .mockResolvedValueOnce({
          data: {
            accessToken: 'student-access-token',
            user: { id: 'student-1', role: 'student' },
          },
        })

      renderWithProviders(
        <Routes>
          <Route path="/register" element={<AuthPage />} />
          <Route element={<ProtectedRoute roles={['student', 'youth']} />}>
            <Route path="/student/dashboard" element={<p>Dashboard opened</p>} />
          </Route>
        </Routes>,
        { route: '/register' },
      )

      expect(await screen.findByRole('option', { name: 'Paderu' })).toBeInTheDocument()
      for (const searchLabel of [
        'Search ITDAs',
        'Search mandals',
        'Search Gram Panchayats',
        'Search villages',
      ]) {
        expect(screen.queryByLabelText(searchLabel)).not.toBeInTheDocument()
      }
      await user.type(screen.getByLabelText('Full name'), 'Test Youth')
      await user.type(screen.getByLabelText('Mobile number'), '9876543210')
      fireEvent.change(screen.getByLabelText('Date of birth'), { target: { value: '2000-01-01' } })
      await user.selectOptions(screen.getByLabelText('ITDA'), 'paderu')
      await user.selectOptions(await screen.findByLabelText('Mandal'), '4849')
      await user.selectOptions(screen.getByLabelText('Village'), 'test-1')
      await user.selectOptions(screen.getByLabelText('Mandal'), '4850')
      expect(screen.getByLabelText('Village')).toHaveValue('')
      await user.selectOptions(screen.getByLabelText('Mandal'), '4849')
      await user.selectOptions(screen.getByLabelText('Village'), 'test-1')
      await user.selectOptions(screen.getByLabelText('Qualification'), 'degree')
      await user.type(screen.getByLabelText('Password'), 'shortpass')

      const createAccount = screen.getByRole('button', { name: 'Create account' })
      expect(createAccount).toBeDisabled()
      expect(screen.getByText('Use at least 10 characters.')).toBeInTheDocument()

      await user.type(screen.getByLabelText('Password'), '1')
      await user.click(createAccount)

      expect(await screen.findByLabelText('Six-digit verification code')).toBeInTheDocument()
      expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({
        itdaId: 'paderu',
        mandalId: '4849',
        mandalName: 'Chintapalli',
        village: 'Village One',
        password: 'shortpass1',
      }))
      expect(api.post.mock.calls.find(([path]) => path === '/auth/register')[1]).not.toHaveProperty('location')
      await user.type(screen.getByLabelText('Six-digit verification code'), '123456')
      await user.click(screen.getByRole('button', { name: 'Verify and continue' }))
      expect(await screen.findByText('Dashboard opened')).toBeInTheDocument()
      expect(useAuthStore.getState().user.role).toBe('student')
    })

    it('saves selected LGD location IDs from the cascading location lists', async () => {
      const user = userEvent.setup()
      api.get.mockImplementation((path) => {
        if (path === '/itdas') {
          return Promise.resolve({ data: { items: [{ id: 'nellore', slug: 'nellore', locationId: 'itda-oid', name: 'Nellore' }] } })
        }
        if (path === '/itdas/itda-oid/mandals') {
          return Promise.resolve({ data: { items: [{ id: 'mandal-oid', name: 'Atmakur', lgdCode: 'M1' }] } })
        }
        if (path === '/itdas/nellore') {
          return Promise.resolve({ data: { mandals: [] } })
        }
        if (path === '/mandals/mandal-oid/panchayats') {
          return Promise.resolve({ data: { items: [{ id: 'panchayat-oid', name: 'Panchayat One', lgdCode: 'P1' }] } })
        }
        if (path === '/panchayats/panchayat-oid/villages') {
          return Promise.resolve({ data: { items: [{ id: 'village-oid', name: 'Village One', lgdCode: 'V1' }] } })
        }
        throw new Error(`Unexpected API request: ${path}`)
      })
      api.post.mockResolvedValueOnce({ data: { challengeId: 'registration-challenge', testOtp: '123456' } })

      renderWithProviders(
        <Routes>
          <Route path="/register" element={<AuthPage />} />
        </Routes>,
        { route: '/register' },
      )

      await user.type(screen.getByLabelText('Full name'), 'Test Youth')
      await user.type(screen.getByLabelText('Mobile number'), '9876543210')
      fireEvent.change(screen.getByLabelText('Date of birth'), { target: { value: '2000-01-01' } })
      await user.selectOptions(await screen.findByLabelText('ITDA'), 'itda-oid')
      await user.selectOptions(await screen.findByLabelText('Mandal'), 'mandal-oid')
      await user.selectOptions(await screen.findByLabelText('Gram Panchayat'), 'panchayat-oid')
      await user.selectOptions(await screen.findByLabelText('Village'), 'village-oid')
      await user.selectOptions(screen.getByLabelText('Qualification'), 'degree')
      await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
      await user.click(screen.getByRole('button', { name: 'Create account' }))

      expect(await screen.findByLabelText('Six-digit verification code')).toBeInTheDocument()
      expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({
        itdaId: 'nellore',
        mandalId: 'mandal-oid',
        village: 'Village One',
        location: {
          itdaId: 'itda-oid',
          mandalId: 'mandal-oid',
          panchayatId: 'panchayat-oid',
          villageId: 'village-oid',
        },
      }))
    })

    it('saves a Paderu Gram Panchayat and village from the complete cascade', async () => {
      const user = userEvent.setup()
      api.get.mockImplementation((path) => {
        if (path === '/itdas') {
          return Promise.resolve({
            data: { items: [{ id: 'paderu', slug: 'paderu', code: 'paderu', locationId: 'itda-oid', name: 'Paderu' }] },
          })
        }
        if (path === '/itdas/itda-oid/mandals') {
          return Promise.resolve({
            data: { items: [{ id: 'mandal-oid', name: 'Ananthagiri', hasGramPanchayatHierarchy: true }] },
          })
        }
        if (path === '/itdas/paderu') return Promise.resolve({ data: { mandals: [] } })
        if (path === '/mandals/mandal-oid/panchayats') {
          return Promise.resolve({
            data: { items: [{ id: 'gp-oid', name: 'Verified Gram Panchayat', type: 'gram_panchayat' }] },
          })
        }
        if (path === '/panchayats/gp-oid/villages') {
          return Promise.resolve({ data: { items: [{ id: 'village-oid', name: 'Verified Village' }] } })
        }
        throw new Error(`Unexpected API request: ${path}`)
      })
      api.post.mockResolvedValueOnce({ data: { challengeId: 'registration-challenge', testOtp: '123456' } })

      renderWithProviders(
        <Routes>
          <Route path="/register" element={<AuthPage />} />
        </Routes>,
        { route: '/register' },
      )

      await user.type(screen.getByLabelText('Full name'), 'Test Youth')
      await user.type(screen.getByLabelText('Mobile number'), '9876543210')
      fireEvent.change(screen.getByLabelText('Date of birth'), { target: { value: '2000-01-01' } })
      await screen.findByRole('option', { name: 'Paderu' })
      await user.selectOptions(screen.getByLabelText('ITDA'), 'itda-oid')
      await screen.findByRole('option', { name: 'Ananthagiri' })
      await user.selectOptions(screen.getByLabelText('Mandal'), 'mandal-oid')
      await user.selectOptions(await screen.findByLabelText('Gram Panchayat'), 'gp-oid')
      await user.selectOptions(await screen.findByLabelText('Village'), 'village-oid')
      await user.selectOptions(screen.getByLabelText('Qualification'), 'degree')
      await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
      await user.click(screen.getByRole('button', { name: 'Create account' }))

      expect(await screen.findByLabelText('Six-digit verification code')).toBeInTheDocument()
      expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({
        itdaId: 'paderu',
        mandalId: 'mandal-oid',
        panchayatId: 'gp-oid',
        location: {
          itdaId: 'itda-oid',
          mandalId: 'mandal-oid',
          gramPanchayatId: 'gp-oid',
          villageId: 'village-oid',
        },
      }))
    })

    it('explains unavailable location selectors when an ITDA has no detailed records', async () => {
      const user = userEvent.setup()
      api.get.mockImplementation((path) => {
        if (path === '/itdas') {
          return Promise.resolve({
            data: { items: [{ id: 'seethampeta', slug: 'seethampeta', locationId: 'itda-oid', name: 'Seethampeta' }] },
          })
        }
        if (path === '/itdas/itda-oid/mandals') {
          return Promise.resolve({
            data: { items: [{ id: 'mandal-oid', name: 'Mandal One', hasGramPanchayatHierarchy: true }] },
          })
        }
        if (path === '/itdas/seethampeta') return Promise.resolve({ data: { mandals: [] } })
        if (path === '/mandals/mandal-oid/panchayats') {
          return Promise.resolve({ data: { items: [] } })
        }
        throw new Error(`Unexpected API request: ${path}`)
      })

      renderWithProviders(
        <Routes>
          <Route path="/register" element={<AuthPage />} />
        </Routes>,
        { route: '/register' },
      )

      await screen.findByRole('option', { name: 'Seethampeta' })
      await user.selectOptions(screen.getByLabelText('ITDA'), 'itda-oid')
      await screen.findByRole('option', { name: 'Mandal One' })
      await user.selectOptions(screen.getByLabelText('Mandal'), 'mandal-oid')

      expect(await screen.findByText('Lower-level location records are not loaded for this area yet. Import verified LGD data when it is available.')).toBeInTheDocument()
      expect(screen.getByLabelText('Gram Panchayat')).toBeDisabled()
      expect(screen.getByLabelText('Gram Panchayat')).toHaveValue('')
      expect(within(screen.getByLabelText('Gram Panchayat')).getByRole('option', {
        name: 'No LGD location data available',
      })).toBeInTheDocument()
      expect(screen.getByLabelText('Village')).toBeDisabled()
    })

    it('lets Paderu users select a Census 2011 village directly by mandal', async () => {
      const user = userEvent.setup()
      api.get.mockImplementation((path) => {
        if (path === '/itdas') {
          return Promise.resolve({
            data: { items: [{ id: 'paderu', slug: 'paderu', name: 'Paderu', dataYear: 2011 }] },
          })
        }
        if (path === '/itdas/paderu/mandals') {
          return Promise.resolve({
            data: {
              items: [{
                id: '04845',
                name: 'Ananthagiri',
                lgdCode: null,
                villageCount: 315,
                hasGramPanchayatHierarchy: false,
                villages: [{ id: '584104', censusCode: '584104', name: 'Karaiguda' }],
              }],
            },
          })
        }
        if (path === '/itdas/paderu') {
          return Promise.resolve({
            data: {
              villageData: { year: 2011, censusDistrictCode: '544' },
              mandals: [{
                id: '04845',
                name: 'Ananthagiri',
                villages: [{ id: '584104', censusCode: '584104', name: 'Karaiguda' }],
              }],
            },
          })
        }
        throw new Error(`Unexpected API request: ${path}`)
      })
      api.post.mockResolvedValueOnce({ data: { challengeId: 'registration-challenge', testOtp: '123456' } })

      renderWithProviders(
        <Routes>
          <Route path="/register" element={<AuthPage />} />
        </Routes>,
        { route: '/register' },
      )

      await user.type(screen.getByLabelText('Full name'), 'Test Youth')
      await user.type(screen.getByLabelText('Mobile number'), '9876543210')
      fireEvent.change(screen.getByLabelText('Date of birth'), { target: { value: '2000-01-01' } })
      await user.selectOptions(await screen.findByLabelText('ITDA'), 'paderu')
      await user.selectOptions(await screen.findByLabelText('Mandal'), '04845')

      expect(screen.getByLabelText('Gram Panchayat')).toBeDisabled()
      expect(within(screen.getByLabelText('Gram Panchayat')).getByRole('option', {
        name: 'Not available in Census 2011 data',
      })).toBeInTheDocument()
      expect(await screen.findByText(/does not provide a verified Gram Panchayat-to-village mapping/)).toBeInTheDocument()
      await user.selectOptions(await screen.findByLabelText('Village'), '584104')
      await user.selectOptions(screen.getByLabelText('Qualification'), 'degree')
      await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
      await user.click(screen.getByRole('button', { name: 'Create account' }))

      expect(await screen.findByLabelText('Six-digit verification code')).toBeInTheDocument()
      expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({
        itdaId: 'paderu',
        mandalId: '04845',
        village: 'Karaiguda',
        censusLocation: {
          year: 2011,
          mandalCode: '04845',
          villageRecordId: '584104',
        },
      }))
      expect(api.post.mock.calls.find(([path]) => path === '/auth/register')[1]).not.toHaveProperty('location')
    })

    it('saves the selected 2011 Nellore Census codes without creating panchayat IDs', async () => {
      const user = userEvent.setup()
      api.get.mockImplementation((path) => {
        if (path === '/itdas') {
          return Promise.resolve({ data: { items: [{ id: 'nellore', slug: 'nellore', name: 'Nellore' }] } })
        }
        if (path === '/itdas/nellore/mandals') {
          return Promise.resolve({ data: { items: [{ id: '05153', name: 'Seetharamapuram', lgdCode: null }] } })
        }
        if (path === '/itdas/nellore') {
          return Promise.resolve({
            data: {
              villageData: { year: 2011, censusDistrictCode: '550' },
              mandals: [{
                id: '05153',
                name: 'Seetharamapuram',
                villages: [{ id: '591604', censusCode: '591604', name: 'Chinthodu' }],
              }],
            },
          })
        }
        throw new Error(`Unexpected API request: ${path}`)
      })
      api.post.mockResolvedValueOnce({ data: { challengeId: 'registration-challenge', testOtp: '123456' } })

      renderWithProviders(
        <Routes>
          <Route path="/register" element={<AuthPage />} />
        </Routes>,
        { route: '/register' },
      )

      await user.type(screen.getByLabelText('Full name'), 'Test Youth')
      await user.type(screen.getByLabelText('Mobile number'), '9876543210')
      fireEvent.change(screen.getByLabelText('Date of birth'), { target: { value: '2000-01-01' } })
      await user.selectOptions(await screen.findByLabelText('ITDA'), 'nellore')
      await user.selectOptions(await screen.findByLabelText('Mandal'), '05153')
      await user.selectOptions(await screen.findByLabelText('Village'), '591604')
      await user.selectOptions(screen.getByLabelText('Qualification'), 'degree')
      await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
      await user.click(screen.getByRole('button', { name: 'Create account' }))

      expect(await screen.findByLabelText('Six-digit verification code')).toBeInTheDocument()
      const payload = api.post.mock.calls.find(([path]) => path === '/auth/register')[1]
      expect(payload.censusLocation).toEqual({
        year: 2011,
        mandalCode: '05153',
        villageRecordId: '591604',
      })
      expect(payload).not.toHaveProperty('location')
    })

    it('disables the village dropdown when the mandal has no published village list', async () => {
      const user = userEvent.setup()
      api.get.mockImplementation((path) => {
        if (path === '/itdas') {
          return Promise.resolve({ data: { items: [{ id: 'paderu', name: 'Paderu' }] } })
        }
        if (path === '/itdas/paderu/mandals') {
          return Promise.resolve({ data: { items: [] } })
        }
        if (path === '/itdas/paderu') {
          return Promise.resolve({ data: { mandals: [{ id: '4849', name: 'Chintapalli' }] } })
        }
        throw new Error(`Unexpected API request: ${path}`)
      })

      renderWithProviders(
        <Routes>
          <Route path="/register" element={<AuthPage />} />
        </Routes>,
        { route: '/register' },
      )

      await screen.findByRole('option', { name: 'Paderu' })
      await user.selectOptions(screen.getByLabelText('ITDA'), 'paderu')
      await screen.findByRole('option', { name: 'Chintapalli' })
      await user.selectOptions(screen.getByLabelText('Mandal'), '4849')

      expect(screen.getByLabelText('Village')).toBeDisabled()
      expect(screen.getByRole('option', { name: 'Village list unavailable' })).toBeInTheDocument()
    })
  })

  it('verifies a login challenge before creating a session', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({ data: { challengeId: 'login-challenge', testOtp: '123456' } })
      .mockResolvedValueOnce({ data: { challengeId: 'login-challenge', testOtp: '654321' } })
      .mockResolvedValueOnce({
        data: {
          accessToken: 'access-token',
          user: { id: 'student-1', role: 'student' },
        },
      })

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route element={<ProtectedRoute roles={['student', 'youth']} />}>
          <Route path="/student/dashboard" element={<p>Dashboard opened</p>} />
        </Route>
        <Route path="/student/login" element={<p>Student sign in</p>} />
      </Routes>,
      { route: '/login' },
    )

    await user.type(screen.getByLabelText('Mobile number or email'), '9876543210')
    await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Development test code: 123456. No SMS was sent.')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(1, '/auth/login', {
      identifier: '9876543210',
      password: 'secure-pass-123',
    })

    await user.click(screen.getByRole('button', { name: 'Resend code' }))
    expect(await screen.findByText('Development test code: 654321. No SMS was sent.')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(2, '/auth/otp/retry', { challengeId: 'login-challenge' })

    await user.type(screen.getByLabelText('Six-digit verification code'), '654321')
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }))

    expect(await screen.findByText('Dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(3, '/auth/otp/verify', {
      challengeId: 'login-challenge',
      code: '654321',
    })
    expect(useAuthStore.getState().accessToken).toBe('access-token')
  })

  it('supports OTP-only login with an email identifier', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({ data: { challengeId: 'otp-login-challenge', testOtp: '123456' } })
      .mockResolvedValueOnce({
        data: {
          accessToken: 'email-login-token',
          user: { id: 'student-1', role: 'student' },
        },
      })

    renderWithProviders(
      <Routes>
        <Route path="/student/login" element={<AuthPage />} />
        <Route element={<ProtectedRoute roles={['student', 'youth']} />}>
          <Route path="/student/dashboard" element={<p>Dashboard opened</p>} />
        </Route>
      </Routes>,
      { route: '/student/login' },
    )

    await user.type(screen.getByLabelText('Mobile number or email'), 'student@example.com')
    await user.click(screen.getByRole('button', { name: 'Use OTP instead' }))
    await user.click(screen.getByRole('button', { name: 'Send OTP' }))

    expect(api.post).toHaveBeenNthCalledWith(1, '/auth/otp/login', {
      identifier: 'student@example.com',
    })
    await user.type(screen.getByLabelText('Six-digit verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }))
    expect(await screen.findByText('Dashboard opened')).toBeInTheDocument()
  })

  it('resets a forgotten password through a mobile OTP', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({ data: { testOtp: '654321' } })
      .mockResolvedValueOnce({ data: { message: 'Password reset complete' } })

    renderWithProviders(
      <Routes>
        <Route path="/student/login" element={<AuthPage />} />
      </Routes>,
      { route: '/student/login' },
    )

    await user.click(screen.getByRole('button', { name: 'Forgot password?' }))
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.click(screen.getByRole('button', { name: 'Send reset code' }))
    expect(await screen.findByText('Development test code: 654321. No SMS was sent.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Six-digit reset code'), '654321')
    await user.type(screen.getByLabelText('New password'), 'new-secure-password')
    await user.click(screen.getByRole('button', { name: 'Reset password' }))

    expect(await screen.findByText('Password reset complete')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(1, '/auth/forgot-password', { mobile: '9876543210' })
    expect(api.post).toHaveBeenNthCalledWith(2, '/auth/reset-password', {
      mobile: '9876543210',
      code: '654321',
      newPassword: 'new-secure-password',
    })
  })

  it('activates an invited administrator with an OTP and a new password', async () => {
    const user = userEvent.setup()
    api.post.mockResolvedValueOnce({
      data: {
        accessToken: 'admin-access-token',
        user: { id: 'admin-1', role: 'itda_admin' },
      },
    })

    renderWithProviders(
      <Routes>
        <Route path="/admin/activate" element={<AuthPage />} />
        <Route path="/admin/dashboard" element={<p>Admin dashboard opened</p>} />
      </Routes>,
      { route: '/admin/activate?challengeId=invite-challenge' },
    )

    await user.type(screen.getByLabelText('Six-digit verification code'), '123456')
    await user.type(screen.getByLabelText('Password'), 'new-secure-pass-123')
    await user.click(screen.getByRole('button', { name: 'Verify and activate account' }))

    expect(await screen.findByText('Admin dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/auth/otp/verify', {
      challengeId: 'invite-challenge',
      code: '123456',
      password: 'new-secure-pass-123',
    })
  })
})
