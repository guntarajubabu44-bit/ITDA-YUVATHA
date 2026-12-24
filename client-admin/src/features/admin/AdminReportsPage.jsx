import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Button, Card, ErrorState, Select, Skeleton } from '../../components/ui'
import { fetchAdminReports } from './api'
import { downloadCsv } from './utils'

export default function AdminReportsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const [period, setPeriod] = useState('year')
  const query = useQuery({
    queryKey: ['admin', 'reports', user?.id, period],
    queryFn: () => fetchAdminReports(user, { period }),
  })

  if (query.isLoading)
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    )
  if (query.isError)
    return (
      <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
        {query.error?.userMessage || t('errors.network')}
      </ErrorState>
    )

  const report = query.data
  const exportReport = () =>
    downloadCsv('yuvatha-admin-report.csv', [
      [
        t('admin.reports.itda'),
        t('admin.reports.trainingCompletions'),
        t('admin.reports.employed'),
        t('admin.reports.applications'),
      ],
      ...(report.itdaStats || []).map((item) => [
        item.itdaName,
        item.trainingCompletions,
        item.employed,
        item.applications,
      ]),
    ])
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
            {t('admin.brand')}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
            {t('admin.reports.title')}
          </h1>
          <p className="mt-2 text-muted">{t('admin.reports.description')}</p>
        </div>
        <div className="flex flex-wrap gap-2 admin-print-hidden">
          <Select
            aria-label={t('admin.reports.period')}
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            options={['month', 'quarter', 'year'].map((value) => ({
              value,
              label: t(`admin.reports.periods.${value}`),
            }))}
          />
          <Button variant="outline" onClick={exportReport}>
            {t('admin.exportCsv')}
          </Button>
          <Button onClick={() => window.print()}>{t('admin.reports.downloadPdf')}</Button>
        </div>
      </header>
      {report.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800 admin-print-hidden">
          {t('data.sampleNotice')}
        </p>
      )}

      <Card>
        <h2 className="mb-4 text-base font-bold text-ink">
          {t('admin.reports.performanceByItda')}
        </h2>
        <div className="h-80 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report.itdaStats} margin={{ top: 8, right: 12, bottom: 24, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="itdaName"
                angle={-18}
                textAnchor="end"
                height={56}
                interval={0}
                tick={{ fontSize: 11 }}
              />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar
                dataKey="trainingCompletions"
                name={t('admin.reports.trainingCompletions')}
                fill="#146c43"
                radius={[5, 5, 0, 0]}
              />
              <Bar
                dataKey="employed"
                name={t('admin.reports.employed')}
                fill="#e7a41a"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                {['itda', 'trainingCompletions', 'employed', 'applications'].map((key) => (
                  <th key={key} scope="col" className="px-4 py-3">
                    {t(`admin.reports.${key}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(report.itdaStats || []).map((item) => (
                <tr key={item.itdaId}>
                  <td className="px-4 py-3 font-semibold text-ink">{item.itdaName}</td>
                  <td className="px-4 py-3">{item.trainingCompletions}</td>
                  <td className="px-4 py-3">{item.employed}</td>
                  <td className="px-4 py-3">{item.applications}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
