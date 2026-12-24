import { Link } from 'react-router-dom'
import { Bell, Check, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { notificationCategory } from './notificationCategory'

function dateLabel(date, locale) {
  const parsed = new Date(date)
  return Number.isNaN(parsed.getTime())
    ? ''
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(parsed)
}

export default function NotificationCard({ notification, onRead, onUnread, onDelete }) {
  const { t, i18n } = useTranslation()
  const category = notificationCategory(notification.type)
  const deadline = notification.deadline
    ? new Date(
        notification.deadline.length === 10
          ? `${notification.deadline}T23:59:59`
          : notification.deadline,
      )
    : null
  const remainingDays =
    deadline && !Number.isNaN(deadline.getTime())
      ? Math.ceil((deadline.getTime() - Date.now()) / 86_400_000)
      : null

  return (
    <article
      className={`rounded-2xl border p-4 sm:p-5 ${notification.isRead ? 'border-slate-200 bg-white' : 'border-forest-200 bg-forest-50/50'}`}
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-forest-700 shadow-sm">
          <Bell className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-ink">{notification.title}</h2>
            {!notification.isRead && (
              <span className="rounded-full bg-saffron-200 px-2 py-0.5 text-xs font-bold text-ink">
                {t('notifications.new')}
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {t(`notifications.categories.${category}`)}
            </span>
          </div>
          <p className="mt-1 text-sm leading-6 text-muted">
            {notification.message || notification.body}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium text-muted">
            {notification.itdaName && <span>{notification.itdaName}</span>}
            {notification.ageRange && (
              <span className="rounded-full bg-white px-2.5 py-1">
                {t('opportunities.ageRange', {
                  min: notification.ageRange.min,
                  max: notification.ageRange.max,
                })}
              </span>
            )}
            {notification.qualification && (
              <span className="rounded-full bg-white px-2.5 py-1">
                {t(`opportunities.qualifications.${notification.qualification}`, {
                  defaultValue: notification.qualification,
                })}
              </span>
            )}
            {remainingDays !== null && remainingDays >= 0 && (
              <span>{t('notifications.daysRemaining', { count: remainingDays })}</span>
            )}
            <time dateTime={notification.createdAt}>
              {dateLabel(notification.createdAt, i18n.language === 'te' ? 'te-IN' : 'en-IN')}
            </time>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {notification.opportunityId && notification.eligible !== false && (
              <Link
                to={`/schemes/${encodeURIComponent(notification.opportunityId)}`}
                className="inline-flex min-h-11 items-center rounded-xl bg-forest-600 px-4 text-sm font-semibold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              >
                {t('notifications.apply')}
              </Link>
            )}
            <button
              type="button"
              onClick={() =>
                notification.isRead ? onUnread(notification.id) : onRead(notification.id)
              }
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest-200 px-3 text-sm font-semibold text-forest-800 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {notification.isRead ? t('notifications.markUnread') : t('notifications.markRead')}
            </button>
            <button
              type="button"
              onClick={() => onDelete(notification.id)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t('notifications.delete')}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
