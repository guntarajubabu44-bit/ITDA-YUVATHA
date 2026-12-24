import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchItdaCallAvailability, fetchItdaCallLogs, setItdaCallAvailability } from './api'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeading,
  Panel,
  Table,
  TableCell,
} from '../super-admin/ui'

function displayDate(value, language) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
}

export default function ItdaAdminCallsPage() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const availabilityKey = ['itda-admin', 'call-availability']
  const availability = useQuery({
    queryKey: availabilityKey,
    queryFn: fetchItdaCallAvailability,
    refetchInterval: 15000,
  })
  const logs = useQuery({
    queryKey: ['itda-admin', 'call-logs'],
    queryFn: () => fetchItdaCallLogs({ limit: 30 }),
    refetchInterval: 15000,
  })
  const availabilityMutation = useMutation({
    mutationFn: setItdaCallAvailability,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: availabilityKey }),
  })

  return (
    <>
      <PageHeading
        eyebrow={t('itdaCalls.eyebrow')}
        title={t('itdaCalls.title')}
        description={t('itdaCalls.description')}
      />
      <ErrorNotice
        error={availability.error || logs.error || availabilityMutation.error}
        onRetry={() => {
          availability.refetch()
          logs.refetch()
        }}
      />
      <Panel title={t('itdaCalls.availability')}>
        {availability.isLoading ? (
          <LoadingState label={t('itdaCalls.loading')} />
        ) : (
          <div className="space-y-5">
            {!availability.data?.voiceConfigured && (
              <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                {t('itdaCalls.notConfigured')}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-600">
                {availability.data?.available
                  ? t('itdaCalls.youAvailable')
                  : t('itdaCalls.youUnavailable')}
              </p>
              <button
                type="button"
                className={`min-h-11 rounded-xl px-4 text-sm font-bold text-white disabled:opacity-50 ${
                  availability.data?.available ? 'bg-slate-600' : 'bg-forest-700'
                }`}
                disabled={availabilityMutation.isPending}
                onClick={() => availabilityMutation.mutate(!availability.data?.available)}
              >
                {availability.data?.available
                  ? t('itdaCalls.goUnavailable')
                  : t('itdaCalls.goAvailable')}
              </button>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(availability.data?.staff || []).map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm"
                >
                  <span className="font-semibold text-slate-900">{member.name}</span>
                  <span
                    className={
                      member.onCall
                        ? 'text-amber-700'
                        : member.available
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                    }
                  >
                    {member.onCall
                      ? t('itdaCalls.onCall')
                      : member.available
                        ? t('itdaCalls.available')
                        : t('itdaCalls.unavailable')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>
      <Panel className="mt-5" title={t('itdaCalls.recentCalls')}>
        {logs.isLoading ? (
          <LoadingState label={t('itdaCalls.loading')} />
        ) : logs.data?.items?.length ? (
          <Table
            headers={['direction', 'caller', 'destination', 'route', 'status', 'staff', 'time'].map(
              (key) => t(`itdaCalls.${key}`),
            )}
          >
            {logs.data.items.map((call) => (
              <tr key={call.id}>
                <TableCell>{t(`itdaCalls.directions.${call.direction}`)}</TableCell>
                <TableCell>{call.caller || '—'}</TableCell>
                <TableCell>{call.destination || '—'}</TableCell>
                <TableCell>{t(`itdaCalls.routes.${call.route}`)}</TableCell>
                <TableCell>{t(`itdaCalls.statuses.${call.status}`)}</TableCell>
                <TableCell>{call.staffName || '—'}</TableCell>
                <TableCell>{displayDate(call.createdAt, i18n.language)}</TableCell>
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState>{t('itdaCalls.empty')}</EmptyState>
        )}
      </Panel>
    </>
  )
}
