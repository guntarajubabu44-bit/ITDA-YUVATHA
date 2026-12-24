import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Skeleton } from '@yuvatha/ui'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../features/notifications/api'
import { PageHeader, QueryError } from '../components/Bits'
import { formatDate, useNextTranslation } from '../i18n'

export default function Alerts() {
  const { t, i18n } = useNextTranslation()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['notifications', 'next-list'],
    queryFn: () => fetchNotifications({ page: 1, limit: 30 }),
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  const markAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh })
  const markOne = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh })
  const items = query.data?.items || []

  return (
    <div className="container max-w-2xl py-6">
      <PageHeader title={t('alerts.title')} />
      {items.some((item) => !item.isRead) && (
        <Button
          className="mb-4"
          disabled={markAll.isPending}
          onClick={() => markAll.mutate()}
          variant="secondary"
        >
          {t('alerts.markAllRead')}
        </Button>
      )}
      {query.isLoading && <Skeleton lines={5} />}
      {query.isError && <QueryError error={query.error} onRetry={() => query.refetch()} />}
      {query.isSuccess && items.length === 0 && (
        <p className="text-text-secondary">{t('alerts.empty')}</p>
      )}
      <ul className="grid gap-2">
        {items.map((item) => (
          <li
            className={`grid gap-1 rounded-2xl border p-4 ${item.isRead ? 'border-border bg-surface' : 'border-forest-200 bg-forest-50 dark:bg-forest-900'}`}
            key={item.id}
          >
            <p className="font-semibold text-text-primary">
              {!item.isRead && (
                <span className="mr-2 rounded-full bg-forest-700 px-2 py-0.5 text-xs text-white">
                  {t('alerts.unread')}
                </span>
              )}
              {item.title}
            </p>
            {(item.body || item.message) && (
              <p className="text-sm text-text-secondary">{item.body || item.message}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {item.createdAt && (
                <time className="text-xs text-text-secondary" dateTime={item.createdAt}>
                  {formatDate(item.createdAt, i18n.language)}
                </time>
              )}
              {!item.isRead && (
                <button
                  className="min-h-touch rounded-lg px-2 text-sm font-semibold text-forest-800 underline dark:text-forest-200"
                  onClick={() => markOne.mutate(item.id)}
                  type="button"
                >
                  {t('alerts.markRead')}
                  <span className="sr-only">: {item.title}</span>
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
