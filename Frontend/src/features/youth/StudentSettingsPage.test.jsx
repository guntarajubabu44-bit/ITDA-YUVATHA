import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import api from '../../services/axios'
import { renderWithProviders } from '../../test/renderWithProviders'
import { fetchApplications, fetchSavedOpportunities, fetchYouthProfile } from './api'
import StudentSettingsPage from './StudentSettingsPage'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('./api', () => ({
  fetchApplications: vi.fn(),
  fetchSavedOpportunities: vi.fn(),
  fetchYouthProfile: vi.fn(),
}))

describe('StudentSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchYouthProfile.mockResolvedValue({ mobile: '9876543210' })
    fetchApplications.mockResolvedValue({ items: [] })
    fetchSavedOpportunities.mockResolvedValue({ items: [] })
  })

  function renderPage() {
    return renderWithProviders(
      <Routes>
        <Route path="/student/settings" element={<StudentSettingsPage />} />
        <Route path="/" element={<h1>Home page</h1>} />
      </Routes>,
      { route: '/student/settings' },
    )
  }

  it('shows the requested student settings sections', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Student settings' })).toBeInTheDocument()
    for (const section of [
      'Edit profile',
      'Change password',
      'Language preferences',
      'Notification preferences',
      'Voice preferences',
      'AI assistant preferences',
      'Privacy and security',
      'Login and devices',
      'Accessibility',
      'Appearance',
      'Download my data',
      'Delete account',
    ]) {
      expect(screen.getByRole('heading', { name: section })).toBeInTheDocument()
    }
  })

  it('changes the password through the registered-mobile OTP reset flow', async () => {
    const user = userEvent.setup()
    api.post
      .mockResolvedValueOnce({ data: { testOtp: '123456' } })
      .mockResolvedValueOnce({ data: { message: 'Password updated' } })
    renderPage()

    await screen.findByDisplayValue('9876543210')
    await user.click(screen.getByRole('button', { name: 'Send verification code' }))
    expect(
      await screen.findByText('Development test code: 123456. No SMS was sent.'),
    ).toBeInTheDocument()
    await user.type(screen.getByLabelText('Six-digit verification code'), '123456')
    await user.type(screen.getByLabelText('New password'), 'new-secure-password')
    await user.click(screen.getByRole('button', { name: 'Update password' }))

    expect(await screen.findByText('Your password has been updated.')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(1, '/auth/forgot-password', { mobile: '9876543210' })
    expect(api.post).toHaveBeenNthCalledWith(2, '/auth/reset-password', {
      mobile: '9876543210',
      code: '123456',
      newPassword: 'new-secure-password',
    })
  })

  it('ends the session and returns to the home page when logging out', async () => {
    const user = userEvent.setup()
    api.post.mockResolvedValueOnce({ data: { message: 'Signed out' } })
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(api.post).toHaveBeenCalledWith('/auth/logout')
    expect(await screen.findByRole('heading', { name: 'Home page' })).toBeInTheDocument()
  })
})
