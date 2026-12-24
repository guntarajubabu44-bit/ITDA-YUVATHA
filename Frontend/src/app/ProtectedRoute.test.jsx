import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { screen } from '@testing-library/react'
import { useAuthStore } from './store'
import ProtectedRoute from './ProtectedRoute'
import { renderWithProviders } from '../test/renderWithProviders'

describe('ProtectedRoute', () => {
  beforeEach(() => useAuthStore.setState({ accessToken: null, user: null, hydrated: true }))
  afterEach(() => useAuthStore.setState({ accessToken: null, user: null, hydrated: true }))

  function renderRoute(roles, route = '/private') {
    return renderWithProviders(
      <Routes>
        <Route element={<ProtectedRoute roles={roles} />}>
          <Route path="/private" element={<h1>Private content</h1>} />
        </Route>
        <Route path="/login" element={<h1>Sign in</h1>} />
      </Routes>,
      { route },
    )
  }

  it('redirects users without a complete in-memory session', () => {
    useAuthStore.setState({ user: { id: 'youth-1', role: 'youth' } })
    renderRoute(['youth'])
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('redirects the student dashboard to its separate login route', () => {
    renderWithProviders(
      <Routes>
        <Route element={<ProtectedRoute roles={['student', 'youth']} />}>
          <Route path="/student/dashboard" element={<h1>Student dashboard</h1>} />
        </Route>
        <Route path="/student/login" element={<h1>Student sign in</h1>} />
        <Route path="/admin/login" element={<h1>Admin sign in</h1>} />
      </Routes>,
      { route: '/student/dashboard' },
    )

    expect(screen.getByRole('heading', { name: 'Student sign in' })).toBeInTheDocument()
  })

  it('denies a signed-in user whose role is not allowed', () => {
    useAuthStore.setState({
      accessToken: 'test-token',
      user: { id: 'youth-1', role: 'youth' },
    })
    renderRoute(['state_admin'])
    expect(screen.getByText("You don't have permission to view this page.")).toBeInTheDocument()
  })

  it('renders protected content for an authorized session', () => {
    useAuthStore.setState({
      accessToken: 'test-token',
      user: { id: 'youth-1', role: 'youth' },
    })
    renderRoute(['youth'])
    expect(screen.getByRole('heading', { name: 'Private content' })).toBeInTheDocument()
  })
})
