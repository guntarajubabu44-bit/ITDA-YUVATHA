import { NavLink } from 'react-router-dom'
import { Bell, Compass, House, Route, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNotifications } from '../../features/notifications/NotificationsProvider'

const items = [
  { to: '/', key: 'home', labelKey: 'home', icon: House, end: true },
  { to: '/opportunities', key: 'explore', labelKey: 'opportunities', icon: Compass },
  { to: '/notifications', key: 'alerts', labelKey: 'notifications', icon: Bell },
  { to: '/dashboard', key: 'myPath', labelKey: 'myPath', icon: Route },
  { to: '/profile', key: 'me', labelKey: 'profile', icon: UserRound },
]

export default function MobileBottomNav() {
  const { t } = useTranslation()
  const { unreadCount } = useNotifications()
  return (
    <nav aria-label={t('styleguide.navigation')} className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface-raised/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(22,57,37,0.06)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {items.map(({ to, key, labelKey, icon: Icon, end }) => (
          <NavLink key={key} to={to} end={end} aria-label={key === 'alerts' ? t('nav.unread', { count: unreadCount }) : undefined} className={({ isActive }) => `flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${isActive ? 'text-forest-700' : 'text-muted'}`}>
            {({ isActive }) => <><span className={`relative grid h-8 w-10 place-items-center rounded-full ${isActive ? 'bg-forest-100' : ''}`}><Icon className="h-6 w-6" aria-hidden="true" />{key === 'alerts' && unreadCount > 0 && <span aria-hidden="true" className="absolute -right-0.5 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-saffron-500 px-1 text-[10px] font-bold text-ink-900">{unreadCount > 99 ? '99+' : unreadCount}</span>}</span><span>{key === 'myPath' ? t('nav.myPath') : t(`nav.${labelKey}`)}</span></>}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
