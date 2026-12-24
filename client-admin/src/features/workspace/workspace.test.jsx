import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../test/renderWithProviders'
import { useAuthStore } from '../../app/store'
import ItdaAdminLayout from '../itda-admin/ItdaAdminLayout'
import SuperAdminLayout from '../super-admin/SuperAdminLayout'
import { SessionTimeoutWarning } from './SessionTimeoutWarning'
import { useThemeStore } from './theme'
import { roleWorkspaces } from './navigation'

describe('session timeout warning', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('warns before the idle timeout and signs out when it runs out', () => {
    const onExpire = vi.fn()
    renderWithProviders(
      <SessionTimeoutWarning timeoutMs={60_000} warningMs={20_000} onExpire={onExpire} />,
    )

    act(() => vi.advanceTimersByTime(30_000))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(12_000))
    const dialog = screen.getByRole('dialog', { name: 'Your session is about to end' })
    expect(dialog).toHaveTextContent('signed out in 0:18')
    expect(within(dialog).getAllByRole('button', { name: 'Stay signed in' })).toHaveLength(2)

    // Moving the mouse once the warning shows does not silently extend the session.
    fireEvent.pointerDown(document.body)
    act(() => vi.advanceTimersByTime(19_000))
    expect(onExpire).toHaveBeenCalledTimes(1)
  })

  it('restarts the clock on activity and when the person chooses to stay', async () => {
    const onStay = vi.fn().mockResolvedValue({})
    const onExpire = vi.fn()
    renderWithProviders(
      <SessionTimeoutWarning
        timeoutMs={60_000}
        warningMs={20_000}
        onStay={onStay}
        onExpire={onExpire}
      />,
    )

    act(() => vi.advanceTimersByTime(35_000))
    fireEvent.keyDown(document.body, { key: 'a' })
    act(() => vi.advanceTimersByTime(35_000))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(10_000))
    await act(async () => {
      fireEvent.click(screen.getByText('Stay signed in', { selector: 'button:not([aria-label])' }))
    })
    expect(onStay).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(1_000))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onExpire).not.toHaveBeenCalled()
  })
})

describe('role-aware workspace shell', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: 'token', hydrated: true, user: null })
    useThemeStore.getState().setTheme('light')
  })

  function renderLayout(role, Layout, path) {
    useAuthStore.setState({ user: { role, name: 'Admin' } })
    return renderWithProviders(
      <Routes>
        <Route path={path} element={<Layout />}>
          <Route path="home" element={<h1>Workspace home</h1>} />
        </Route>
      </Routes>,
      { route: `${path}/home` },
    )
  }

  it('opens a command palette with only the role’s own destinations on Ctrl+K', async () => {
    const user = userEvent.setup()
    renderLayout('itda_admin', ItdaAdminLayout, '/itda-admin')

    await user.keyboard('{Control>}k{/Control}')
    const palette = screen.getByRole('dialog', { name: 'Command palette' })
    const options = within(palette)
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(options).toContain('Go to Review desk')
    expect(options).toContain('Review desk: applications ready to forward')
    expect(options.some((label) => label.includes('Command center'))).toBe(false)
    expect(options.some((label) => label.includes('Decision board'))).toBe(false)

    await user.type(within(palette).getByRole('combobox'), 'certif')
    expect(
      within(palette)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Go to Certificates'])
  })

  it('lists the new home first in each role’s navigation', () => {
    renderLayout('super_admin', SuperAdminLayout, '/super-admin')
    const links = within(
      screen.getByRole('navigation', { name: 'Super Admin navigation' }),
    ).getAllByRole('link')
    expect(links[0]).toHaveAttribute('href', '/super-admin/command')
    expect(roleWorkspaces.itda_admin.items[0].to).toBe(roleWorkspaces.itda_admin.home)
    expect(roleWorkspaces.state_admin.items[0].to).toBe(roleWorkspaces.state_admin.home)
  })

  it('switches dark mode on the document and remembers it', async () => {
    const user = userEvent.setup()
    renderLayout('super_admin', SuperAdminLayout, '/super-admin')
    const toggle = screen.getByRole('button', { name: 'Dark mode' })

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement).toHaveClass('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('yuvatha-admin-theme')).toBe('dark')

    await user.click(toggle)
    expect(document.documentElement).not.toHaveClass('dark')
  })
})
