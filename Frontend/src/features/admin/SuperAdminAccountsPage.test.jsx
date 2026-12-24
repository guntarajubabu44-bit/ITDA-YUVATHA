import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import api from '../../services/axios'
import { renderWithProviders } from '../../test/renderWithProviders'
import SuperAdminAccountsPage from './SuperAdminAccountsPage'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

describe('SuperAdminAccountsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.get.mockResolvedValue({ data: { items: [] } })
    api.post.mockResolvedValue({ data: { user: { id: 'new-super-admin' } } })
  })

  it('lets a Super Admin create another Super Admin account', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SuperAdminAccountsPage />)

    await user.type(await screen.findByLabelText('Full name'), 'Second Admin')
    await user.type(screen.getByLabelText('Mobile number'), '9876543210')
    await user.type(screen.getByLabelText('Email (optional)'), 'second.admin@example.com')
    await user.type(screen.getByLabelText('Password'), 'secure-admin-password')
    await user.type(screen.getByLabelText('Confirm password'), 'secure-admin-password')
    await user.click(screen.getByRole('button', { name: 'Create Super Admin' }))

    expect(await screen.findByText('The Super Admin account was created successfully.')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/admin-auth/super-admins', {
      name: 'Second Admin',
      mobile: '9876543210',
      email: 'second.admin@example.com',
      password: 'secure-admin-password',
    })
  })
})
