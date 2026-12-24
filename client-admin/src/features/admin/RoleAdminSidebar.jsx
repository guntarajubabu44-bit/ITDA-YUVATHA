import { useState } from 'react'
import { ChevronLeft, ChevronRight, Menu, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AdminSignOutButton from '../../components/layout/AdminSignOutButton'
import LanguageToggle from '../../components/layout/LanguageToggle'
import { ConnectionStatus } from '@yuvatha/ui'
import { useAdminRealtime } from '../realtime/AdminRealtimeProvider'

function LiveStatus({ className = '' }) {
  const { t } = useTranslation()
  const { status } = useAdminRealtime()
  if (status === 'idle') return null
  return (
    <ConnectionStatus
      className={className}
      labels={{
        connected: t('realtime.connected'),
        connecting: t('realtime.connecting'),
        reconnecting: t('realtime.reconnecting'),
        offline: t('realtime.offline'),
      }}
      status={status}
    />
  )
}

export default function RoleAdminSidebar({ title, navigationLabel, items, onSignOut }) {
  const { t } = useTranslation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 flex min-h-16 items-center justify-between border-b border-white/10 bg-navy-900 px-4 text-white shadow-md lg:hidden">
        <div>
          <p className="font-bold">YUVATHA AP</p>
          <p className="text-xs text-white/70">{t(title)}</p>
          <LiveStatus className="mt-1" />
        </div>
        <LanguageToggle />
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.menu')}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </header>
      <aside
        className={`fixed inset-y-16 left-0 z-30 w-72 transform overflow-y-auto border-r border-white/10 bg-navy-900 px-4 py-6 text-white transition-all lg:sticky lg:inset-y-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-20' : 'lg:w-72'}`}
      >
        <div className="mb-8 flex items-center justify-between px-3">
          {!collapsed && (
            <div className="hidden min-w-0 lg:block">
              <p className="text-lg font-extrabold tracking-wide">YUVATHA AP</p>
              <p className="mt-1 truncate text-sm text-white/65">{t(title)}</p>
              <LiveStatus className="mt-2" />
            </div>
          )}
          <button
            type="button"
            className="ml-auto hidden h-10 w-10 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:flex"
            aria-label={t(collapsed ? 'admin.expandNavigation' : 'admin.collapseNavigation')}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronLeft aria-hidden="true" />}
          </button>
        </div>
        <nav aria-label={t(navigationLabel)} className="space-y-1">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? t(label) : undefined}
              className={({ isActive }) =>
                `flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  collapsed ? 'lg:justify-center lg:px-2' : ''
                } ${isActive ? 'bg-saffron-400 text-navy-900 shadow-sm' : 'text-white/80 hover:bg-white/10'}`
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className={collapsed ? 'lg:sr-only' : ''}>{t(label)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="mt-8 border-t border-white/15 pt-5">
          <AdminSignOutButton onClick={onSignOut} tone="dark" />
        </div>
      </aside>
      {mobileOpen && (
        <button
          type="button"
          aria-label={t('nav.closeMenu')}
          className="fixed inset-16 z-20 bg-slate-950/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
    </>
  )
}
