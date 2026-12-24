import { useQuery } from '@tanstack/react-query'
import { Activity, ArrowRight, Bell, BriefcaseBusiness, ClipboardList, FilePlus2, UsersRound } from 'lucide-react'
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
import { Link } from 'react-router-dom'
import { ArrowUpRight, Settings2 } from 'lucide-react'
import { useAuthStore } from '../../app/store'
import { Badge, Button, Card, ErrorState, Skeleton } from '../../components/ui'
import { fetchAdminApplications, fetchAdminOverview } from './api'

const chartColors = ['#146c43', '#e7a41a', '#26875a', '#8cae9a', '#bb6b19']

function ChartCard({ title, children }) {
  return (
    <Card>
      <h2 className="mb-4 text-base font-bold text-ink">{title}</h2>
      <div className="h-64 min-w-0">{children}</div>
    </Card>
  )
}

function formatActivityDate(value, language) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export default function AdminDashboardPage({ superAdmin = false }) {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const isItdaAdmin = user?.role === 'itda_admin'
  const query = useQuery({ queryKey: ['admin', 'overview', user?.id], queryFn: () => fetchAdminOverview(user) })
  const applicationsQuery = useQuery({
    queryKey: ['admin', 'recent-applications', user?.id],
    queryFn: () => fetchAdminApplications(user, { page: 1, limit: 5, sort: 'updated' }),
    refetchInterval: 60_000,
  })

  if (query.isLoading) {
    return <div className="space-y-5" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-2/3" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-32 rounded-3xl" />)}</div><div className="grid gap-4 xl:grid-cols-2">{[0, 1].map((item) => <Skeleton key={item} className="h-72 rounded-3xl" />)}</div></div>
  }
  if (query.isError) return <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState>

  const overview = query.data
  const applicationCounts = applicationsQuery.data?.summary?.byStatus || {}
  const metrics = [
    { key: 'registeredYouth', value: overview.kpis.registeredYouth, icon: UsersRound },
    { key: 'activeTrainings', value: overview.kpis.activeTrainings, icon: BriefcaseBusiness },
    ...(!isItdaAdmin
      ? [{ key: 'applications', value: overview.kpis.applications, icon: Activity }]
      : []),
    { key: 'notificationsSent', value: overview.kpis.notificationsSent, icon: Bell },
  ]
  const itdaMetrics = [
    { key: 'total', value: applicationsQuery.data?.summary?.total },
    { key: 'pending', value: applicationCounts.submitted },
    { key: 'underReview', value: applicationCounts.under_itda_review },
    { key: 'verified', value: applicationCounts.itda_verified },
    {
      key: 'rejected',
      value: (applicationCounts.itda_rejected || 0) + (applicationCounts.state_rejected || 0),
    },
    { key: 'moreInfo', value: applicationCounts.more_info_needed },
  ]
  const adminBase = superAdmin ? '/super-admin' : '/admin'
  const opportunityLink = superAdmin ? `${adminBase}/manage?type=job` : `${adminBase}/create`

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
<<<<<<< Updated upstream
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">{superAdmin ? 'Super Admin Dashboard' : t('admin.overviewTitle')}</h1>
=======
          <h1 className="mt-2 text-3xl font-extrabold tracking-normal text-ink">{t('admin.overviewTitle')}</h1>
