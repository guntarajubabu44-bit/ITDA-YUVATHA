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

describe('AuthPage', () => {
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

  it('does not expose an administrator login link on the student login page', () => {
    renderWithProviders(
      <Routes>
        <Route path="/student/login" element={<AuthPage />} />
      </Routes>,
      { route: '/student/login' },
    )

    expect(document.querySelector('a[href="/admin/login"]')).not.toBeInTheDocument()
  })

  it('shows the server password minimum for administrator password resets', async () => {
    const user = userEvent.setup()
    api.post.mockResolvedValueOnce({
      data: { message: 'If an active administrator account matches, a reset code has been sent.' },
    })

    renderWithProviders(
      <Routes>
        <Route path="/super-admin/login" element={<AuthPage />} />
      </Routes>,
      { route: '/super-admin/login' },
    )

    await user.click(screen.getByRole('button', { name: 'Forgot password?' }))
    await user.type(screen.getByLabelText('Login ID, email or mobile'), 'superadmin@example.test')
    await user.click(screen.getByRole('button', { name: 'Send reset code' }))
    await screen.findByLabelText('Six-digit reset code')

    expect(
      screen.getByText('Use at least 12 characters. Passwords must not exceed 72 UTF-8 bytes.'),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Six-digit reset code'), '654321')
    const newPassword = screen.getByLabelText('New password')
    await user.type(newPassword, '12345678901')
    expect(screen.getByRole('button', { name: 'Reset password' })).toBeDisabled()

    await user.type(newPassword, '2')
    expect(screen.getByRole('button', { name: 'Reset password' })).toBeEnabled()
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

    await user.type(screen.getByLabelText('Login ID, email or mobile'), '9876543210')
    await user.type(screen.getByLabelText('Password'), 'state-admin-password')
    await user.click(screen.getByRole('button', { name: 'Continue to dashboard' }))

    expect(await screen.findByText('State Admin dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/admin-auth/login', {
      identifier: '9876543210',
      password: 'state-admin-password',
      role: 'state_admin',
      rememberMe: false,
    })
  })

  it('authenticates ITDA Admin by Login ID with Remember Me enabled', async () => {
    const user = userEvent.setup()
    api.post.mockResolvedValueOnce({
      data: {
        accessToken: 'itda-admin-access-token',
        user: { id: 'itda-admin-1', role: 'itda_admin' },
      },
    })

    renderWithProviders(
      <Routes>
        <Route path="/admin/login" element={<AuthPage />} />
        <Route path="/admin/dashboard" element={<p>ITDA Admin dashboard opened</p>} />
      </Routes>,
      { route: '/admin/login' },
    )

    await user.type(screen.getByLabelText('Login ID, email or mobile'), 'ITD-123456789ABC')
    await user.type(screen.getByLabelText('Password'), 'itda-admin-password')
    await user.click(screen.getByLabelText('ITDA administrator'))
    await user.click(screen.getByLabelText('Remember me'))
    await user.click(screen.getByRole('button', { name: 'Continue to dashboard' }))

    expect(await screen.findByText('ITDA Admin dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/admin-auth/login', {
      identifier: 'ITD-123456789ABC',
      password: 'itda-admin-password',
      role: 'itda_admin',
      rememberMe: true,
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
        <Route path="/super-admin/register" element={<p>First Super Admin setup</p>} />
        <Route path="/super-admin/dashboard" element={<p>Super Admin dashboard opened</p>} />
      </Routes>,
      { route: '/super-admin/login' },
    )

    expect(screen.getByRole('link', { name: 'First-time Super Admin setup' })).toHaveAttribute(
      'href',
      '/super-admin/register',
    )
    await user.type(screen.getByLabelText('Login ID, email or mobile'), 'admin@example.com')
    await user.type(screen.getByLabelText('Password'), 'super-admin-password')
    await user.click(screen.getByRole('button', { name: 'Continue to dashboard' }))
    expect(await screen.findByText(/not sent by SMS or email/i)).toBeInTheDocument()
    const setupKeyDisclosure = screen.getByText('Show authenticator setup key').closest('details')
    expect(setupKeyDisclosure).not.toHaveAttribute('open')
    await user.click(screen.getByText('Show authenticator setup key'))
    expect(setupKeyDisclosure).toHaveAttribute('open')
    await user.type(await screen.findByLabelText('Authenticator code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Enable two-factor authentication' }))

    expect(await screen.findByText('Super Admin dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(1, '/admin-auth/login', {
      identifier: 'admin@example.com',
      password: 'super-admin-password',
      role: 'super_admin',
      rememberMe: false,
    })
    expect(api.post).toHaveBeenNthCalledWith(3, '/admin-auth/2fa/enable', {
      challengeToken: 'super-admin-challenge',
      code: '123456',
    })
  })

  it('verifies a new account and returns to login without creating a session', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({
        data: { challengeId: 'registration-challenge', testOtp: '123456' },
      })
      .mockResolvedValueOnce({ data: { registered: true } })

    renderWithProviders(
      <Routes>
        <Route path="/register" element={<AuthPage />} />
        <Route path="/login" element={<AuthPage />} />
      </Routes>,
      { route: '/register' },
    )

    await user.type(screen.getByLabelText('Full name'), 'Test Youth')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.type(screen.getByLabelText('Email (optional)'), 'youth@example.com')
    await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByLabelText('Six-digit verification code')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(1, '/auth/register', {
      fullName: 'Test Youth',
      mobile: '9876543210',
      email: 'youth@example.com',
      password: 'secure-pass-123',
    })
    await user.type(screen.getByLabelText('Six-digit verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }))

    expect(
      await screen.findByText('Your account is verified. Sign in to create your profile.'),
    ).toBeInTheDocument()
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(api.post).toHaveBeenNthCalledWith(2, '/auth/otp/verify', {
      challengeId: 'registration-challenge',
      code: '123456',
    })
  })

  it('routes a newly signed-in user to profile creation', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({ data: { challengeId: 'login-challenge', testOtp: '123456' } })
      .mockResolvedValueOnce({
        data: {
          accessToken: 'access-token',
          user: { id: 'student-1', role: 'student', profileComplete: false },
        },
      })

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/profile" element={<p>Create your profile</p>} />
      </Routes>,
      { route: '/login' },
    )

    await user.type(screen.getByLabelText('Mobile number or email'), '9876543210')
    await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await user.type(await screen.findByLabelText('Six-digit verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }))

    expect(await screen.findByText('Create your profile')).toBeInTheDocument()
    expect(useAuthStore.getState().accessToken).toBe('access-token')
  })

  it('keeps already-complete users on their requested dashboard after login', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({ data: { challengeId: 'login-challenge', testOtp: '123456' } })
      .mockResolvedValueOnce({
        data: {
          accessToken: 'access-token',
          user: { id: 'student-1', role: 'student', profileComplete: true },
        },
      })

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/student/dashboard" element={<p>Dashboard opened</p>} />
      </Routes>,
      { route: '/login' },
    )

    await user.type(screen.getByLabelText('Mobile number or email'), '9876543210')
    await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await user.type(await screen.findByLabelText('Six-digit verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }))

    expect(await screen.findByText('Dashboard opened')).toBeInTheDocument()
  })

  it('resends a login code and verifies the replacement code', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({ data: { challengeId: 'resend-challenge', testOtp: '123456' } })
      .mockResolvedValueOnce({ data: { challengeId: 'resend-challenge', testOtp: '654321' } })
      .mockResolvedValueOnce({
        data: {
          accessToken: 'access-token',
          user: { id: 'student-1', role: 'student', profileComplete: true },
        },
      })

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/student/dashboard" element={<p>Dashboard opened</p>} />
      </Routes>,
      { route: '/login' },
    )

    await user.type(screen.getByLabelText('Mobile number or email'), '9876543210')
    await user.type(screen.getByLabelText('Password'), 'secure-pass-123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await user.click(await screen.findByRole('button', { name: 'Resend code' }))
    await user.type(screen.getByLabelText('Six-digit verification code'), '654321')
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }))

    expect(await screen.findByText('Dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(2, '/auth/otp/retry', {
      challengeId: 'resend-challenge',
    })
  })

  it('supports OTP-only login with an email identifier', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({ data: { challengeId: 'otp-login-challenge', testOtp: '123456' } })
      .mockResolvedValueOnce({
        data: {
          accessToken: 'email-login-token',
          user: { id: 'student-1', role: 'student', profileComplete: true },
        },
      })

    renderWithProviders(
      <Routes>
        <Route path="/student/login" element={<AuthPage />} />
        <Route path="/student/dashboard" element={<p>Dashboard opened</p>} />
      </Routes>,
      { route: '/student/login' },
    )

    await user.type(screen.getByLabelText('Mobile number or email'), 'student@example.com')
    await user.click(screen.getByRole('button', { name: 'Use OTP instead' }))
    await user.click(screen.getByRole('button', { name: 'Send OTP' }))
    await user.type(await screen.findByLabelText('Six-digit verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }))

    expect(await screen.findByText('Dashboard opened')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(1, '/auth/otp/login', {
      identifier: 'student@example.com',
    })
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
    await user.type(await screen.findByLabelText('Six-digit reset code'), '654321')
    await user.type(screen.getByLabelText('New password'), 'new-secure-password')
    await user.click(screen.getByRole('button', { name: 'Reset password' }))

    expect(await screen.findByText('Password reset complete')).toBeInTheDocument()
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
