import { NavLink } from 'react-router-dom'
import { Bell, House, Landmark, LayoutDashboard, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNotifications } from '../../features/notifications/NotificationsProvider'

const items = [
  { to: '/', key: 'home', icon: House, end: true },
  { to: '/schemes', key: 'schemes', icon: Landmark },
  { to: '/notifications', key: 'notifications', icon: Bell },
  { to: '/dashboard', key: 'dashboard', icon: LayoutDashboard },
  { to: '/profile', key: 'profile', icon: UserRound },
]

export default function MobileBottomNav() {
  const { t } = useTranslation()
  const { unreadCount } = useNotifications()
  return (
    <nav
      aria-label={t('styleguide.navigation')}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-forest-100 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(22,57,37,0.06)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {items.map(({ to, key, icon: Icon, end }) => (
          <NavLink
            key={key}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${isActive ? 'text-forest-700' : 'text-muted'}`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`relative grid h-7 w-9 place-items-center rounded-full ${isActive ? 'bg-forest-100' : ''}`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  {key === 'notifications' && unreadCount > 0 && (
                    // The digit is generated content, so the visible text stays "Notifications"
                    // and matches the start of the accessible name (WCAG 2.5.3 Label in Name).
                    <span
                      aria-hidden="true"
                      data-count={unreadCount > 99 ? '99+' : unreadCount}
                      className="absolute -right-0.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-saffron-400 px-1 text-[9px] font-bold text-ink before:content-[attr(data-count)]"
                    />
                  )}
                </span>
                <span>{t(`nav.${key}`)}</span>
                {key === 'notifications' && unreadCount > 0 && (
                  <span className="sr-only">, {t('nav.unread', { count: unreadCount })}</span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
