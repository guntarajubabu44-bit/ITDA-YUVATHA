import { useState } from 'react'
import { ArrowLeft, CalendarDays, CheckCircle2, Download, MapPin, Users } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { applyToOpportunity, downloadOpportunityAttachment, fetchStudentOpportunity } from './api'

const listPaths = { job: '/jobs', training: '/trainings', exam: '/exams', job_fair: '/job-fairs', skill: '/skills', apprenticeship: '/apprenticeships' }

function formatDate(value, language) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}

function formatSize(bytes) {
  if (!Number.isFinite(bytes)) return ''
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

// A job, training, exam or event posted by an ITDA or State office, as a signed-in student sees it.
export default function PostedOpportunityDetail() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const isStudent = ['student', 'youth'].includes(user?.role)
  const [downloadError, setDownloadError] = useState('')
  const query = useQuery({
    queryKey: ['student-opportunity', id],
    queryFn: () => fetchStudentOpportunity(id),
    enabled: isStudent,
  })
  const applyMutation = useMutation({
    mutationFn: () => applyToOpportunity(id),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['student-opportunity', id] })
      queryClient.invalidateQueries({ queryKey: ['student-opportunities'] })
      queryClient.invalidateQueries({ queryKey: ['youth', 'opportunity-applications'] })
    },
  })
  const downloadMutation = useMutation({
    mutationFn: () => downloadOpportunityAttachment(id, query.data?.attachment?.name),
    onMutate: () => setDownloadError(''),
    onError: (error) => setDownloadError(error.userMessage || t('errors.genericBody')),
  })

  if (!isStudent) {
    return (
      <div className="container-page py-12">
        <EmptyState title={t('opportunities.signInTitle')} action={<Link to="/student/login" state={{ from: location }} className="inline-flex min-h-11 items-center rounded-xl bg-forest-600 px-5 text-sm font-bold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">{t('opportunities.signInAction')}</Link>}>
          {t('opportunities.signInBody')}
        </EmptyState>
      </div>
    )
  }
  if (query.isLoading) {
    return <div className="container-page space-y-5 py-10" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-8 w-40" /><Skeleton className="h-12 w-4/5 max-w-2xl" /><Skeleton className="h-64 rounded-3xl" /></div>
  }
  if (query.isError && query.error?.response?.status === 404) {
    return <div className="container-page py-12"><EmptyState title={t('opportunities.notAvailableTitle')}>{t('opportunities.notAvailableBody')}</EmptyState></div>
  }
  if (query.isError) {
    return <div className="container-page py-12"><ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState></div>
  }

  const opportunity = query.data
  const eligibility = opportunity.eligibility || {}
  const application = opportunity.application && opportunity.application.status !== 'withdrawn' ? opportunity.application : null
  const statusVariant = opportunity.status === 'closing' ? 'warning' : opportunity.status === 'closed' ? 'danger' : 'success'
  const applyError = applyMutation.isError ? applyMutation.error?.userMessage || t('errors.genericBody') : ''
  const eligibilityRows = [
    (eligibility.ageMin != null || eligibility.ageMax != null) && t('opportunities.requirements.age', { min: eligibility.ageMin ?? '—', max: eligibility.ageMax ?? '—' }),
    eligibility.qualifications?.length > 0 && t('opportunities.requirements.qualification', { list: eligibility.qualifications.map((value) => t(`opportunities.qualifications.${value}`, { defaultValue: value })).join(', ') }),
    eligibility.itdas?.length > 0 && t('opportunities.requirements.itda', { list: eligibility.itdas.map((itda) => itda.name).join(', ') }),
    eligibility.limitedToSelectedAreas && t('opportunities.requirements.areas'),
    eligibility.gender && t('opportunities.requirements.gender', { gender: t(`youth.genders.${eligibility.gender}`, { defaultValue: eligibility.gender }) }),
    eligibility.interests?.length > 0 && t('opportunities.requirements.interests', { list: eligibility.interests.map((value) => t(`categories.${value}`, { defaultValue: value })).join(', ') }),
  ].filter(Boolean)

  return (
    <article className="container-page max-w-5xl py-8 sm:py-12">
      <Link to={listPaths[opportunity.type] || '/opportunities'} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('opportunities.backToList', { type: t(`opportunities.types.${opportunity.type}`) })}
      </Link>

      <Card className="mt-4 p-5 sm:p-8">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{t(`opportunities.types.${opportunity.type}`, { defaultValue: opportunity.type })}</Badge>
          <Badge variant={statusVariant}>{t(`opportunities.statuses.${opportunity.status}`)}</Badge>
        </div>
        <h1 className="mt-5 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">{opportunity.title}</h1>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {opportunity.itdaName && <p className="flex min-h-11 items-center gap-3 text-sm text-muted"><MapPin className="h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />{opportunity.itdaName}</p>}
          {opportunity.deadline && <p className="flex min-h-11 items-center gap-3 text-sm text-muted"><CalendarDays className="h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />{t('opportunities.deadline')}: {formatDate(opportunity.deadline, i18n.language)}</p>}
          {opportunity.seats != null && <p className="flex min-h-11 items-center gap-3 text-sm text-muted"><Users className="h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />{t('opportunities.seats')}: {opportunity.seats}</p>}
        </div>

        <div className="mt-7 border-t border-slate-100 pt-6">
          {application ? (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-forest-200 bg-forest-50 p-4 text-forest-900">
              <CheckCircle2 className="h-5 w-5 text-forest-600" aria-hidden="true" />
              <p className="font-semibold">{t('opportunities.appliedStatus', { status: t(`youth.statuses.${application.status}`, { defaultValue: application.status }) })}</p>
              <p className="text-sm">{t('opportunities.appliedOn', { date: formatDate(application.appliedAt, i18n.language) })}</p>
              <Link to="/applications" className="ml-auto text-sm font-bold text-forest-700 underline-offset-4 hover:underline">{t('youth.myApplications')}</Link>
            </div>
          ) : opportunity.canApply ? (
            <Button size="lg" onClick={() => applyMutation.mutate()} loading={applyMutation.isPending}>{t('opportunities.applyNow')}</Button>
          ) : (
            <p className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-muted">{t('opportunities.applicationsClosed')}</p>
          )}
          {applyError && <p role="alert" className="mt-3 text-sm text-red-700">{applyError}</p>}
        </div>
      </Card>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
        <Card>
          <h2 className="text-xl font-bold text-ink">{t('opportunities.description')}</h2>
          <p className="mt-3 whitespace-pre-line leading-7 text-muted">{opportunity.description || t('data.noData')}</p>
        </Card>
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-bold text-ink">{t('opportunities.eligibility')}</h2>
            {eligibilityRows.length ? (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6 text-muted">{eligibilityRows.map((row) => <li key={row}>{row}</li>)}</ul>
            ) : <p className="mt-3 text-sm text-muted">{t('opportunities.requirements.none')}</p>}
            <p className="mt-3 text-xs text-forest-700">{t('opportunities.requirements.matched')}</p>
          </Card>
          <Card>
            <h2 className="text-lg font-bold text-ink">{t('opportunities.dates')}</h2>
            <dl className="mt-3 space-y-3 text-sm">
              {opportunity.startDate && <div><dt className="font-semibold text-ink">{t('opportunities.startDate')}</dt><dd className="mt-1 text-muted">{formatDate(opportunity.startDate, i18n.language)}</dd></div>}
              {opportunity.endDate && <div><dt className="font-semibold text-ink">{t('opportunities.endDate')}</dt><dd className="mt-1 text-muted">{formatDate(opportunity.endDate, i18n.language)}</dd></div>}
              <div><dt className="font-semibold text-ink">{t('opportunities.deadline')}</dt><dd className="mt-1 text-muted">{formatDate(opportunity.deadline, i18n.language) || t('opportunities.noDeadline')}</dd></div>
            </dl>
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <h2 className="text-xl font-bold text-ink">{t('opportunities.documents')}</h2>
        {opportunity.attachment ? (
          <div className="mt-3">
            <Button variant="outline" onClick={() => downloadMutation.mutate()} loading={downloadMutation.isPending}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('opportunities.downloadAttachment', { name: opportunity.attachment.name })}
              {opportunity.attachment.size ? <span className="text-xs font-normal text-muted">({formatSize(opportunity.attachment.size)})</span> : null}
            </Button>
            {downloadError && <p role="alert" className="mt-2 text-sm text-red-700">{downloadError}</p>}
          </div>
        ) : <p className="mt-2 text-sm text-muted">{t('opportunities.noDocuments')}</p>}
      </Card>
    </article>
  )
}
