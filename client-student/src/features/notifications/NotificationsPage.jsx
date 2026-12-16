import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCheck, Settings2, Volume2, VolumeX } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Card, EmptyState, ErrorState, Select } from '../../components/ui'
import { useAuthStore } from '../../app/store'
import NotificationCard from './NotificationCard'
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationUnread,
} from './api'
import { useNotifications } from './NotificationsProvider'

const FILTER_TABS = ['all', 'training', 'job', 'exam', 'alert']
const PAGE_SIZE = 8
export default function NotificationsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const feedKey = ['notifications', 'feed', user?.id]
  const { unreadCount, connectionState, soundEnabled, setSoundEnabled } = useNotifications()
  const [category, setCategory] = useState('all')
  const [itda, setItda] = useState('')
  const [dateRange, setDateRange] = useState('all')
  const [page, setPage] = useState(1)

  const notificationsQuery = useQuery({
    queryKey: feedKey,
    queryFn: () => fetchNotifications({ page: 1, limit: 50 }),
    enabled: Boolean(user),
    staleTime: 30_000,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  const updateNotification = useMutation({
    mutationFn: ({ id, isRead }) =>
      isRead ? markNotificationRead(id) : markNotificationUnread(id),
    onSuccess: refresh,
  })
  const markAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh })
  const removeNotification = useMutation({ mutationFn: deleteNotification, onSuccess: refresh })

  const items = notificationsQuery.data?.items || []
  const itdaOptions = useMemo(
    () =>
      [
        ...new Set(
          items
            .map((item) => item.itdaId && JSON.stringify([item.itdaId, item.itdaName]))
            .filter(Boolean),
        ),
      ].map((item) => JSON.parse(item)),
    [items],
  )
  const filteredItems = useMemo(() => {
    const cutoff = dateRange === 'all' ? null : Date.now() - Number(dateRange) * 86_400_000
    return items.filter((item) => {
      if (category !== 'all' && item.type !== category) return false
      if (itda && item.itdaId !== itda) return false
      if (cutoff && new Date(item.createdAt).getTime() < cutoff) return false
      return true
    })
  }, [category, dateRange, itda, items])
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filteredItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  if (notificationsQuery.isLoading) {
    return (
      <div
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.skeleton')}
      >
        <div className="h-10 w-1/2 animate-pulse rounded bg-slate-200" />
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200" />
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    )
  }
  if (notificationsQuery.isError && !notificationsQuery.data) {
    return (
      <div className="container-page py-10">
        <ErrorState title={t('errors.genericTitle')} onRetry={() => notificationsQuery.refetch()}>
          {notificationsQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  return (
    <div className="container-page space-y-6 py-8 pb-28 sm:py-12">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
            {t('app.name')}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
            {t('notifications.title')}
          </h1>
          <p className="mt-2 text-muted">
            {t('notifications.unreadSummary', { count: unreadCount })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => setSoundEnabled(!soundEnabled)}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
            {soundEnabled ? t('notifications.soundOn') : t('notifications.soundOff')}
          </Button>
          <Button
            variant="outline"
            onClick={() => markAll.mutate()}
            loading={markAll.isPending}
            disabled={!unreadCount}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            {t('notifications.markAllRead')}
          </Button>
          <Link
            to="/notification-preferences"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-forest-200 px-4 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            <Settings2 className="h-4 w-4" aria-hidden="true" />
            {t('notifications.preferences')}
          </Link>
        </div>
      </header>

      {notificationsQuery.data?.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label={t('notifications.filterByCategory')}
          >
            {FILTER_TABS.map((filter) => (
              <button
                key={filter}
                type="button"
                role="tab"
                aria-selected={category === filter}
                onClick={() => {
                  setCategory(filter)
                  setPage(1)
                }}
                className={`min-h-11 rounded-xl px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${category === filter ? 'bg-forest-700 text-white' : 'bg-forest-50 text-forest-800 hover:bg-forest-100'}`}
              >
                {t(`notifications.tabs.${filter}`)}
              </button>
            ))}
          </div>
          <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-2">
            <Select
              aria-label={t('notifications.filterByItda')}
              value={itda}
              onChange={(event) => {
                setItda(event.target.value)
                setPage(1)
              }}
              options={itdaOptions.map(([value, label]) => ({ value, label }))}
              placeholder={t('notifications.allItdas')}
            />
            <Select
              aria-label={t('notifications.filterByDate')}
              value={dateRange}
              onChange={(event) => {
                setDateRange(event.target.value)
                setPage(1)
              }}
              options={['7', '30'].map((value) => ({
                value,
                label: t('notifications.lastDays', { count: Number(value) }),
              }))}
              placeholder={t('notifications.anyDate')}
            />
          </div>
        </div>
        <p className="text-sm text-muted" role="status">
          {t('notifications.connectionStatus', {
            status: t(`notifications.connection.${connectionState}`),
          })}
        </p>
      </Card>

      {notificationsQuery.isError && (
        <p
          role="status"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {notificationsQuery.error?.userMessage || t('errors.network')}
        </p>
      )}
      {pageItems.length ? (
        <div className="space-y-3">
          {pageItems.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              onRead={(id) => updateNotification.mutate({ id, isRead: true })}
              onUnread={(id) => updateNotification.mutate({ id, isRead: false })}
              onDelete={(id) => removeNotification.mutate(id)}
            />
          ))}
        </div>
      ) : (
        <EmptyState title={t('notifications.emptyTitle')}>
          {t('notifications.emptyBody')}
        </EmptyState>
      )}

      {filteredItems.length > PAGE_SIZE && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
          >
            {t('styleguide.previous')}
          </Button>
          <span className="text-sm font-medium text-muted">
            {t('styleguide.page')} {currentPage} {t('styleguide.of')} {totalPages}
          </span>
          <Button
            variant="outline"
            disabled={currentPage === totalPages}
            onClick={() => setPage(currentPage + 1)}
          >
            {t('styleguide.next')}
          </Button>
        </div>
      )}
    </div>
  )
}
