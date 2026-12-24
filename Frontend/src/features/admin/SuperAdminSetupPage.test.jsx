import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import api from '../../services/axios'
import { renderWithProviders } from '../../test/renderWithProviders'
import SuperAdminSetupPage from './SuperAdminSetupPage'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

describe('SuperAdminSetupPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockResolvedValue({ data: { available: true } })
    api.post.mockResolvedValue({ data: { user: { role: 'super_admin' } } })
  })

  it('creates the first Super Admin with the setup token and redirects to sign-in', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/super-admin/register" element={<SuperAdminSetupPage />} />
        <Route path="/super-admin/login" element={<p>Super Admin sign-in</p>} />
      </Routes>,
      { route: '/super-admin/register' },
    )

    await user.type(await screen.findByLabelText('Full name'), 'First Admin')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.type(screen.getByLabelText('Email (optional)'), 'first.admin@example.com')
    await user.type(screen.getByLabelText('Password'), 'secure-admin-password')
    await user.type(screen.getByLabelText('Confirm password'), 'secure-admin-password')
    await user.type(screen.getByLabelText('One-time setup token'), 'a-private-setup-token-for-first-admin')
    await user.click(screen.getByRole('button', { name: 'Create Super Admin' }))

    expect(await screen.findByText('Super Admin sign-in')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/admin-auth/super-admin-setup', {
      name: 'First Admin',
      mobile: '9876543210',
      email: 'first.admin@example.com',
      password: 'secure-admin-password',
      setupToken: 'a-private-setup-token-for-first-admin',
    })
  })

  it('does not show a registration form after setup is closed', async () => {
    api.get.mockResolvedValue({ data: { available: false } })
    renderWithProviders(<SuperAdminSetupPage />, { route: '/super-admin/register' })

    expect(await screen.findByText(/Initial setup is closed/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create Super Admin' })).not.toBeInTheDocument()
  })
})
