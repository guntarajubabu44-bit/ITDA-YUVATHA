import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Badge, Card, Skeleton } from '../../components/ui'
import { fetchStateItdaAdmins } from './api'

export default function StateItdaAdminsPage() {
  const { t } = useTranslation()
  const adminsQuery = useQuery({
    queryKey: ['state', 'itda-admins'],
    queryFn: fetchStateItdaAdmins,
  })

  if (adminsQuery.isLoading) {
    return <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-1/2" /><Skeleton className="h-64 rounded-3xl" /></div>
  }
  if (adminsQuery.isError) {
    return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{adminsQuery.error?.userMessage || t('errors.network')}</p>
  }

  const admins = adminsQuery.data?.items || []
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">ITDA Administrators</h1>
        <p className="mt-2 text-muted">Administrators assigned to your state.</p>
      </header>
      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                <th scope="col" className="px-4 py-3">{t('auth.fullName')}</th>
                <th scope="col" className="px-4 py-3">Login ID</th>
                <th scope="col" className="px-4 py-3">{t('auth.email')}</th>
                <th scope="col" className="px-4 py-3">{t('admin.users.assignedItda')}</th>
                <th scope="col" className="px-4 py-3">{t('admin.users.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {admins.map((admin) => (
                <tr key={admin.id}>
                  <td className="px-4 py-3 font-semibold text-ink">{admin.name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{admin.loginId || '—'}</td>
                  <td className="px-4 py-3">{admin.email || '—'}</td>
                  <td className="px-4 py-3">{admin.itdaName}</td>
                  <td className="px-4 py-3"><Badge variant={admin.active ? 'success' : 'outline'}>{t(admin.active ? 'admin.users.active' : 'admin.users.inactive')}</Badge></td>
                </tr>
              ))}
              {admins.length === 0 && <tr><td colSpan="5" className="px-4 py-10 text-center text-muted">No ITDA administrators are assigned to your state.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
