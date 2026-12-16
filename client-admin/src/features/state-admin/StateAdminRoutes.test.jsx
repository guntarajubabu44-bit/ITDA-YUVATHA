import { beforeEach, describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { screen } from '@testing-library/react'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import ProtectedRoute from '../../app/ProtectedRoute'

function renderStateRoute() {
  return renderWithProviders(
    <Routes>
      <Route element={<ProtectedRoute roles={['state_admin']} />}>
        <Route path="/state-admin/dashboard" element={<h1>Restricted State Admin dashboard</h1>} />
      </Route>
    </Routes>,
    { route: '/state-admin/dashboard' },
  )
}

describe('State Admin route access', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'access-token', user: null, hydrated: true })
  })

  it('does not expose the dashboard to an ITDA administrator', () => {
    useAuthStore.setState({ user: { role: 'itda_admin' } })

    renderStateRoute()

    expect(screen.queryByText('Restricted State Admin dashboard')).not.toBeInTheDocument()
  })

  it('allows a State Admin to open the dashboard', () => {
    useAuthStore.setState({ user: { role: 'state_admin' } })

    renderStateRoute()

    expect(screen.getByRole('heading', { name: 'Restricted State Admin dashboard' })).toBeVisible()
  })
})
