import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Bell, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNotifications } from './NotificationsProvider'

export default function NotificationToast() {
  const { t } = useTranslation()
  const { toastNotification, dismissToast } = useNotifications()
  useEffect(() => {
    if (!toastNotification) return undefined
    const timer = window.setTimeout(dismissToast, 6000)
    return () => window.clearTimeout(timer)
  }, [dismissToast, toastNotification])

  if (!toastNotification) return null

  return (
    <aside
      role="status"
      className="fixed bottom-24 right-4 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-forest-100 bg-white p-4 shadow-xl sm:bottom-6"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700">
          <Bell className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-forest-700">
            {t('notifications.newNotification')}
          </p>
          <p className="mt-1 font-bold text-ink">{toastNotification.title}</p>
          {toastNotification.body && (
            <p className="mt-1 line-clamp-2 text-sm text-muted">{toastNotification.body}</p>
          )}
          {toastNotification.opportunityId && (
            <Link
              to={`/opportunities/${encodeURIComponent(toastNotification.opportunityId)}`}
              onClick={dismissToast}
              className="mt-2 inline-flex min-h-11 items-center font-semibold text-forest-700 underline underline-offset-2"
            >
              {t('notifications.viewOpportunity')}
            </Link>
          )}
        </div>
        <button
          type="button"
          onClick={dismissToast}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          aria-label={t('ui.dismiss')}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  )
}
