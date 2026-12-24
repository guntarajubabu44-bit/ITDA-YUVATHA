import { Bell, Download, FileText, Home, Leaf, Search, UserRound, WifiOff } from 'lucide-react'
import { Suspense } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Skeleton } from '@yuvatha/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../app/store'
import api from '../../services/axios'
import { switchUiVariant } from '../../services/uiFlag'
import { ConnectionStatus } from '@yuvatha/ui'
import { useNotifications } from '../../features/notifications/NotificationsProvider'
import { clearDrafts } from '../lib/drafts'
import { useInstallPrompt, useOnline } from '../lib/hooks'
import { SUPPORTED_LANGUAGES, useNextTranslation } from '../i18n'

// Reused classic pages that render their own <main>; the layout must not add a second one.
const PAGES_WITH_OWN_MAIN = ['/login', '/student/login', '/register']

const navItems = [
  { to: '/home', key: 'home', icon: Home },
  { to: '/schemes', key: 'schemes', icon: Search },
  { to: '/applications', key: 'applications', icon: FileText },
  { to: '/alerts', key: 'alerts', icon: Bell },
  { to: '/profile', key: 'profile', icon: UserRound },
]

function LanguagePicker() {
  const { t, i18n } = useNextTranslation()
  return (
    <label className="flex items-center gap-2 text-sm font-semibold text-text-primary">
      <span className="sr-only">{t('common.language')}</span>
      <select
        className="min-h-touch rounded-xl border border-border bg-surface px-2 py-1 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        onChange={(event) => i18n.changeLanguage(event.target.value)}
        value={SUPPORTED_LANGUAGES.includes(i18n.language) ? i18n.language : 'en'}
      >
        {SUPPORTED_LANGUAGES.map((code) => (
          <option key={code} lang={code} value={code}>
            {t(`common.languages.${code}`)}
          </option>
        ))}
      </select>
    </label>
  )
}

function UnreadDot({ count, label }) {
  if (!count) return null
  return (
    <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-terracotta-700 px-1 text-center text-xs font-bold leading-5 text-white">
      {count > 9 ? '9+' : count}
      <span className="sr-only"> {label}</span>
    </span>
  )
}

export default function NextLayout() {
  const { t } = useNextTranslation()
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const online = useOnline()
  const { canInstall, install } = useInstallPrompt()
  const notifications = useNotifications()
  const unread = notifications.unreadCount || 0
  const signedIn = Boolean(user)
  const { pathname } = useLocation()
  const Main = PAGES_WITH_OWN_MAIN.includes(pathname) ? 'div' : 'main'

  const signOut = async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // The local session is cleared regardless, so the device is signed out either way.
    }
    clearSession()
    queryClient.clear()
    await clearDrafts()
    navigate('/', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-text-primary">
      <a
        className="sr-only z-50 rounded-xl bg-forest-700 px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        href="#main"
      >
        {t('common.skip')}
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="container flex min-h-16 items-center justify-between gap-3">
          <Link
            className="flex min-h-touch items-center gap-2 rounded-xl font-heading text-lg font-extrabold text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus dark:text-forest-200"
            to={signedIn ? '/home' : '/'}
          >
            <Leaf aria-hidden="true" className="h-6 w-6 text-turmeric-600" />
            {t('common.appName')}
          </Link>
          {signedIn && (
            <nav aria-label={t('nav.main')} className="hidden md:block">
              <ul className="flex items-center gap-1">
                {navItems.map(({ to, key }) => (
                  <li key={key}>
                    <NavLink
                      className={({ isActive }) =>
                        `relative inline-flex min-h-touch items-center rounded-xl px-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${isActive ? 'bg-forest-50 text-forest-800 dark:bg-forest-900 dark:text-forest-100' : 'text-text-secondary hover:text-text-primary'}`
                      }
                      to={to}
                    >
                      {t(`nav.${key}`)}
                      {key === 'alerts' && <UnreadDot count={unread} label={t('alerts.unread')} />}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div className="flex items-center gap-2">
            {signedIn &&
              notifications.realtimeStatus &&
              notifications.realtimeStatus !== 'idle' && (
                <ConnectionStatus
                  labels={{
                    connected: t('realtime.connected'),
                    connecting: t('realtime.connecting'),
                    reconnecting: t('realtime.reconnecting'),
                    offline: t('realtime.offline'),
                  }}
                  status={notifications.realtimeStatus}
                />
              )}
            {canInstall && (
              <button
                className="hidden min-h-touch items-center gap-1 rounded-xl px-3 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:inline-flex dark:text-forest-200"
                onClick={install}
                type="button"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                {t('common.install')}
              </button>
            )}
            <LanguagePicker />
            {signedIn ? (
              <button
                className="min-h-touch rounded-xl px-3 text-sm font-semibold text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                onClick={signOut}
                type="button"
              >
                {t('common.signOut')}
              </button>
            ) : (
              <Link
                className="inline-flex min-h-touch items-center rounded-xl bg-forest-700 px-4 text-sm font-semibold text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                to="/login"
              >
                {t('common.signIn')}
              </Link>
            )}
          </div>
        </div>
        {!online && (
          <p
            className="flex items-center gap-2 bg-turmeric-100 px-4 py-2 text-sm font-medium text-ink"
            role="status"
          >
            <WifiOff aria-hidden="true" className="h-4 w-4 shrink-0" />
            {t('common.offline')}
          </p>
        )}
      </header>

      {/* At least one screen tall below the 4rem header, so the footer starts below the fold
          and is not pushed down while a page's data loads (layout shift). */}
      <Main
        className={`min-h-[calc(100dvh-4rem)] flex-1 ${signedIn ? 'pb-24 md:pb-10' : ''}`}
        id="main"
        tabIndex={-1}
      >
        <Suspense
          fallback={
            <div className="container py-8" role="status" aria-label={t('common.loading')}>
              <Skeleton lines={5} />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </Main>

      <footer className={`border-t border-border bg-surface ${signedIn ? 'mb-20 md:mb-0' : ''}`}>
        <div className="container flex flex-col gap-3 py-6 text-sm text-text-secondary sm:flex-row sm:items-center sm:justify-between">
          <p>
            {t('common.appName')} · {t('common.tagline')}
          </p>
          <div className="flex flex-wrap gap-4">
            <Link className="min-h-touch inline-flex items-center underline" to="/help">
              {t('nav.help')}
            </Link>
            {canInstall && (
              <button className="min-h-touch underline sm:hidden" onClick={install} type="button">
                {t('common.install')}
              </button>
            )}
            <button
              className="min-h-touch underline"
              onClick={() => switchUiVariant('classic')}
              type="button"
            >
              {t('common.classicLink')}
            </button>
          </div>
        </div>
      </footer>

      {signedIn && (
        <nav
          aria-label={t('nav.main')}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <ul className="grid grid-cols-5">
            {navItems.map(({ to, key, icon: Icon }) => (
              <li key={key}>
                <NavLink
                  className={({ isActive }) =>
                    `flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus ${isActive ? 'text-forest-700 dark:text-forest-200' : 'text-text-secondary'}`
                  }
                  to={to}
                >
                  <span className="relative">
                    <Icon aria-hidden="true" className="h-6 w-6" />
                    {key === 'alerts' && <UnreadDot count={unread} label={t('alerts.unread')} />}
                  </span>
                  {t(`nav.${key}`)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  )
}
