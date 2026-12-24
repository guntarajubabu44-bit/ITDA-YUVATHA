import { CalendarDays, ChevronRight } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { fetchStudentApplications } from './api'

function formatDate(value, language) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date)
}

function statusVariant(status) {
  if (status === 'state_approved' || status === 'itda_verified') return 'success'
  if (status === 'more_info_needed' || status === 'under_itda_review') return 'warning'
  if (status === 'itda_rejected' || status === 'state_rejected') return 'danger'
  return 'outline'
}

export default function StudentApplicationsPage() {
  const { t, i18n } = useTranslation()
  const query = useQuery({
    queryKey: ['student', 'applications'],
    queryFn: fetchStudentApplications,
  })

  if (query.isLoading) {
    return (
      <div
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.loading')}
      >
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-40 rounded-3xl" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return (
      <div className="container-page py-10">
        <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
          {query.error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  const applications = query.data || []
  return (
    <div className="container-page space-y-6 py-8 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('schemes.applicationsTitle')}
        </h1>
        <p className="mt-3 leading-7 text-muted">{t('schemes.applicationsDescription')}</p>
      </header>

      {applications.length === 0 ? (
        <EmptyState title={t('schemes.noApplicationsTitle')}>
          {t('schemes.noApplicationsBody')}
          <Link
            to="/schemes"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-forest-600 px-4 font-semibold text-white hover:bg-forest-700"
          >
            {t('schemes.viewAll')}
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-4">
          {applications.map((application) => {
            const latest = application.timeline?.[application.timeline.length - 1]
            return (
              <Card
                key={application.id}
                className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={statusVariant(application.status)}>
                      {t(`schemes.${application.status}`, { defaultValue: application.status })}
                    </Badge>
                    <span className="text-xs text-muted">
                      {t('schemes.applicationNumber')}: {application.applicationNo}
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-bold text-ink">
                    {application.scheme?.title || t('schemes.title')}
                  </h2>
                  <p className="mt-2 flex items-center gap-2 text-sm text-muted">
                    <CalendarDays className="h-4 w-4 shrink-0 text-forest-600" aria-hidden="true" />
                    {t('schemes.submittedOn', {
                      date: formatDate(application.submittedAt, i18n.language),
                    })}
                  </p>
                  {latest?.remark && (
                    <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-muted">
                      <span className="font-semibold text-ink">{t('schemes.latestUpdate')}: </span>
                      {latest.remark}
                    </p>
                  )}
                </div>
                <Link
                  to={`/student/applications/${encodeURIComponent(application.id)}`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-forest-200 px-4 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                >
                  {t('schemes.viewApplication')}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
