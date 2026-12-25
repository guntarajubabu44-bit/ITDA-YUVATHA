import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, ConfirmDialog, ErrorState, Skeleton, Toast } from '../../components/ui'
import { downloadApplicationAcknowledgement, fetchApplication, withdrawApplication } from './api'

function formatDate(value, language) {
  const date = new Date(value)
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN'
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}

function getVariant(status) {
  if (status === 'selected' || status === 'shortlisted' || status === 'state_approved') return 'success'
  if (status === 'under_review' || status === 'under_itda_review' || status === 'itda_verified' || status === 'more_info_needed') return 'warning'
  if (status === 'rejected' || status === 'state_rejected' || status === 'itda_rejected') return 'danger'
  return 'outline'
}

export default function ApplicationDetailPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const query = useQuery({ queryKey: ['youth', 'application', id], queryFn: () => fetchApplication(id) })
  const withdrawMutation = useMutation({
    mutationFn: () => withdrawApplication(id),
    onSuccess: () => {
      setConfirmWithdraw(false)
      queryClient.invalidateQueries({ queryKey: ['youth', 'application', id] })
      queryClient.invalidateQueries({ queryKey: ['youth', 'applications'] })
      queryClient.invalidateQueries({ queryKey: ['youth', 'dashboard'] })
    },
  })
  const acknowledgementMutation = useMutation({
    mutationFn: () => downloadApplicationAcknowledgement(id),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `acknowledgement-${id}.pdf`
      anchor.click()
      URL.revokeObjectURL(url)
    },
  })

  if (query.isLoading) return <div className="container-page space-y-4 py-10" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-2/3" /><Skeleton className="h-80 rounded-3xl" /></div>
  if (query.isError) {
    return <div className="container-page py-10"><ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState></div>
  }

  const application = query.data

  return (
    <div className="container-page space-y-5 py-8 sm:py-12">
      <Link to="/applications" className="no-print inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('youth.myApplications')}
      </Link>

      <Card className="print-document" id="application-acknowledgement">
        {application.isDemo && <p className="mb-4 text-sm font-semibold text-saffron-700">{t('data.sampleNotice')}</p>}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('youth.acknowledgementLabel')}</p>
            <h1 className="mt-2 text-2xl font-extrabold text-ink sm:text-3xl">{application.title}</h1>
          </div>
          <Badge variant={getVariant(application.status)}>{t(`youth.statuses.${application.status}`)}</Badge>
        </div>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div><dt className="text-sm font-semibold text-muted">{t('youth.referenceNumber')}</dt><dd className="mt-1 font-bold text-ink">{application.applicationNo || application.id}</dd></div>
          <div><dt className="text-sm font-semibold text-muted">{t('youth.submittedOnLabel')}</dt><dd className="mt-1 text-ink">{formatDate(application.submittedAt, i18n.language)}</dd></div>
          <div><dt className="text-sm font-semibold text-muted">{t('youth.itdaLabel')}</dt><dd className="mt-1 text-ink">{application.itdaName || t('data.notAvailable')}</dd></div>
          <div><dt className="text-sm font-semibold text-muted">{t('youth.documentsUploaded')}</dt><dd className="mt-1 text-ink">{application.documentsReceived}</dd></div>
        </dl>
        <p className="mt-6 border-t border-slate-100 pt-4 text-sm leading-6 text-muted">{t('youth.acknowledgementNote')}</p>
      </Card>

      <Card className="no-print">
        <h2 className="text-xl font-bold text-ink">{t('youth.applicationTimeline')}</h2>
        <ol className="mt-5 space-y-4">
          {application.timeline.map((item, index) => (
            <li key={`${item.status}-${item.date}`} className="relative flex gap-4">
              {index < application.timeline.length - 1 && <span className="absolute left-[0.55rem] top-6 h-full w-px bg-forest-200" aria-hidden="true" />}
              <span className="mt-1 h-5 w-5 shrink-0 rounded-full border-4 border-forest-100 bg-forest-600" aria-hidden="true" />
              <div className="pb-2">
                <p className="font-semibold text-ink">{t(`youth.statuses.${item.status}`)}</p>
                <time dateTime={item.date} className="mt-1 block text-sm text-muted">{formatDate(item.date, i18n.language)}</time>
                {item.remarks && <p className="mt-1 text-sm leading-6 text-muted">{item.remarks}</p>}
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="no-print flex flex-col gap-3 sm:flex-row">
<<<<<<< Updated upstream
        <Button type="button" variant="outline" onClick={printAcknowledgement}><Printer className="h-4 w-4" aria-hidden="true" />{t('youth.downloadAcknowledgement')}</Button>
        {['applied', 'submitted', 'more_info_needed'].includes(application.status) && <Button type="button" variant="danger" onClick={() => setConfirmWithdraw(true)}>{t('youth.withdraw')}</Button>}
=======
        <Button type="button" variant="outline" loading={acknowledgementMutation.isPending} onClick={() => acknowledgementMutation.mutate()}><Printer className="h-4 w-4" aria-hidden="true" />{t('youth.downloadAcknowledgement')}</Button>
        {application.status === 'applied' && <Button type="button" variant="danger" onClick={() => setConfirmWithdraw(true)}>{t('youth.withdraw')}</Button>}
>>>>>>> Stashed changes
      </div>
      {withdrawMutation.isSuccess && <Toast title={t('youth.withdrawnTitle')}>{t('youth.withdrawnBody')}</Toast>}
      {acknowledgementMutation.isError && <p role="alert" className="text-sm text-red-700">{acknowledgementMutation.error?.userMessage || t('errors.network')}</p>}
      {withdrawMutation.isError && <p role="alert" className="text-sm text-red-700">{withdrawMutation.error?.userMessage || t('errors.network')}</p>}
      <ConfirmDialog
        open={confirmWithdraw}
        onClose={() => setConfirmWithdraw(false)}
        onConfirm={() => withdrawMutation.mutate()}
        title={t('youth.withdrawTitle')}
        confirmLabel={t('youth.confirmWithdraw')}
        loading={withdrawMutation.isPending}
      >
        {t('youth.withdrawBody', { title: application.title })}
      </ConfirmDialog>
    </div>
  )
}
