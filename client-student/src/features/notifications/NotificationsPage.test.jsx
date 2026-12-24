import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import { fetchNotifications } from './api'
import NotificationsPage from './NotificationsPage'

const mocks = vi.hoisted(() => ({
  fetchNotifications: vi.fn(),
  deleteNotification: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
  markNotificationUnread: vi.fn(),
  fetchNotificationPreferences: vi.fn(),
  updateNotificationPreferences: vi.fn(),
}))

vi.mock('./api', () => mocks)
vi.mock('./NotificationsProvider', () => ({
  useNotifications: () => ({
    unreadCount: 1,
    connectionState: 'demo',
    soundEnabled: false,
    setSoundEnabled: vi.fn(),
  }),
}))

describe('NotificationsPage', () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: 'test-token',
      user: { id: 'youth-1', role: 'youth' },
    })
    vi.mocked(fetchNotifications).mockResolvedValue({
      items: [
        {
          id: 'training-1',
          title: 'Training notice',
          body: 'Applications are open.',
          type: 'training',
          isRead: false,
          createdAt: '2026-01-15T10:00:00Z',
        },
        {
          id: 'scheme-1',
          title: 'Scheme notice',
          body: 'A scheme matches your profile.',
          type: 'scheme_eligible',
          isRead: true,
          createdAt: '2026-01-14T10:00:00Z',
        },
        {
          id: 'application-1',
          title: 'Application notice',
          body: 'Your application was updated.',
          type: 'application_status',
          isRead: true,
          createdAt: '2026-01-13T10:00:00Z',
        },
        {
          id: 'system-1',
          title: 'System notice',
          body: 'A portal announcement.',
          type: 'state_announcement',
          isRead: true,
          createdAt: '2026-01-12T10:00:00Z',
        },
      ],
      unreadCount: 1,
    })
    mocks.fetchNotificationPreferences.mockResolvedValue({
      preferences: {},
      configuredChannels: [],
    })
    mocks.updateNotificationPreferences.mockImplementation(async (preferences) => ({
      preferences,
      configuredChannels: [],
    }))
  })

  it('groups schemes, applications, training, and system notices into separate tabs', async () => {
    renderWithProviders(<NotificationsPage />)

    expect(await screen.findByText('Training notice')).toBeInTheDocument()
    expect(screen.getByText('Scheme notice')).toBeInTheDocument()
    expect(screen.getByText('Application notice')).toBeInTheDocument()
    expect(screen.getByText('System notice')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Schemes' }))
    expect(screen.getByText('Scheme notice')).toBeInTheDocument()
    expect(screen.queryByText('Training notice')).not.toBeInTheDocument()
    expect(screen.queryByText('Application notice')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Applications' }))
    expect(screen.getByText('Application notice')).toBeInTheDocument()
    expect(screen.queryByText('Scheme notice')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Training' }))
    expect(screen.getByText('Training notice')).toBeInTheDocument()
    expect(screen.queryByText('System notice')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'System' }))
    expect(screen.getByText('System notice')).toBeInTheDocument()
    expect(screen.queryByText('Training notice')).not.toBeInTheDocument()
  })
})
