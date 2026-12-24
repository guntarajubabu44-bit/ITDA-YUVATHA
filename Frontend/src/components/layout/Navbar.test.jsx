import { beforeEach, describe, expect, it } from 'vitest'
import { NotificationsProvider } from '../../features/notifications/NotificationsProvider'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import Navbar from './Navbar'

describe('Navbar administrator links', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: null, user: null, hydrated: true })
  })

  it('does not show Admin or Super Admin links to signed-out visitors', () => {
    renderWithProviders(
      <NotificationsProvider>
        <Navbar />
      </NotificationsProvider>,
    )

    expect(document.querySelector('a[href="/admin/login"]')).not.toBeInTheDocument()
    expect(document.querySelector('a[href="/admin/dashboard"]')).not.toBeInTheDocument()
    expect(document.querySelector('a[href="/super-admin/login"]')).not.toBeInTheDocument()
  })
})
