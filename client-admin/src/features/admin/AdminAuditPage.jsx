import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Card, ErrorState, Skeleton } from '../../components/ui'
import { fetchAdminAuditLogs } from './api'

export default function AdminAuditPage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const query = useQuery({
    queryKey: ['admin', 'audit-logs', user?.id],
    queryFn: () => fetchAdminAuditLogs(user, { page: 1, limit: 50 }),
  })

  if (query.isLoading)
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    )
  if (query.isError)
    return (
      <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
        {query.error?.userMessage || t('errors.network')}
      </ErrorState>
    )

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('admin.brand')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('admin.audit.title')}
        </h1>
        <p className="mt-2 text-muted">{t('admin.audit.description')}</p>
      </header>
      {query.data.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}
      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                {['time', 'actor', 'action', 'itda', 'target'].map((key) => (
                  <th key={key} scope="col" className="px-4 py-3">
                    {t(`admin.audit.${key}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(query.data.items || []).map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-4 py-3">
                    {new Intl.DateTimeFormat(i18n.language === 'te' ? 'te-IN' : 'en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(entry.createdAt))}
                  </td>
                  <td className="px-4 py-3">{entry.actor}</td>
                  <td className="px-4 py-3">
                    <Badge>
                      {t(`admin.audit.actions.${entry.action}`, { defaultValue: entry.action })}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{entry.itdaName || t('admin.allItdas')}</td>
                  <td className="px-4 py-3 font-mono text-xs">{entry.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
