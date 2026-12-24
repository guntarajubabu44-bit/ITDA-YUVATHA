import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import api from '../services/axios'
import { useAuthStore } from '../app/store'
import { renderWithProviders } from '../test/renderWithProviders'
import AuthPage from './AuthPage'

vi.mock('../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('../services/runtimeConfig', () => ({ USE_MOCK_API: false }))

describe('administrator sign-in', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useAuthStore.setState({ accessToken: null, user: null, hydrated: true })
  })

  it('keeps the Super Admin sign-in URL out of the regular admin login page', () => {
    renderWithProviders(
      <Routes>
        <Route path="/admin/login" element={<AuthPage />} />
      </Routes>,
      { route: '/admin/login' },
    )

    expect(screen.queryByRole('link', { name: 'Super Admin sign in' })).not.toBeInTheDocument()
  })

  it('enrolls a Super Admin in TOTP before opening the dashboard', async () => {
    const user = userEvent.setup()
    api.post.mockImplementation((path) => {
      if (path === '/admin-auth/login') {
        return Promise.resolve({
          data: { requiresTwoFactor: true, setupRequired: true, challengeToken: 'setup-token' },
        })
      }
      if (path === '/admin-auth/2fa/setup') {
        return Promise.resolve({
          data: {
            secret: 'JBSWY3DPEHPK3PXP',
            authenticatorUri: 'otpauth://totp/Yuvatha%3Asuper-admin',
          },
        })
      }
      if (path === '/admin-auth/2fa/enable') {
        return Promise.resolve({
          data: {
            accessToken: 'admin-access-token',
            user: { id: 'admin-1', role: 'super_admin' },
          },
        })
      }
      throw new Error(`Unexpected API request: ${path}`)
    })

    renderWithProviders(
      <Routes>
        <Route path="/super-admin/login" element={<AuthPage />} />
        <Route path="/super-admin/dashboard" element={<p>Super Admin dashboard</p>} />
      </Routes>,
      { route: '/super-admin/login' },
    )

    await user.type(screen.getByLabelText('Mobile, email, or Login ID'), '9999990001')
    await user.type(screen.getByLabelText('Password'), 'Correct-Password-123')
    await user.click(screen.getByRole('button', { name: 'Continue to dashboard' }))

    expect(api.post).toHaveBeenCalledWith('/admin-auth/login', {
      identifier: '9999990001',
      password: 'Correct-Password-123',
    })
    expect(await screen.findByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Authenticator code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Enable two-factor sign-in' }))

    expect(await screen.findByText('Super Admin dashboard')).toBeInTheDocument()
    expect(useAuthStore.getState().user.role).toBe('super_admin')
    expect(api.post).toHaveBeenCalledWith('/admin-auth/2fa/enable', {
      challengeToken: 'setup-token',
      code: '123456',
    })
  })
})
