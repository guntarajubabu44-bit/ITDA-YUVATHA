import { useQuery } from '@tanstack/react-query'
import { Activity, Bell, BriefcaseBusiness, UsersRound } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Card, ErrorState, Skeleton } from '../../components/ui'
import { fetchAdminOverview } from './api'

const chartColors = ['#146c43', '#e7a41a', '#26875a', '#8cae9a', '#bb6b19']

function ChartCard({ title, children }) {
  return (
    <Card>
      <h2 className="mb-4 text-base font-bold text-ink">{title}</h2>
      <div className="h-64 min-w-0">{children}</div>
    </Card>
  )
}

export default function AdminDashboardPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const query = useQuery({ queryKey: ['admin', 'overview', user?.id], queryFn: () => fetchAdminOverview(user) })

  if (query.isLoading) {
    return <div className="space-y-5" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-2/3" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-32 rounded-3xl" />)}</div><div className="grid gap-4 xl:grid-cols-2">{[0, 1].map((item) => <Skeleton key={item} className="h-72 rounded-3xl" />)}</div></div>
  }
  if (query.isError) return <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState>

  const overview = query.data
  const metrics = [
    { key: 'registeredYouth', value: overview.kpis.registeredYouth, icon: UsersRound },
    { key: 'activeTrainings', value: overview.kpis.activeTrainings, icon: BriefcaseBusiness },
    { key: 'applications', value: overview.kpis.applications, icon: Activity },
    { key: 'notificationsSent', value: overview.kpis.notificationsSent, icon: Bell },
  ]

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">{t('admin.overviewTitle')}</h1>
          <p className="mt-2 text-muted">{t('admin.overviewDescription')}</p>
        </div>
        {overview.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
      </header>

      {overview.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">{t('data.sampleNotice')}</p>}

      <section aria-label={t('admin.keyMetrics')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ key, value, icon: Icon }) => (
          <Card key={key} className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest-50 text-forest-700"><Icon className="h-6 w-6" aria-hidden="true" /></span>
            <div><p className="text-sm font-medium text-muted">{t(`admin.metrics.${key}`)}</p><p className="mt-1 text-2xl font-extrabold text-ink">{Number(value).toLocaleString()}</p></div>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <ChartCard title={t('admin.charts.itdaRegistrations')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overview.itdaCounts} margin={{ top: 8, right: 12, bottom: 20, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="itdaName" angle={-18} textAnchor="end" height={52} interval={0} tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#146c43" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('admin.charts.ageDistribution')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overview.ageDistribution} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="range" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#e7a41a" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('admin.charts.qualificationSplit')}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={overview.qualificationSplit} dataKey="count" nameKey="qualification" cx="50%" cy="50%" outerRadius={90} label={({ name }) => t(`opportunities.qualifications.${name}`, { defaultValue: name })}>
                {overview.qualificationSplit.map((item, index) => <Cell key={item.qualification} fill={chartColors[index % chartColors.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('admin.charts.applicationFunnel')}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overview.applicationFunnel} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="status" width={95} tickFormatter={(value) => t(`youth.statuses.${value}`, { defaultValue: value })} />
              <Tooltip />
              <Bar dataKey="count" fill="#26875a" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>

      <ChartCard title={t('admin.charts.monthlyTrend')}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={overview.monthlyTrend} margin={{ top: 8, right: 18, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Line type="monotone" dataKey="registrations" name={t('admin.metrics.registeredYouth')} stroke="#146c43" strokeWidth={3} />
            <Line type="monotone" dataKey="applications" name={t('admin.metrics.applications')} stroke="#e7a41a" strokeWidth={3} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  )
}
