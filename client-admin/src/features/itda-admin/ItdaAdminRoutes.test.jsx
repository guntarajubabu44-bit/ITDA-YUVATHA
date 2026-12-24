import { beforeEach, describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { screen } from '@testing-library/react'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import ProtectedRoute from '../../app/ProtectedRoute'

function renderItdaRoute() {
  return renderWithProviders(
    <Routes>
      <Route element={<ProtectedRoute roles={['itda_admin']} />}>
        <Route path="/itda-admin/dashboard" element={<h1>Restricted ITDA Admin dashboard</h1>} />
      </Route>
    </Routes>,
    { route: '/itda-admin/dashboard' },
  )
}

describe('ITDA Admin route access', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'access-token', user: null, hydrated: true })
  })

  it('does not expose the dashboard to a State Admin', () => {
    useAuthStore.setState({ user: { role: 'state_admin' } })

    renderItdaRoute()

    expect(screen.queryByText('Restricted ITDA Admin dashboard')).not.toBeInTheDocument()
  })

  it('allows an ITDA Admin to open the dashboard', () => {
    useAuthStore.setState({ user: { role: 'itda_admin' } })

    renderItdaRoute()

    expect(screen.getByRole('heading', { name: 'Restricted ITDA Admin dashboard' })).toBeVisible()
  })
})
