import { beforeEach, describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { screen } from '@testing-library/react'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import ProtectedRoute from '../../app/ProtectedRoute'

function renderSuperRoute() {
  return renderWithProviders(
    <Routes>
      <Route element={<ProtectedRoute roles={['super_admin']} />}>
        <Route path="/super-admin/dashboard" element={<h1>Restricted Super Admin dashboard</h1>} />
      </Route>
    </Routes>,
    { route: '/super-admin/dashboard' },
  )
}

describe('Super Admin route access', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'access-token', user: null, hydrated: true })
  })

  it('does not expose the dashboard to a state administrator', () => {
    useAuthStore.setState({ user: { role: 'state_admin' } })

    renderSuperRoute()

    expect(screen.queryByText('Restricted Super Admin dashboard')).not.toBeInTheDocument()
  })

  it('allows a Super Admin to open the dashboard', () => {
    useAuthStore.setState({ user: { role: 'super_admin' } })

    renderSuperRoute()

    expect(screen.getByRole('heading', { name: 'Restricted Super Admin dashboard' })).toBeVisible()
  })
})
