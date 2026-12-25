import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { useAuthStore } from '../../app/store'
import { Button, Card, ErrorState, Select, Skeleton } from '../../components/ui'
import { fetchAdminItdas, fetchAdminReports } from './api'
import { downloadCsv } from './utils'

export default function AdminReportsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const [searchParams] = useSearchParams()
  const groupBy = searchParams.get('groupBy') === 'district' ? 'district' : 'itda'
  const [period, setPeriod] = useState('year')
  const query = useQuery({
    queryKey: ['admin', 'reports', user?.id, period, groupBy],
    queryFn: () => fetchAdminReports(user, { period }),
  })
  const itdasQuery = useQuery({
    queryKey: ['admin', 'report-itdas', user?.id],
    queryFn: () => fetchAdminItdas(user),
    enabled: groupBy === 'district',
  })

  if (query.isLoading) return <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-1/2" /><Skeleton className="h-72 rounded-3xl" /><Skeleton className="h-64 rounded-3xl" /></div>
  if (query.isError) return <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState>

  const report = query.data
  const itdaStats = report.itdaStats || []
  const districtStats = Array.isArray(report.districtStats)
    ? report.districtStats
    : (() => {
        const districtByItda = new Map((itdasQuery.data?.items || []).map((item) => [item.id || item._id, item.district || item.districtName || 'Unassigned district']))
        const totals = new Map()
        itdaStats.forEach((item) => {
          const districtName = item.districtName || item.district || districtByItda.get(item.itdaId) || 'Unassigned district'
          totals.set(districtName, (totals.get(districtName) || 0) + Number(item.applications || 0))
        })
        return [...totals.entries()].map(([districtName, applications]) => ({ districtName, applications }))
      })()
  const chartData = groupBy === 'district' ? districtStats : itdaStats
  const chartName = groupBy === 'district' ? 'districtName' : 'itdaName'
  const totalApplications = chartData.reduce((sum, item) => sum + Number(item.applications || 0), 0)

  const exportReport = () => {
    if (groupBy === 'district') {
      return downloadCsv('yuvatha-district-applications.csv', [
        ['District', 'Applications'],
        ...districtStats.map((item) => [item.districtName, item.applications]),
        ['TOTAL', totalApplications],
      ])
    }
    return downloadCsv('yuvatha-itda-applications.csv', [
      [t('admin.reports.itda'), t('admin.reports.trainingCompletions'), t('admin.reports.employed'), t('admin.reports.applications')],
      ...itdaStats.map((item) => [item.itdaName, item.trainingCompletions, item.employed, item.applications]),
      ['TOTAL', '', '', totalApplications],
    ])
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
<<<<<<< Updated upstream
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
            {groupBy === 'district' ? 'District-wise applications' : 'ITDA-wise applications'}
          </h1>
          <p className="mt-2 text-muted">Application counts and area details for the selected period.</p>
=======
          <h1 className="mt-2 text-3xl font-extrabold tracking-normal text-ink">{t('admin.reports.title')}</h1>
          <p className="mt-2 text-muted">{t('admin.reports.description')}</p>
>>>>>>> Stashed changes
        </div>
        <div className="flex flex-wrap gap-2 admin-print-hidden">
          <Select aria-label={t('admin.reports.period')} value={period} onChange={(event) => setPeriod(event.target.value)} options={['month', 'quarter', 'year'].map((value) => ({ value, label: t(`admin.reports.periods.${value}`) }))} />
          <Button variant="outline" onClick={exportReport}>{t('admin.exportCsv')}</Button>
          <Button onClick={() => window.print()}>{t('admin.reports.downloadPdf')}</Button>
        </div>
      </header>
      {report.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800 admin-print-hidden">{t('data.sampleNotice')}</p>}

      <Card className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">Total applications</p>
        <p className="text-3xl font-extrabold text-ink">{totalApplications.toLocaleString()}</p>
      </Card>

      <Card>
        <h2 className="mb-4 text-base font-bold text-ink">Applications by {groupBy}</h2>
        <div className="h-80 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 24, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey={chartName} angle={-18} textAnchor="end" height={56} interval={0} tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="applications" name="Applications" fill="#146c43" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                <th scope="col" className="px-4 py-3">{groupBy === 'district' ? 'District' : t('admin.reports.itda')}</th>
                {groupBy === 'itda' && <>
                  <th scope="col" className="px-4 py-3">{t('admin.reports.trainingCompletions')}</th>
                  <th scope="col" className="px-4 py-3">{t('admin.reports.employed')}</th>
                </>}
                <th scope="col" className="px-4 py-3">Applications</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(groupBy === 'district' ? districtStats : itdaStats).map((item) => (
                <tr key={groupBy === 'district' ? item.districtName : item.itdaId}>
                  <td className="px-4 py-3 font-semibold text-ink">{groupBy === 'district' ? item.districtName : item.itdaName}</td>
                  {groupBy === 'itda' && <>
                    <td className="px-4 py-3">{item.trainingCompletions}</td>
                    <td className="px-4 py-3">{item.employed}</td>
                  </>}
                  <td className="px-4 py-3 font-semibold">{item.applications || 0}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold">
                <td className="px-4 py-3">TOTAL</td>
                {groupBy === 'itda' && <><td /><td /></>}
                <td className="px-4 py-3">{totalApplications}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
