import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CalendarDays, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import OpportunityCard from '../opportunities/OpportunityCard'
import { fetchApplications, fetchYouthDashboard } from './api'
import { fetchSchemes, fetchStudentProfile } from '../schemes/api'
import SchemeCard from '../schemes/SchemeCard'
import { getSchemeEligibility } from '../schemes/eligibility'
import { DashboardHero } from './DashboardOverview'

const summaryColors = {
  applied: 'border-forest-200 bg-forest-50 text-forest-800',
  under_review: 'border-teal-200 bg-teal-50 text-teal-800',
  shortlisted: 'border-saffron-200 bg-saffron-50 text-saffron-900',
  selected: 'border-green-200 bg-green-50 text-green-800',
  rejected: 'border-danger/25 bg-danger/5 text-danger',
}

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

export default function DashboardPage() {
  const { t, i18n } = useTranslation()
  const query = useQuery({ queryKey: ['youth', 'dashboard'], queryFn: fetchYouthDashboard })
  const applicationsQuery = useQuery({
    queryKey: ['youth', 'applications'],
    queryFn: fetchApplications,
  })
  const schemesQuery = useQuery({
    queryKey: ['schemes', 'dashboard'],
    queryFn: fetchSchemes,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  })
  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
  })
  const eligibleSchemes = useMemo(() => {
    if (profileQuery.data?.profileCompletePercent !== 100) return []
    return (schemesQuery.data || [])
      .filter((scheme) => getSchemeEligibility(profileQuery.data, scheme).eligible)
      .slice(0, 3)
  }, [profileQuery.data, schemesQuery.data])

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
  const actionNeededApplications = (applicationsQuery.data?.items || []).filter(
    (application) => application.status === 'more_info_needed',
  )

  return (
    <div className="space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <DashboardHero />

      {dashboard.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}

      {actionNeededApplications.length > 0 && (
        <section
          aria-labelledby="action-needed-title"
          className="overflow-hidden rounded-2xl border border-saffron-300 bg-saffron-50 shadow-sm"
        >
          <div className="flex items-start gap-3 p-4 sm:items-center sm:p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-saffron-700 text-white">
              <TriangleAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="action-needed-title" className="font-extrabold text-saffron-900">
                {t('youth.actionNeeded')}
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-700">
                {t('youth.actionNeededBody', { count: actionNeededApplications.length })}
              </p>
              <ul className="mt-3 space-y-2">
                {actionNeededApplications.map((application) => (
                  <li key={application.id}>
                    <Link
                      to={`/applications/${encodeURIComponent(application.id)}`}
                      className="inline-flex min-h-10 items-center gap-2 rounded-lg font-bold text-saffron-900 underline decoration-saffron-500 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-700"
                    >
                      {application.title ||
                        application.scheme?.title ||
                        application.opportunityTitle ||
                        t('youth.myApplications')}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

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
              <div
                key={status}
                className={`rounded-2xl border p-3 text-center ${summaryColors[status]}`}
              >
                <p className="text-2xl font-extrabold">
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

      <section aria-labelledby="dashboard-schemes-title">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 id="dashboard-schemes-title" className="text-2xl font-extrabold text-ink">
              {t('schemes.title')}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted">{t('schemes.description')}</p>
          </div>
          <Link
            to="/schemes"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            {t('schemes.viewAll')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {schemesQuery.isLoading || profileQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-64 rounded-3xl" />
            ))}
          </div>
        ) : schemesQuery.isError ? (
          <ErrorState title={t('errors.genericTitle')} onRetry={() => schemesQuery.refetch()}>
            {schemesQuery.error?.userMessage || t('errors.network')}
          </ErrorState>
        ) : profileQuery.isError ? (
          <ErrorState title={t('errors.genericTitle')} onRetry={() => profileQuery.refetch()}>
            {profileQuery.error?.userMessage || t('errors.network')}
          </ErrorState>
        ) : profileQuery.data?.profileCompletePercent !== 100 ? (
          <Card className="flex flex-col items-start gap-3 border-saffron-200 bg-saffron-50">
            <p className="text-sm leading-6 text-ink">{t('schemes.completeProfilePrompt')}</p>
            <Link
              to="/profile"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-forest-600 px-4 text-sm font-bold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
            >
              {t('schemes.completeProfileLink')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Card>
        ) : eligibleSchemes.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {eligibleSchemes.map((scheme) => (
              <SchemeCard key={scheme.id} scheme={scheme} profile={profileQuery.data} />
            ))}
          </div>
        ) : (
          <EmptyState title={t('schemes.emptyTitle')}>{t('schemes.emptyBody')}</EmptyState>
        )}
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
      </section>
    </div>
  )
}
