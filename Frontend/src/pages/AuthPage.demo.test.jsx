import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupServer } from 'msw/node'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { handlers } from '../mocks/handlers'
import { useAuthStore } from '../app/store'
import ProtectedRoute from '../app/ProtectedRoute'
import { renderWithProviders } from '../test/renderWithProviders'
import AuthPage from './AuthPage'

vi.mock('../services/runtimeConfig', () => ({ USE_MOCK_API: true }))

const server = setupServer(...handlers)

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())
beforeEach(() => useAuthStore.setState({ accessToken: null, user: null, hydrated: true }))

describe('demo student sign in', () => {
  it('accepts a demo password, verifies the test OTP, and opens the student dashboard', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <Routes>
        <Route path="/student/login" element={<AuthPage />} />
        <Route element={<ProtectedRoute roles={['student', 'youth']} />}>
          <Route path="/student/dashboard" element={<h1>Student dashboard</h1>} />
        </Route>
      </Routes>,
      { route: '/student/login' },
    )

    await user.type(screen.getByLabelText('Mobile number or email'), '7569321928')
    await user.type(screen.getByLabelText('Password'), 'demo')
    const loginButton = screen.getByRole('button', { name: 'Log in' })
    expect(loginButton).toBeEnabled()
    await user.click(loginButton)

    expect(
      await screen.findByText('Development test code: 123456. No SMS was sent.'),
    ).toBeInTheDocument()
    await user.type(screen.getByLabelText('Six-digit verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }))

    expect(await screen.findByRole('heading', { name: 'Student dashboard' })).toBeInTheDocument()
    expect(useAuthStore.getState().user.role).toBe('youth')
  })
})
