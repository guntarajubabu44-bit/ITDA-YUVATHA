import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { fetchItdaSchemes } from '../itda/api'

export default function AdminSchemesPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const schemesQuery = useQuery({
    queryKey: ['itda-admin', 'schemes', user?.id],
    queryFn: fetchItdaSchemes,
    enabled: user?.role === 'itda_admin',
  })

  if (schemesQuery.isLoading) {
    return <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-1/2" /><Skeleton className="h-72 rounded-3xl" /></div>
  }
  if (schemesQuery.isError) {
    return <ErrorState title={t('errors.genericTitle')} onRetry={() => schemesQuery.refetch()}>{schemesQuery.error?.userMessage || t('errors.network')}</ErrorState>
  }

  const response = schemesQuery.data?.data || schemesQuery.data || {}
  const schemes = Array.isArray(response.items) ? response.items : []
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Schemes</h1>
        <p className="mt-2 text-muted">Schemes with applications in your assigned ITDA.</p>
      </header>
      {response.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">{t('data.sampleNotice')}</p>}
      <Card>
        <p className="text-sm font-semibold text-muted">Schemes in this ITDA</p>
        <p className="mt-2 text-3xl font-extrabold text-ink">{schemes.length.toLocaleString()}</p>
      </Card>
      <Card className="p-0">
        {schemes.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
                <tr><th scope="col" className="px-4 py-3">Scheme</th><th scope="col" className="px-4 py-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schemes.map((scheme, index) => (
                  <tr key={scheme.id || scheme._id || index}>
                    <td className="px-4 py-3 font-semibold text-ink">{typeof scheme.title === 'string' ? scheme.title : scheme.title?.en || scheme.title?.te || '—'}</td>
                    <td className="px-4 py-3"><Badge variant={scheme.status === 'active' ? 'success' : 'outline'}>{scheme.status || '—'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState>No schemes with applications are currently available for this ITDA.</EmptyState>
        )}
      </Card>
    </div>
  )
}