>>>>>>> Stashed changes
          <p className="mt-2 text-muted">{t('admin.overviewDescription')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {overview.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
          <Link to={opportunityLink}><Button size="sm"><FilePlus2 className="h-4 w-4" aria-hidden="true" />{t('admin.quickActions.create')}</Button></Link>
        </div>
      </header>

      {overview.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">{t('data.sampleNotice')}</p>}

      {isItdaAdmin && (
        <section aria-label={t('admin.itdaDashboard.summaryLabel')} className="space-y-3">
          <h2 className="text-lg font-bold text-ink">{t('admin.itdaDashboard.summaryTitle')}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {itdaMetrics.map(({ key, value }) => (
              <Card key={key} className="min-h-24 border-l-4 border-l-forest-600">
                <p className="text-sm font-semibold text-muted">
                  {t(`admin.itdaDashboard.metrics.${key}`)}
                </p>
                <p className="mt-2 text-2xl font-extrabold text-ink">
                  {value === undefined ? '—' : Number(value).toLocaleString()}
                </p>
              </Card>
            ))}
          </div>
        </section>
      )}

      {superAdmin && (
        <section aria-labelledby="super-admin-settings-title" className="space-y-4">
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">YUVATHA</p>
              <h2 id="super-admin-settings-title" className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Platform settings</h2>
              <p className="mt-1 text-sm text-muted">Manage platform areas and review settings that need server configuration.</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-forest-100 bg-white p-1" aria-label="Language">
              <button type="button" onClick={() => i18n.changeLanguage('en')} aria-pressed={i18n.language === 'en'} className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${i18n.language === 'en' ? 'bg-forest-700 text-white' : 'text-forest-800 hover:bg-forest-50'}`}>English</button>
              <button type="button" onClick={() => i18n.changeLanguage('te')} aria-pressed={i18n.language === 'te'} className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${i18n.language === 'te' ? 'bg-forest-700 text-white' : 'text-forest-800 hover:bg-forest-50'}`}>తెలుగు</button>
            </div>
          </header>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card id="general-settings">
              <h3 className="flex items-center gap-2 font-bold text-ink"><Settings2 className="h-4 w-4 text-forest-700" aria-hidden="true" />General Settings</h3>
              <dl className="mt-4 divide-y divide-slate-100 text-sm">
                <div className="flex justify-between gap-4 py-3"><dt className="text-muted">Project name</dt><dd className="font-semibold text-ink">YUVATHA</dd></div>
                <div className="flex justify-between gap-4 py-3"><dt className="text-muted">Government department, logo & branding</dt><dd className="text-right font-semibold text-slate-600">Server configuration required</dd></div>
                <div className="flex justify-between gap-4 py-3"><dt className="text-muted">Date, time & timezone</dt><dd className="text-right font-semibold text-ink">{Intl.DateTimeFormat().resolvedOptions().timeZone}</dd></div>
              </dl>
            </Card>

            <SettingsCard id="user-role-settings" title="User & Role Settings" description="Create and review Super Admin accounts. New accounts must set up two-factor authentication." links={[
              { label: 'Manage Super Admin accounts', to: '/super-admin/admins', ready: true },
            ]} pending="Password reset and login permissions require backend support." />

            <SettingsCard id="dashboard-settings" title="Dashboard Settings" description="State, ITDA and student dashboards are available in this app." links={[
              { label: 'State reports', to: '/super-admin/reports', ready: true },
              { label: 'ITDA reports', to: '/super-admin/reports', ready: true },
              { label: 'Student dashboard', to: '/student/login', ready: true },
            ]} pending="Global module enablement and visibility controls require a server setting." />

            <SettingsCard id="notification-settings" title="Notification Settings" description="Review and manage application notifications." links={[
              { label: 'Notification management', to: '/super-admin/notifications', ready: true },
            ]} pending="Automatic scheme alerts, registration alerts and email/SMS gateways need backend integration." />

            <SettingsCard id="security-settings" title="Security Settings" description="Admin access events are available for review." links={[
              { label: 'Admin access logs', to: '/super-admin/audit', ready: true },
            ]} pending="Two-factor authentication, password policy, login limits and session timeout require backend configuration." />

            <SettingsCard id="backup-settings" title="Backup & Data Settings" description="Export platform reports from the existing reports page." links={[
              { label: 'Export reports', to: '/super-admin/reports', ready: true },
            ]} pending="Database backup, authorized restore and retention policies require server and database support." />

            <SettingsCard id="system-settings" title="System Settings" description={`Dashboard data connection is ${query.isError ? 'unavailable' : 'active'}.`} links={[
              { label: 'System activity & logs', to: '/super-admin/audit', ready: true },
            ]} pending="Maintenance mode, API configuration and database status controls require backend operations support." />
          </div>
        </section>
      )}

      <section aria-label={t('admin.keyMetrics')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ key, value, icon: Icon }) => (
          <Card key={key} className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest-50 text-forest-700"><Icon className="h-6 w-6" aria-hidden="true" /></span>
            <div><p className="text-sm font-medium text-muted">{t(`admin.metrics.${key}`)}</p><p className="mt-1 text-2xl font-extrabold text-ink">{Number(value).toLocaleString()}</p></div>
          </Card>
        ))}
      </section>

      <section aria-label={t('admin.quickActions.title')} className="grid gap-3 sm:grid-cols-3">
        <Link to={`${adminBase}/youth`} className="group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
          <Card className="flex min-h-24 items-center justify-between gap-3 transition group-hover:-translate-y-0.5 group-hover:border-forest-300">
            <span className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-forest-50 text-forest-700"><UsersRound className="h-5 w-5" aria-hidden="true" /></span><span><span className="block font-bold text-ink">{t('admin.quickActions.youth')}</span><span className="mt-1 block text-xs text-muted">{t('admin.quickActions.youthDescription')}</span></span></span>
            <ArrowRight className="h-4 w-4 shrink-0 text-forest-700" aria-hidden="true" />
          </Card>
        </Link>
        <Link to={`${adminBase}/applications`} className="group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
          <Card className="flex min-h-24 items-center justify-between gap-3 transition group-hover:-translate-y-0.5 group-hover:border-forest-300">
            <span className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-saffron-100 text-saffron-700"><ClipboardList className="h-5 w-5" aria-hidden="true" /></span><span><span className="block font-bold text-ink">{t('admin.quickActions.applications')}</span><span className="mt-1 block text-xs text-muted">{t('admin.quickActions.applicationsDescription')}</span></span></span>
            <ArrowRight className="h-4 w-4 shrink-0 text-forest-700" aria-hidden="true" />
          </Card>
        </Link>
        <Link to={`${adminBase}/manage`} className="group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
          <Card className="flex min-h-24 items-center justify-between gap-3 transition group-hover:-translate-y-0.5 group-hover:border-forest-300">
            <span className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-slate-700"><Bell className="h-5 w-5" aria-hidden="true" /></span><span><span className="block font-bold text-ink">{t('admin.quickActions.manage')}</span><span className="mt-1 block text-xs text-muted">{t('admin.quickActions.manageDescription')}</span></span></span>
            <ArrowRight className="h-4 w-4 shrink-0 text-forest-700" aria-hidden="true" />
          </Card>
        </Link>
      </section>

      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-ink">
            {t(isItdaAdmin ? 'admin.itdaDashboard.recentActivity' : 'admin.recentApplications')}
          </h2>
          <Link to="/admin/applications" className="min-h-11 inline-flex items-center text-sm font-bold text-forest-700">{t('notifications.viewAll')}</Link>
        </div>
        {applicationsQuery.isLoading ? <div className="space-y-2">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-14" />)}</div> : applicationsQuery.isError ? <p role="alert" className="text-sm text-red-700">{applicationsQuery.error?.userMessage || t('errors.network')}</p> : (
          <div className="divide-y divide-slate-100">
            {(applicationsQuery.data?.items || []).map((application) => (
              <div key={application.id} className="grid min-h-14 gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">
                    {application.youthName || application.student?.name || '—'}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {application.applicationNo || application.id} ·{' '}
                    {application.opportunityTitle || application.scheme?.title || '—'}
                  </p>
                  {isItdaAdmin && (
                    <p className="mt-1 text-xs text-muted">
                      {formatActivityDate(application.updatedAt, i18n.language)}
                    </p>
                  )}
                </div>
                <Badge
                  variant={
                    ['itda_verified', 'state_approved'].includes(application.status)
                      ? 'success'
                      : ['itda_rejected', 'state_rejected'].includes(application.status)
                        ? 'danger'
                        : 'outline'
                  }
                >
                  {t(`youth.statuses.${application.status}`, {
                    defaultValue: application.status,
                  })}
                </Badge>
              </div>
            ))}
            {isItdaAdmin && !applicationsQuery.data?.items?.length && (
              <p className="py-6 text-sm text-muted">{t('admin.itdaDashboard.noActivity')}</p>
            )}
          </div>
        )}
      </Card>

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

function SettingsCard({ id, title, description, links, pending }) {
  return (
    <Card id={id}>
      <h3 className="font-bold text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {links.map((link) => (
          <Link key={link.label} to={link.to} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-forest-200 px-3 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
            {link.label}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ))}
      </div>
      <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">{pending}</p>
    </Card>
  )
}
