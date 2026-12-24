import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Bell, Check, ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { useNotifications } from '../../features/notifications/NotificationsProvider'
import api from '../../services/axios'
import LanguageToggle from './LanguageToggle'

export default function Navbar() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const { notifications, unreadCount, previewLoading, previewError } = useNotifications()
  const links = [
    { to: '/', label: t('nav.home') },
    { to: '/schemes', label: t('nav.schemes') },
    { to: '/opportunities', label: t('nav.opportunities') },
    { to: '/itdas', label: t('nav.itdas') },
    { to: '/help', label: t('nav.help') },
  ]

  const closeMenu = () => setMenuOpen(false)
  const logout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    setLogoutError('')
    try {
      await api.post('/auth/logout')
    } catch (error) {
      setLogoutError(error.userMessage || error.message || t('errors.network'))
    } finally {
      clearSession()
      queryClient.clear()
      closeMenu()
      navigate('/', { replace: true })
      setIsLoggingOut(false)
    }
  }
  const navClass = ({ isActive }) =>
    `flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${isActive ? 'bg-forest-50 text-forest-800' : 'text-muted hover:bg-forest-50 hover:text-forest-800'}`

  return (
    <header className="sticky top-0 z-40 border-b border-forest-100/80 bg-white/95 backdrop-blur">
      <div className="container-page flex min-h-[72px] items-center justify-between gap-3">
        <Link
          to="/"
          onClick={closeMenu}
          className="group flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          aria-label={t('app.name')}
        >
          <span className="grid h-10 w-10 place-items-center transition-transform group-hover:-rotate-3">
            <img src="/icons/itda-youth-mark.svg" alt="" className="h-10 w-10" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[1.05rem] font-extrabold tracking-tight text-forest-800">
              {t('app.name')}
            </span>
            <span className="mt-1 text-[0.55rem] font-bold uppercase tracking-[0.14em] text-muted">
              {t('app.brandSubtitle')}
            </span>
          </span>
        </Link>

        <nav aria-label={t('styleguide.navigation')} className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className={navClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <LanguageToggle />
          {user ? (
            <>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((open) => !open)}
                  aria-expanded={notificationsOpen}
                  aria-label={t('nav.unread', { count: unreadCount })}
                  className="relative grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                >
                  <Bell className="h-5 w-5" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-saffron-400 px-1 text-[10px] font-bold text-ink">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
                {notificationsOpen && (
                  <section
                    className="absolute right-0 top-14 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-forest-100 bg-white p-3 shadow-xl"
                    aria-label={t('notifications.latest')}
                  >
                    <div className="flex items-center justify-between gap-3 px-2 py-1">
                      <h2 className="font-bold text-ink">{t('notifications.latest')}</h2>
                      <Link
                        to="/notifications"
                        onClick={() => setNotificationsOpen(false)}
                        className="min-h-11 inline-flex items-center text-sm font-semibold text-forest-700"
                      >
                        {t('notifications.viewAll')}
                      </Link>
                    </div>
                    {previewLoading ? (
                      <p role="status" className="p-3 text-sm text-muted">
                        {t('notifications.loading')}
                      </p>
                    ) : previewError && !notifications.length ? (
                      <p role="alert" className="p-3 text-sm text-red-700">
                        {previewError.userMessage || t('errors.network')}
                      </p>
                    ) : notifications.length ? (
                      <ul className="divide-y divide-slate-100">
                        {notifications.slice(0, 5).map((notification) => (
                          <li key={notification.id}>
                            <Link
                              to={
                                notification.opportunityId
                                  ? `/opportunities/${encodeURIComponent(notification.opportunityId)}`
                                  : '/notifications'
                              }
                              onClick={() => setNotificationsOpen(false)}
                              className="flex min-h-14 items-start gap-3 rounded-xl p-3 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                            >
                              {!notification.isRead && (
                                <span
                                  className="mt-2 h-2 w-2 shrink-0 rounded-full bg-saffron-500"
                                  aria-label={t('notifications.new')}
                                />
                              )}
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold text-ink">
                                  {notification.title}
                                </span>
                                {(notification.message || notification.body) && (
                                  <span className="mt-1 block line-clamp-2 text-xs text-muted">
                                    {notification.message || notification.body}
                                  </span>
                                )}
                              </span>
                              {notification.isRead && (
                                <Check
                                  className="ml-auto mt-1 h-4 w-4 shrink-0 text-forest-700"
                                  aria-label={t('notifications.read')}
                                />
                              )}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="p-3 text-sm text-muted">{t('notifications.emptyBody')}</p>
                    )}
                  </section>
                )}
              </div>
              <Link
                to="/profile"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest-100 px-3 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
              >
                <UserRound className="h-4 w-4" aria-hidden="true" />
                {t('nav.profile')}
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={logout}
                disabled={isLoggingOut}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 disabled:cursor-wait disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t(isLoggingOut ? 'nav.loggingOut' : 'nav.logout')}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/student/login"
                className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
              >
                {t('nav.login')}
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-11 items-center rounded-xl bg-forest-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              >
                {t('nav.register')}
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <span className="sm:hidden">
            <LanguageToggle />
          </span>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-xl text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.menu')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-forest-100 bg-white px-4 pb-4 pt-2 sm:hidden">
          <nav aria-label={t('styleguide.navigation')} className="container-page grid gap-1">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={navClass}
                onClick={closeMenu}
              >
                {link.label}
              </NavLink>
            ))}
            {user ? (
              <>
                <NavLink to="/notifications" className={navClass} onClick={closeMenu}>
                  {t('nav.notifications')}{' '}
                  {unreadCount > 0 && (
                    <span className="ml-auto rounded-full bg-saffron-100 px-2 py-0.5 text-xs text-ink">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </NavLink>
                <NavLink to="/profile" className={navClass} onClick={closeMenu}>
                  {t('nav.profile')}
                </NavLink>
                <button
                  type="button"
                  onClick={logout}
                  disabled={isLoggingOut}
                  className={`${navClass({ isActive: false })} w-full gap-2 text-left text-red-700 hover:bg-red-50 hover:text-red-800 disabled:cursor-wait disabled:opacity-60`}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {t(isLoggingOut ? 'nav.loggingOut' : 'nav.logout')}
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link
                  to="/student/login"
                  onClick={closeMenu}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest-200 px-4 text-sm font-semibold text-forest-800"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to="/register"
                  onClick={closeMenu}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-forest-600 px-4 text-sm font-semibold text-white"
                >
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
      {logoutError && (
        <p role="alert" className="container-page py-2 text-sm text-red-700">
          {t('nav.logoutError', { error: logoutError })}
        </p>
      )}
    </header>
  )
}
