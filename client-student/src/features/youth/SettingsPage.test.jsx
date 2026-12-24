import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import SettingsPage from './SettingsPage'

vi.mock('../notifications/NotificationPreferencesPanel', () => ({
  default: () => <div>Notification delivery settings</div>,
}))

describe('student settings page', () => {
  it('shows delivery options and links profile updates to the existing profile page', () => {
    renderWithProviders(<SettingsPage />)

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeVisible()
    expect(screen.getByText('Notification delivery settings')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Update profile' })).toHaveAttribute('href', '/profile')
  })
})
