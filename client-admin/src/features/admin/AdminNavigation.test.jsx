import { beforeEach, describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import ItdaAdminLayout from '../itda-admin/ItdaAdminLayout'
import StateAdminLayout from '../state-admin/StateAdminLayout'
import SuperAdminLayout from '../super-admin/SuperAdminLayout'

const dashboards = [
  {
    role: 'super_admin',
    path: '/super-admin',
    label: 'Reports',
    navigationName: 'Super Admin navigation',
    Layout: SuperAdminLayout,
  },
  {
    role: 'state_admin',
    path: '/state-admin',
    label: 'Reports',
    navigationName: 'State Admin navigation',
    Layout: StateAdminLayout,
  },
  {
    role: 'itda_admin',
    path: '/itda-admin',
    label: 'Reports',
    navigationName: 'ITDA Admin navigation',
    Layout: ItdaAdminLayout,
  },
]

describe('separate admin dashboard navigation', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'access-token', user: null, hydrated: true })
  })

  it.each(dashboards)('$role has its own protected dashboard menu', (dashboard) => {
    useAuthStore.setState({
      user: {
        role: dashboard.role,
        name: 'Yuvatha Admin',
        itdaId: dashboard.role === 'itda_admin' ? 'paderu' : undefined,
      },
    })

    renderWithProviders(
      <Routes>
        <Route path={dashboard.path} element={<dashboard.Layout />}>
          <Route path="reports" element={<h1>Restricted reports</h1>} />
        </Route>
      </Routes>,
      { route: `${dashboard.path}/reports` },
    )

    expect(screen.getByRole('heading', { name: 'Restricted reports' })).toBeVisible()
    expect(screen.getByRole('navigation', { name: dashboard.navigationName })).toBeVisible()
    expect(screen.getByRole('link', { name: dashboard.label })).toHaveAttribute(
      'href',
      `${dashboard.path}/reports`,
    )
  })

  it('lets Super Admin collapse and expand the sidebar', async () => {
    const user = userEvent.setup()
    useAuthStore.setState({
      user: { role: 'super_admin', name: 'Yuvatha Admin' },
    })

    renderWithProviders(
      <Routes>
        <Route path="/super-admin" element={<SuperAdminLayout />}>
          <Route path="reports" element={<h1>Restricted reports</h1>} />
        </Route>
      </Routes>,
      { route: '/super-admin/reports' },
    )

    const sidebar = screen
      .getByRole('navigation', { name: 'Super Admin navigation' })
      .closest('aside')
    expect(sidebar).toHaveClass('lg:w-72')

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(sidebar).toHaveClass('lg:w-20')
    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(sidebar).toHaveClass('lg:w-72')
  })
})
