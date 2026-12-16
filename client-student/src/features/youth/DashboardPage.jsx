import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  CircleUserRound,
  Clock3,
  FileCheck2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import OpportunityCard from '../opportunities/OpportunityCard'
import { fetchApplications, fetchYouthDashboard } from './api'
import EligibilityChecker from './EligibilityChecker'

function DashboardLoading() {
  const { t } = useTranslation()
  return (
    <div
      className="container-page space-y-5 py-10"
      role="status"
      aria-label={t('styleguide.skeleton')}
    >
      <Skeleton className="h-10 w-2/3 max-w-lg" />
      <Skeleton className="h-36 rounded-3xl" />
      <div className="grid gap-5 lg:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-56 rounded-3xl" />
        ))}
      </div>
    </div>
  )
}

function formatDate(value, language) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
      }).format(date)
}

function applicationStatusVariant(status) {
  if (['selected', 'shortlisted', 'state_approved'].includes(status)) return 'success'
  if (['under_review', 'itda_verified'].includes(status)) return 'warning'
  if (['rejected', 'state_rejected', 'itda_rejected'].includes(status)) return 'danger'
  return 'outline'
}

export default function DashboardPage() {
  const { t, i18n } = useTranslation()
  const query = useQuery({ queryKey: ['youth', 'dashboard'], queryFn: fetchYouthDashboard })
  const applicationsQuery = useQuery({ queryKey: ['youth', 'applications'], queryFn: fetchApplications })

  if (query.isLoading) return <DashboardLoading />
  if (query.isError) {
    return (
      <div className="container-page py-10">
        <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
          {query.error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  const dashboard = query.data
  const summaryKeys = ['applied', 'under_review', 'shortlisted', 'selected', 'rejected']

  return (
    <div className="container-page space-y-7 py-8 sm:py-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
            {t('app.name')}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {t('youth.dashboardTitle')}
          </h1>
          <p className="mt-3 leading-7 text-muted">{t('youth.dashboardDescription')}</p>
        </div>
        {dashboard.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
      </header>

      {dashboard.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}

      <section
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        aria-label={t('youth.quickLinks')}
      >
        <Link
          to="/profile"
          className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        >
          <Card className="flex min-h-28 items-center gap-4 hover:border-forest-300">
            <CircleUserRound className="h-7 w-7 text-forest-700" aria-hidden="true" />
            <span className="font-bold text-ink">
              {t('youth.editProfile')}
              <ArrowRight className="ml-2 inline h-4 w-4" aria-hidden="true" />
            </span>
          </Card>
        </Link>
        <Link
          to="/applications"
          className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        >
          <Card className="flex min-h-28 items-center gap-4 hover:border-forest-300">
            <BriefcaseBusiness className="h-7 w-7 text-forest-700" aria-hidden="true" />
            <span className="font-bold text-ink">
              {t('youth.myApplications')}
              <ArrowRight className="ml-2 inline h-4 w-4" aria-hidden="true" />
            </span>
          </Card>
        </Link>
        <Link
          to="/certificates"
          className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        >
          <Card className="flex min-h-28 items-center gap-4 hover:border-forest-300">
            <FileCheck2 className="h-7 w-7 text-forest-700" aria-hidden="true" />
            <span className="font-bold text-ink">{t('certificates.navTitle')}<ArrowRight className="ml-2 inline h-4 w-4" aria-hidden="true" /></span>
          </Card>
        </Link>
        <Link
          to="/student/applications"
          className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        >
          <Card className="flex min-h-28 items-center gap-4 hover:border-forest-300">
            <FileCheck2 className="h-7 w-7 text-forest-700" aria-hidden="true" />
            <span className="font-bold text-ink">
              {t('schemes.applicationsTitle')}
              <ArrowRight className="ml-2 inline h-4 w-4" aria-hidden="true" />
            </span>
          </Card>
        </Link>
        <Link
          to="/notifications"
          className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        >
          <Card className="flex min-h-28 items-center gap-4 hover:border-forest-300">
            <Bell className="h-7 w-7 text-forest-700" aria-hidden="true" />
            <span className="font-bold text-ink">
              {t('youth.unreadNotifications')}{' '}
              <Badge variant="warning">{dashboard.unreadNotifications}</Badge>
            </span>
          </Card>
        </Link>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-ink">{t('youth.profileCompleteness')}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{t('youth.completenessHint')}</p>
            </div>
            <span className="text-2xl font-extrabold text-forest-700">
              {dashboard.profileCompleteness}%
            </span>
          </div>
          <div
            className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100"
            role="meter"
            aria-valuenow={dashboard.profileCompleteness}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t('youth.profileCompleteness')}
          >
            <div
              className="h-full rounded-full bg-forest-600 transition-all"
              style={{ width: `${dashboard.profileCompleteness}%` }}
            />
          </div>
          <Link
            to="/profile"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            {t('youth.completeProfile')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-ink">{t('youth.applicationSummary')}</h2>
            <Link
              to="/applications"
              className="min-h-11 rounded-lg px-2 py-3 text-sm font-bold text-forest-700 hover:bg-forest-50"
            >
              {t('youth.viewAll')}
            </Link>
          </div>
          <p className="mt-1 text-sm text-muted">
            {t('youth.totalApplications', { count: dashboard.applicationSummary.total || 0 })}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {summaryKeys.map((status) => (
              <div key={status} className="rounded-2xl bg-slate-50 p-3 text-center">
                <p className="text-2xl font-extrabold text-ink">
                  {dashboard.applicationSummary[status] || 0}
                </p>
                <p className="mt-1 text-xs font-semibold leading-5 text-muted">
                  {t(`youth.statuses.${status}`)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section aria-labelledby="application-tracking-title">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Clock3 className="h-5 w-5 text-forest-700" aria-hidden="true" />
                <h2 id="application-tracking-title" className="text-xl font-bold text-ink">
                  Application status &amp; tracking
                </h2>
              </div>
              <p className="mt-1 text-sm text-muted">Check your latest application status and open its progress timeline.</p>
            </div>
            <Link to="/applications" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-bold text-forest-700 hover:bg-forest-50">
              {t('youth.viewAll')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {applicationsQuery.isLoading ? (
            <div className="mt-5 space-y-3" role="status" aria-label={t('styleguide.skeleton')}>
              {[0, 1, 2].map((item) => <Skeleton key={item} className="h-20 rounded-2xl" />)}
            </div>
          ) : applicationsQuery.isError ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p>{applicationsQuery.error?.userMessage || t('errors.network')}</p>
              <button type="button" className="mt-2 font-bold underline" onClick={() => applicationsQuery.refetch()}>
                {t('styleguide.retry')}
              </button>
            </div>
          ) : (applicationsQuery.data?.items || []).length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {applicationsQuery.data.items.slice(0, 5).map((application) => {
                const status = String(application.status || 'applied')
                const reference = application.applicationNo || application.id
                return (
                  <li key={application.id || reference} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={applicationStatusVariant(status)}>
                          {t(`youth.statuses.${status}`, { defaultValue: status.replaceAll('_', ' ') })}
                        </Badge>
                        {reference && <span className="text-xs text-muted">{t('youth.referenceNumber')}: {reference}</span>}
                      </div>
                      <p className="mt-2 truncate font-semibold text-ink">{application.title || application.scheme?.title || application.opportunityTitle || t('youth.myApplications')}</p>
                      <p className="mt-1 text-xs text-muted">
                        {t('youth.submittedOn', { date: formatDate(application.submittedAt || application.createdAt, i18n.language) })}
                      </p>
                    </div>
                    <Link to={`/applications/${encodeURIComponent(application.id)}`} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-forest-200 px-4 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
                      Track status<ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="mt-4">
              <EmptyState title={t('youth.noApplications')}>
                <Link to="/opportunities" className="font-bold text-forest-800 underline">Browse opportunities</Link>
              </EmptyState>
            </div>
          )}
        </Card>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-ink">{t('youth.recommendedTitle')}</h2>
            <p className="mt-1 text-sm leading-6 text-muted">{t('youth.recommendedDescription')}</p>
          </div>
          <Link
            to="/opportunities"
            className="hidden min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-forest-700 hover:bg-forest-50 sm:inline-flex"
          >
            {t('youth.viewAll')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {dashboard.recommendedOpportunities.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {dashboard.recommendedOpportunities.map((opportunity) => (
              <OpportunityCard key={opportunity.id} opportunity={opportunity} />
            ))}
          </div>
        ) : (
          <EmptyState title={t('youth.noRecommendations')}>
            {t('youth.noRecommendationsBody')}
          </EmptyState>
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="flex items-center gap-3">
            <CalendarDays className="h-6 w-6 text-forest-700" aria-hidden="true" />
            <h2 className="text-xl font-bold text-ink">{t('youth.upcomingDeadlines')}</h2>
          </div>
          {dashboard.upcomingDeadlines.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {dashboard.upcomingDeadlines.map((opportunity) => (
                <li key={opportunity.id} className="flex items-center justify-between gap-4 py-3">
                  <Link
                    to={`/opportunities/${opportunity.id}`}
                    className="font-semibold text-forest-800 hover:underline"
                  >
                    {opportunity.title}
                  </Link>
                  <time className="shrink-0 text-sm text-muted" dateTime={opportunity.deadline}>
                    {formatDate(opportunity.deadline, i18n.language)}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted">{t('youth.noDeadlines')}</p>
          )}
        </Card>
        <EligibilityChecker />
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/saved"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-200 px-4 font-semibold text-forest-800 hover:bg-forest-50"
        >
          {t('youth.savedOpportunities')}
        </Link>
        <Link
          to="/resume"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-200 px-4 font-semibold text-forest-800 hover:bg-forest-50"
        >
          {t('youth.resumeBuilder')}
        </Link>
      </div>
    </div>
  )
}
