import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import api from '../services/axios'
import { useAuthStore } from '../app/store'
import { renderWithProviders } from '../test/renderWithProviders'
import DashboardPage from '../features/youth/DashboardPage'
import AuthPage from './AuthPage'

vi.mock('../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('../services/runtimeConfig', () => ({ USE_MOCK_API: true }))
vi.mock('../features/notifications/NotificationsProvider', () => ({
  useNotifications: () => ({ notifications: [], previewLoading: false, unreadCount: 0 }),
}))

describe('demo student dashboard access', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ accessToken: null, user: null, hydrated: true })
  })

  it('opens the youth dashboard using the mock student session', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        accessToken: 'demo-student-token',
        user: { id: 'demo-student', role: 'youth' },
      },
    })
    api.get.mockResolvedValueOnce({
      data: {
        profileCompleteness: 75,
        recommendedOpportunities: [],
        upcomingDeadlines: [],
        applicationSummary: {
          total: 0,
          applied: 0,
          under_review: 0,
          shortlisted: 0,
          selected: 0,
          rejected: 0,
        },
        unreadNotifications: 0,
        isDemo: true,
      },
    })
    const user = userEvent.setup()

    renderWithProviders(
      <Routes>
        <Route path="/student/login" element={<AuthPage />} />
        <Route path="/student/dashboard" element={<DashboardPage />} />
      </Routes>,
      { route: '/student/login' },
    )

    await user.click(screen.getByRole('button', { name: 'Open student demo dashboard' }))

    expect(
      await screen.findByRole('heading', { name: 'Welcome to YUVATHA AP' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Profile completeness')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/auth/demo-youth')
    expect(api.get).toHaveBeenCalledWith('/youth/dashboard')
    expect(useAuthStore.getState().accessToken).toBe('demo-student-token')
  })
})
