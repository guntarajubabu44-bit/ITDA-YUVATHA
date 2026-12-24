import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { renderWithProviders } from '../../test/renderWithProviders'
import { useAuthStore } from '../../app/store'
import Navbar from './Navbar'

vi.mock('../../services/axios', () => ({
  default: { post: vi.fn() },
}))

import api from '../../services/axios'

vi.mock('../../features/notifications/NotificationsProvider', () => ({
  useNotifications: () => ({
    notifications: [],
    unreadCount: 0,
    previewLoading: false,
    previewError: null,
  }),
}))

describe('student portal navbar', () => {
  it('shows the ITDA youth identity in the brand', () => {
    renderWithProviders(<Navbar />)

    expect(screen.getByText('ITDA Youth Portal')).toBeVisible()
    expect(screen.getByRole('link', { name: 'YUVATHA AP' })).toBeVisible()
  })

  it('does not expose administrator navigation', () => {
    renderWithProviders(<Navbar />)

    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /menu/i }))
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument()
  })

  it('logs the student out and returns them to the home page', async () => {
    api.post.mockResolvedValue({ data: { loggedOut: true } })
    useAuthStore.setState({
      accessToken: 'student-token',
      user: { id: 'student-1', role: 'youth' },
      hydrated: true,
    })
    function CurrentPath() {
      return <output aria-label="current path">{useLocation().pathname}</output>
    }

    renderWithProviders(
      <>
        <Navbar />
        <CurrentPath />
      </>,
      { route: '/student/dashboard' },
    )

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/logout')
      expect(screen.getByLabelText('current path')).toHaveTextContent('/')
      expect(useAuthStore.getState().user).toBeNull()
    })
  })

  it('shows logout errors and still clears the local session', async () => {
    api.post.mockRejectedValue(new Error('Network unavailable'))
    useAuthStore.setState({
      accessToken: 'student-token',
      user: { id: 'student-1', role: 'youth' },
      hydrated: true,
    })
    function CurrentPath() {
      return <output aria-label="current path">{useLocation().pathname}</output>
    }

    renderWithProviders(
      <>
        <Navbar />
        <CurrentPath />
      </>,
      { route: '/student/dashboard' },
    )

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Network unavailable')
      expect(screen.getByLabelText('current path')).toHaveTextContent('/')
      expect(useAuthStore.getState().user).toBeNull()
    })
  })
})
