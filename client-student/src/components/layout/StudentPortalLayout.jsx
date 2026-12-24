import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Bell,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  House,
  LifeBuoy,
  LogOut,
  Landmark,
  Mail,
  MapPin,
  Menu,
  Settings,
  Sprout,
  UserRound,
  X,
} from 'lucide-react'
import { useAuthStore } from '../../app/store'
import { useNotifications } from '../../features/notifications/NotificationsProvider'
import api from '../../services/axios'
import LanguageToggle from './LanguageToggle'
import YuvathaAssistant from './YuvathaAssistant'

const navItems = [
  { to: '/student/dashboard', key: 'dashboard', icon: House, match: ['/dashboard'] },
  { to: '/profile', key: 'profile', icon: UserRound },
  { to: '/schemes', key: 'schemes', icon: Landmark },
  { to: '/saved-schemes', key: 'savedSchemes', icon: Landmark },
  { to: '/applications', key: 'applications', icon: GraduationCap },
  { to: '/student/applications', key: 'schemeApplications', icon: ClipboardList },
  { to: '/certificates', key: 'certificates', icon: FileCheck2 },
  { to: '/notifications', key: 'messages', icon: Mail, badge: true },
  { to: '/settings', key: 'settings', icon: Settings },
  { to: '/student/help', key: 'help', icon: LifeBuoy },
]

function Brand() {
  const { t } = useTranslation()
  return (
    <Link
      to="/"
      className="flex flex-col items-center gap-2 rounded-2xl px-3 py-5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turmeric-700"
    >
      <span className="grid h-16 w-16 place-items-center rounded-full border-4 border-turmeric-200 bg-white text-forest-700 shadow-sm">
        <Sprout className="h-8 w-8" aria-hidden="true" />
      </span>
      <span className="text-xl font-extrabold tracking-tight text-ink">{t('app.name')}</span>
      <span className="text-xs leading-5 text-ink-600">{t('portal.brandTagline')}</span>
    </Link>
  )
}

function SidebarNav({ unreadCount, onNavigate, onLogout, isLoggingOut }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  return (
    <nav aria-label={t('portal.menuLabel')} className="flex flex-1 flex-col gap-1 px-3 pb-4">
      {navItems.map(({ to, key, icon: Icon, badge, match = [] }) => (
        <NavLink
          key={to}
          to={to}
          end
          onClick={onNavigate}
          className={({ isActive }) => {
            const active = isActive || match.includes(pathname)
            return `flex min-h-12 items-center gap-3 rounded-xl px-4 text-[0.95rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turmeric-700 ${
              active
                ? 'bg-forest-600 text-white shadow-md'
                : 'text-ink hover:bg-forest-50 hover:text-forest-800'
            }`
          }}
        >
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">{t(`portal.nav.${key}`)}</span>
          {badge && unreadCount > 0 && (
            <span className="grid h-6 min-w-6 place-items-center rounded-full bg-terracotta-600 px-1.5 text-xs font-bold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </NavLink>
      ))}
      <hr className="my-3 border-cream-300" />
      <button
        type="button"
        onClick={onLogout}
        disabled={isLoggingOut}
        className="flex min-h-12 items-center gap-3 rounded-xl px-4 text-left text-[0.95rem] font-semibold text-ink hover:bg-forest-50 hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 disabled:opacity-60"
      >
        <LogOut className="h-5 w-5" aria-hidden="true" />
        {t(isLoggingOut ? 'nav.loggingOut' : 'nav.logout')}
      </button>
    </nav>
  )
}

export default function StudentPortalLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const { unreadCount } = useNotifications()
  const [menuOpen, setMenuOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  useEffect(() => setMenuOpen(false), [pathname])
  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => event.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const logout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      await api.post('/auth/logout')
    } catch {
      // The local session is cleared either way.
    } finally {
      clearSession()
      queryClient.clear()
      navigate('/', { replace: true })
      setIsLoggingOut(false)
    }
  }

  const sidebar = (
    <>
      <Brand />
      <SidebarNav
        unreadCount={unreadCount}
        onNavigate={() => setMenuOpen(false)}
        onLogout={logout}
        isLoggingOut={isLoggingOut}
      />
      <div
        className="mt-auto h-1.5 bg-gradient-to-r from-green-600 via-teal-500 to-saffron-400"
        aria-hidden="true"
      />
    </>
  )

  return (
    <div className="min-h-screen bg-cream-100 lg:flex">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-xl bg-white px-4 py-3 font-semibold text-turmeric-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:ring-2 focus:ring-turmeric-700"
      >
        {t('accessibility.skipToContent')}
      </a>

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-cream-300 bg-cream-50 lg:flex">
        {sidebar}
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40"
            aria-label={t('portal.closeMenu')}
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto bg-cream-50 shadow-xl">
            <button
              type="button"
              className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-xl text-ink hover:bg-cream-200"
              aria-label={t('portal.closeMenu')}
              onClick={() => setMenuOpen(false)}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-cream-300 bg-cream-100/95 backdrop-blur">
          <div className="flex min-h-16 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              className="grid h-11 w-11 place-items-center rounded-xl text-ink hover:bg-cream-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turmeric-700 lg:hidden"
              aria-label={t('portal.openMenu')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </button>
            <p className="flex min-w-0 items-center gap-2 font-semibold text-ink">
              <MapPin className="h-5 w-5 shrink-0 text-turmeric-800" aria-hidden="true" />
              <span className="truncate">
                {user?.itdaName
                  ? t('portal.itdaLabel', { name: user.itdaName })
                  : t('portal.stateLabel')}
              </span>
            </p>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <LanguageToggle />
              <Link
                to="/notifications"
                className="relative grid h-11 w-11 place-items-center rounded-xl text-ink hover:bg-cream-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turmeric-700"
                aria-label={t('portal.notificationsLabel', { count: unreadCount })}
              >
                <Bell className="h-6 w-6" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-terracotta-600 px-1 text-[0.7rem] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to="/profile"
                className="hidden items-center gap-3 rounded-xl border-l border-cream-300 py-1 pl-3 pr-2 hover:bg-cream-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-turmeric-700 sm:flex"
              >
                <span className="grid h-10 w-10 place-items-center rounded-full bg-turmeric-800 text-white">
                  <UserRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="leading-tight">
                  <span className="block max-w-[12rem] truncate font-bold text-ink">
                    {user?.name || t('portal.studentRole')}
                  </span>
                  <span className="block text-xs text-ink-600">{t('portal.studentRole')}</span>
                </span>
              </Link>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex="-1" className="flex-1 outline-none">
          <Outlet />
        </main>

        <footer className="border-t border-cream-300 bg-cream-200/70 px-4 py-4 text-sm text-ink-700 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p>{t('portal.copyright', { year: new Date().getFullYear() })}</p>
            <Link to="/student/help" className="font-semibold text-turmeric-900 hover:underline">
              {t('portal.nav.help')}
            </Link>
          </div>
        </footer>
      </div>
      <YuvathaAssistant />
    </div>
  )
}
