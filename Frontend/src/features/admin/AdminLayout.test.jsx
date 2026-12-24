import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import AdminLayout from './AdminLayout'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('../../services/runtimeConfig', () => ({ USE_MOCK_API: false }))

function signIn(user) {
  useAuthStore.setState({ accessToken: 'admin-token', user, hydrated: true })
}

function sidebarLinks() {
  const navigation = screen.getAllByRole('navigation')[0]
  return within(navigation).getAllByRole('link').map((link) => link.getAttribute('href'))
}

describe('AdminLayout navigation', () => {
  beforeEach(() => vi.clearAllMocks())

  it('gives ITDA Admins a link to their applications queue', () => {
    signIn({ id: 'itda-1', role: 'itda_admin', itdaId: 'paderu' })
    renderWithProviders(<AdminLayout />, { route: '/admin/dashboard' })
    expect(sidebarLinks()).toContain('/admin/applications')
  })

  it('gives State Admins a link to applications and ITDA admin management', () => {
    signIn({ id: 'state-1', role: 'state_admin' })
    renderWithProviders(<AdminLayout />, { route: '/admin/dashboard' })
    const links = sidebarLinks()
    expect(links).toContain('/admin/applications')
    expect(links).toContain('/admin/itda-admins')
  })
})
