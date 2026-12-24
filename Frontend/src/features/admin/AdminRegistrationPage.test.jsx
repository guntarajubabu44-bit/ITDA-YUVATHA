import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/renderWithProviders'
import AdminRegistrationPage from './AdminRegistrationPage'
import {
  createAdminUser,
  fetchSuperAdminDistricts,
  fetchSuperAdminItdas,
  fetchSuperAdminStates,
} from './api'

vi.mock('./api', () => ({
  createAdminUser: vi.fn(),
  fetchSuperAdminDistricts: vi.fn(),
  fetchSuperAdminItdas: vi.fn(),
  fetchSuperAdminStates: vi.fn(),
}))

describe('Super Admin administrator registration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchSuperAdminStates.mockResolvedValue({
      items: [{ _id: 'state-1', name: 'Andhra Pradesh' }],
    })
    fetchSuperAdminDistricts.mockResolvedValue({
      items: [{ _id: 'district-1', name: 'Visakhapatnam' }],
    })
    fetchSuperAdminItdas.mockResolvedValue({
      items: [{ _id: 'itda-1', name: 'Paderu' }],
    })
    createAdminUser.mockResolvedValue({
      user: { id: 'admin-1', loginId: 'STA-123456789ABC' },
    })
  })

  async function fillCredentials(user) {
    await user.type(screen.getByLabelText('Full name'), 'New Administrator')
    await user.type(screen.getByLabelText('Email address'), 'admin@example.org')
    await user.type(screen.getByLabelText('Mobile number'), '+1 (202) 555-0123')
    await user.type(screen.getByLabelText('Password'), 'secure-admin-password')
    await user.type(screen.getByLabelText('Confirm password'), 'secure-admin-password')
  }

  it('creates a State Admin with required email, international mobile, status, and a generated ID', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AdminRegistrationPage role="state_admin" />)

    await fillCredentials(user)
    await user.selectOptions(await screen.findByLabelText('Assigned state'), 'state-1')
    await user.click(screen.getByRole('button', { name: 'Create State Admin' }))

    await waitFor(() => {
      expect(createAdminUser).toHaveBeenCalledWith({
        name: 'New Administrator',
        email: 'admin@example.org',
        mobile: '+1 (202) 555-0123',
        password: 'secure-admin-password',
        role: 'state_admin',
        status: 'active',
        stateId: 'state-1',
      }, expect.any(Object))
    })
    expect(await screen.findByText('STA-123456789ABC')).toBeInTheDocument()
  })

  it('requires an ITDA to match the selected state and district', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AdminRegistrationPage role="itda_admin" />)

    await fillCredentials(user)
    await user.selectOptions(await screen.findByLabelText('Assigned state'), 'state-1')
    await user.selectOptions(await screen.findByLabelText('District'), 'district-1')
    await user.selectOptions(await screen.findByLabelText('ITDA Name'), 'itda-1')
    await user.click(screen.getByRole('button', { name: 'Create ITDA Admin' }))

    await waitFor(() => {
      expect(createAdminUser).toHaveBeenCalledWith({
        name: 'New Administrator',
        email: 'admin@example.org',
        mobile: '+1 (202) 555-0123',
        password: 'secure-admin-password',
        role: 'itda_admin',
        status: 'active',
        stateId: 'state-1',
        districtId: 'district-1',
        itdaId: 'itda-1',
      }, expect.any(Object))
    })
  })
})
