import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import NotificationPreferencesPanel from './NotificationPreferencesPanel'
import { fetchNotificationPreferences, updateNotificationPreferences } from './api'

vi.mock('./api', () => ({
  fetchNotificationPreferences: vi.fn(),
  updateNotificationPreferences: vi.fn(),
}))

describe('notification delivery preferences', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: { id: 'student-1', email: 'student@example.test', mobile: '9876543210' },
    })
    fetchNotificationPreferences.mockResolvedValue({
      preferences: { email: false, sms: false, whatsapp: false, voice: false },
      configuredChannels: ['voice'],
    })
    updateNotificationPreferences.mockResolvedValue({
      preferences: { email: false, sms: false, whatsapp: false, voice: true },
      configuredChannels: ['voice'],
    })
  })

  it('lets a student explicitly opt in to an automated voice call', async () => {
    const user = userEvent.setup()
    renderWithProviders(<NotificationPreferencesPanel />)
    const voicePreference = await screen.findByRole('checkbox', { name: 'Automated voice call' })

    expect(voicePreference).not.toBeChecked()
    await user.click(voicePreference)

    await waitFor(() =>
      expect(updateNotificationPreferences.mock.calls[0]?.[0]).toEqual({ voice: true }),
    )
  })
})
