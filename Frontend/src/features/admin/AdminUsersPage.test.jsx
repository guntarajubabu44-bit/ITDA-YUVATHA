import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/renderWithProviders'
import AdminUsersPage from './AdminUsersPage'
import {
  deleteAdminUser,
  fetchAdminUsers,
  fetchSuperAdminDistricts,
  fetchSuperAdminItdas,
  fetchSuperAdminStates,
  resetAdminUserPassword,
  updateAdminUser,
  updateAdminUserStatus,
} from './api'

vi.mock('./api', () => ({
  deleteAdminUser: vi.fn(),
  fetchAdminUsers: vi.fn(),
  fetchSuperAdminDistricts: vi.fn(),
  fetchSuperAdminItdas: vi.fn(),
  fetchSuperAdminStates: vi.fn(),
  resetAdminUserPassword: vi.fn(),
  updateAdminUser: vi.fn(),
  updateAdminUserStatus: vi.fn(),
}))

describe('Super Admin account management', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchAdminUsers.mockResolvedValue({
      items: [{
        id: 'admin-1',
        name: 'ITDA Administrator',
        loginId: 'ITD-AB12CD34EF56',
        email: 'admin@example.org',
        mobile: '+919876543210',
        role: 'itda_admin',
        status: 'active',
        assignedState: 'state-1',
        assignedStateName: 'Andhra Pradesh',
        assignedDistrict: 'district-1',
        assignedItda: 'itda-1',
        assignedItdaName: 'Paderu',
      }],
      pagination: { page: 1, totalPages: 1, total: 1 },
    })
    fetchSuperAdminStates.mockResolvedValue({ items: [{ _id: 'state-1', name: 'Andhra Pradesh' }] })
    fetchSuperAdminDistricts.mockResolvedValue({ items: [{ _id: 'district-1', name: 'Visakhapatnam' }] })
    fetchSuperAdminItdas.mockResolvedValue({ items: [{ _id: 'itda-1', name: 'Paderu' }] })
    updateAdminUser.mockResolvedValue({ user: { id: 'admin-1' } })
    updateAdminUserStatus.mockResolvedValue({ user: { id: 'admin-1' } })
    resetAdminUserPassword.mockResolvedValue({ message: 'Reset' })
    deleteAdminUser.mockResolvedValue({ deleted: true })
  })

  it('searches accounts by identifier and displays the generated Login ID', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AdminUsersPage />)

    expect(await screen.findByText('ITD-AB12CD34EF56')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Search'), 'ITD-AB')

    await waitFor(() => {
      expect(fetchAdminUsers).toHaveBeenLastCalledWith({
        search: 'ITD-AB',
        role: '',
        status: '',
        page: 1,
        limit: 20,
      })
    })
  })

  it('resets an administrator password with confirmation', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AdminUsersPage />)

    await user.click(await screen.findByRole('button', { name: 'Reset password' }))
    await user.type(screen.getByLabelText('New password'), 'new-admin-password-123')
    await user.type(screen.getByLabelText('Confirm password'), 'new-admin-password-123')
    const resetButtons = screen.getAllByRole('button', { name: 'Reset password' })
    await user.click(resetButtons[0])

    await waitFor(() => {
      expect(resetAdminUserPassword).toHaveBeenCalledWith(
        'admin-1',
        'new-admin-password-123',
      )
    })
  })
})
