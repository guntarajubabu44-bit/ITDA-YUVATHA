import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CalendarDays, CheckCircle2, Circle, Clock3, MapPin, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { fetchApplications, withdrawApplication } from './api'
import { fetchOpportunityApplications } from '../opportunities/api'

function formatDate(value, language) {
  const date = new Date(value)
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN'
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function statusVariant(status) {
  if (status === 'selected' || status === 'shortlisted' || status === 'state_approved') return 'success'
  if (status === 'under_review' || status === 'under_itda_review' || status === 'itda_verified' || status === 'more_info_needed') return 'warning'
  if (status === 'rejected' || status === 'state_rejected' || status === 'itda_rejected') return 'danger'
  return 'outline'
}

function StatusIcon({ status }) {
  const Icon = status === 'selected' || status === 'shortlisted' ? CheckCircle2 : status === 'rejected' ? XCircle : status === 'under_review' ? Clock3 : Circle
  return <Icon className="mr-1 inline h-4 w-4" aria-hidden="true" />
}

export default function ApplicationsPage() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [withdrawTarget, setWithdrawTarget] = useState(null)
  const query = useQuery({ queryKey: ['youth', 'applications'], queryFn: fetchApplications })
  // Applications to jobs, trainings, exams and events posted by ITDA and State offices.
  const postedQuery = useQuery({ queryKey: ['youth', 'opportunity-applications'], queryFn: fetchOpportunityApplications })
  const withdrawMutation = useMutation({
    mutationFn: withdrawApplication,
    onSuccess: () => {
      setWithdrawTarget(null)
      queryClient.invalidateQueries({ queryKey: ['youth', 'applications'] })
      queryClient.invalidateQueries({ queryKey: ['youth', 'dashboard'] })
    },
  })

  if (query.isLoading) {
    return <div className="container-page space-y-4 py-10" role="status" aria-label={t('styleguide.skeleton')}>{[0, 1, 2].map((item) => <Skeleton key={item} className="h-48 rounded-3xl" />)}</div>
  }
  if (query.isError) {
    return <div className="container-page py-10"><ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState></div>
  }

  const applications = query.data.items || []
  return (
    <div className="container-page space-y-6 py-8 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('app.name')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-normal text-ink">{t('youth.myApplications')}</h1>
        <p className="mt-3 leading-7 text-muted">{t('youth.applicationsDescription')}</p>
      </header>
      {query.data.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">{t('data.sampleNotice')}</p>}

      {applications.length === 0 ? (
        <EmptyState title={t('youth.noApplications')}>{t('youth.noApplicationsBody')}</EmptyState>
      ) : (
        <div className="grid gap-4">
          {applications.map((application) => (
            <Card key={application.id} className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusVariant(application.status)}><StatusIcon status={application.status}/>{t(`youth.statuses.${application.status}`)}</Badge>
                  {application.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
                </div>
                <h2 className="mt-3 text-lg font-bold text-ink">
                  <Link to={`/applications/${encodeURIComponent(application.id)}`} className="rounded-sm hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">{application.title}</Link>
                </h2>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
                  <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-forest-600" aria-hidden="true" />{application.itdaName || t('data.notAvailable')}</span>
                  <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-forest-600" aria-hidden="true" />{t('youth.submittedOn', { date: formatDate(application.submittedAt, i18n.language) })}</span>
                  <span>{t('youth.referenceNumber')}: {application.applicationNo || application.id}</span>
                </div>
                <ol className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted" aria-label={t('youth.applicationTimeline')}>
                  {(application.timeline || []).slice(-3).map((item, index) => <li key={`${item.status}-${item.date}-${index}`} className="flex items-start gap-1"><StatusIcon status={item.status}/><span>{t(`youth.statuses.${item.status}`, { defaultValue: item.status })}{item.remarks ? ` · ${item.remarks}` : ''}</span></li>)}
                </ol>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/applications/${encodeURIComponent(application.id)}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest-200 px-4 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
                  {t('youth.viewTimeline')}<ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {['applied', 'submitted', 'more_info_needed'].includes(application.status) && (
                  <Button type="button" variant="outline" onClick={() => setWithdrawTarget(application)}>{t('youth.withdraw')}</Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <section aria-labelledby="posted-applications-heading" className="space-y-4 pt-4">
        <h2 id="posted-applications-heading" className="text-xl font-bold text-ink">{t('youth.postedApplicationsTitle')}</h2>
        {postedQuery.isLoading && <Skeleton className="h-28 rounded-3xl" />}
        {postedQuery.isError && <ErrorState title={t('errors.genericTitle')} onRetry={() => postedQuery.refetch()}>{postedQuery.error?.userMessage || t('errors.network')}</ErrorState>}
        {postedQuery.isSuccess && (postedQuery.data.items || []).length === 0 && <p className="text-sm text-muted">{t('youth.noPostedApplications')}</p>}
        {postedQuery.isSuccess && (postedQuery.data.items || []).map((application) => (
          <Card key={application.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={statusVariant(application.status)}>{t(`youth.statuses.${application.status}`, { defaultValue: application.status })}</Badge>
                <Badge variant="outline">{t(`opportunities.types.${application.opportunity.type}`, { defaultValue: application.opportunity.type })}</Badge>
              </div>
              <h3 className="mt-2 font-bold text-ink">
                <Link to={`/opportunities/${encodeURIComponent(application.opportunity.id)}?source=itda`} className="rounded-sm hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">{application.opportunity.title}</Link>
              </h3>
              <p className="mt-1 text-sm text-muted">{t('youth.submittedOn', { date: formatDate(application.appliedAt, i18n.language) })}</p>
            </div>
          </Card>
        ))}
      </section>

      {withdrawMutation.isError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{withdrawMutation.error?.userMessage || t('errors.network')}</p>}
      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        onClose={() => setWithdrawTarget(null)}
        onConfirm={() => withdrawTarget && withdrawMutation.mutate(withdrawTarget.id)}
        title={t('youth.withdrawTitle')}
        confirmLabel={t('youth.confirmWithdraw')}
        loading={withdrawMutation.isPending}
      >
        {t('youth.withdrawBody', { title: withdrawTarget?.title || '' })}
      </ConfirmDialog>
    </div>
  )
}
