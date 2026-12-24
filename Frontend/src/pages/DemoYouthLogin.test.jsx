import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../test/renderWithProviders'
import AuthPage from './AuthPage'

vi.mock('../services/runtimeConfig', () => ({ USE_MOCK_API: true }))

describe('demo student login', () => {
  it('does not render a direct dashboard bypass button', () => {
    renderWithProviders(
      <Routes>
        <Route path="/student/login" element={<AuthPage />} />
      </Routes>,
      { route: '/student/login' },
    )

    expect(
      screen.queryByRole('button', { name: 'Open student demo dashboard' }),
    ).not.toBeInTheDocument()
  })
})
