import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Upload } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, ErrorState, Modal, Skeleton } from '../../components/ui'
import { submitApplication } from './api'
import { fetchOpportunity, fetchOpportunityEligibility } from '../opportunities/api'

const maxFileSize = 5 * 1024 * 1024
const acceptedFileTypes = ['application/pdf', 'image/jpeg', 'image/png']

export default function ApplyPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [documents, setDocuments] = useState({})
  const [fileError, setFileError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [application, setApplication] = useState(null)
  const opportunityQuery = useQuery({ queryKey: ['opportunity', id], queryFn: () => fetchOpportunity(id) })
  const eligibilityQuery = useQuery({ queryKey: ['opportunity-eligibility', id], queryFn: () => fetchOpportunityEligibility(id), enabled: Boolean(id) })
  const submitMutation = useMutation({
    mutationFn: submitApplication,
    onSuccess: (result) => {
      setConfirmOpen(false)
      setApplication(result)
      queryClient.invalidateQueries({ queryKey: ['youth', 'applications'] })
      queryClient.invalidateQueries({ queryKey: ['youth', 'dashboard'] })
    },
  })

  const eligibility = eligibilityQuery.data

  const onDocumentSelected = (type, event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!acceptedFileTypes.includes(file.type)) {
      setFileError(t('youth.invalidFileType'))
      setDocuments((current) => ({ ...current, [type]: null }))
      event.target.value = ''
      return
    }
    if (file.size > maxFileSize) {
      setFileError(t('youth.fileTooLarge'))
      setDocuments((current) => ({ ...current, [type]: null }))
      event.target.value = ''
      return
    }
    setFileError('')
    setDocuments((current) => ({ ...current, [type]: file }))
  }

  const requiredDocuments = opportunityQuery.data?.requiredDocuments || []
  const selectedDocuments = Object.entries(documents)
    .filter(([, file]) => file)
    .map(([type, file]) => ({ type, file }))
  const missingRequiredDocuments = requiredDocuments.some((type) => !documents[type])

  const confirmApplication = () => {
    submitMutation.mutate({
      opportunityId: id,
      documents: selectedDocuments,
      answers: {},
    })
  }

  if (opportunityQuery.isLoading || eligibilityQuery.isLoading) {
    return <div className="container-page space-y-4 py-10" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-10 w-2/3" /><Skeleton className="h-72 rounded-3xl" /></div>
  }
  if (opportunityQuery.isError || eligibilityQuery.isError) {
    const error = opportunityQuery.error || eligibilityQuery.error
    return <div className="container-page py-10"><ErrorState title={t('errors.genericTitle')} onRetry={() => { opportunityQuery.refetch(); eligibilityQuery.refetch() }}>{error?.userMessage || t('errors.network')}</ErrorState></div>
  }

  const opportunity = opportunityQuery.data
  const reasons = (eligibility?.checks || []).filter((check) => !check.passed)

  if (application) {
    return (
      <div className="container-page max-w-3xl py-10 sm:py-14">
        <Card className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-forest-100 text-forest-700"><CheckCircle2 className="h-8 w-8" aria-hidden="true" /></span>
          <h1 className="mt-5 text-2xl font-extrabold text-ink sm:text-3xl">{t('youth.applicationSuccessTitle')}</h1>
          <p className="mt-3 leading-7 text-muted">{t('youth.applicationSuccessBody', { title: opportunity.title })}</p>
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-ink">{t('youth.referenceNumber')}: {application.id}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={`/applications/${encodeURIComponent(application.id)}`} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-forest-600 px-5 font-semibold text-white hover:bg-forest-700">{t('youth.viewApplication')}</Link>
            <Link to="/dashboard" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-200 px-5 font-semibold text-forest-800 hover:bg-forest-50">{t('nav.dashboard')}</Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="container-page max-w-3xl space-y-5 py-8 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('youth.applicationForm')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-normal text-ink">{opportunity.title}</h1>
        <p className="mt-2 text-muted">{t('youth.applyDescription')}</p>
      </header>

      {opportunity.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">{t('data.sampleNotice')}</p>}

      <Card>
        <h2 className="text-xl font-bold text-ink">{t('youth.eligibilityCheck')}</h2>
        {eligibility?.verdict === 'eligible' ? (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-forest-200 bg-forest-50 p-4 text-forest-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="text-sm leading-6">{t('youth.eligibleApply')}</p>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4">
            <p className="font-semibold text-red-900">{t('youth.notEligibleApply')}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-red-800">
<<<<<<< Updated upstream
              {reasons.map((reason, index) => (
                <li key={`${reason.key}-${index}`}>
                  {reason.key === 'age' && t('youth.reasonAge', { min: reason.min, max: reason.max })}
                  {reason.key === 'qualification' && t('youth.reasonQualification', { qualification: t(`opportunities.qualifications.${reason.required}`, { defaultValue: reason.required }) })}
                  {reason.key === 'itda' && t('youth.reasonItda')}
                  {reason.key === 'closed' && t('youth.reasonClosed')}
                </li>
              ))}
=======
              {reasons.map((reason) => <li key={reason.key}>{t(reason.messageKey, { min: reason.requiredValue?.min, max: reason.requiredValue?.max })} <Link to={`/profile#${reason.key === 'qualification' ? 'qualification' : reason.key === 'age' ? 'dateOfBirth' : reason.key}`} className="font-bold underline">Review profile</Link></li>)}
>>>>>>> Stashed changes
            </ul>
          </div>
        )}
        {opportunity.isDemo && <p className="mt-3 text-xs leading-5 text-muted">{t('youth.eligibilityDisclaimer')}</p>}
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-ink">{t('youth.applicationDocuments')}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">{t('youth.applicationDocumentsHint')}</p>
        {requiredDocuments.length ? (
          <div className="mt-4 space-y-3">
            {requiredDocuments.map((type) => (
              <label key={type} className="block rounded-xl border border-slate-200 p-3">
                <span className="text-sm font-semibold text-ink">{type}</span>
                <span className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-forest-800">
                  <Upload className="h-5 w-5" aria-hidden="true" />{documents[type]?.name || t('youth.chooseFiles')}
                  <input type="file" className="sr-only" accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => onDocumentSelected(type, event)} aria-label={`${t('youth.chooseFiles')}: ${type}`} />
                </span>
              </label>
            ))}
          </div>
        ) : <p className="mt-4 text-sm text-muted">{t('youth.noDocumentsRequired')}</p>}
        {fileError && <p role="alert" className="mt-2 text-sm text-red-700">{fileError}</p>}
        {selectedDocuments.length > 0 && <p className="mt-3 text-sm font-semibold text-ink">{t('youth.filesSelected', { count: selectedDocuments.length })}</p>}
        <p className="mt-3 text-xs leading-5 text-muted">{t('youth.uploadPrivacy')}</p>
      </Card>

      {submitMutation.isError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{submitMutation.error?.userMessage || t('errors.network')}</p>}

      <div className="flex flex-col gap-3 sm:flex-row">
<<<<<<< Updated upstream
        <Button type="button" disabled={!eligibility?.eligible || Boolean(fileError) || missingRequiredDocuments} onClick={() => setConfirmOpen(true)}>{t('youth.reviewAndSubmit')}</Button>
=======
        <Button type="button" disabled={eligibility?.verdict !== 'eligible' || Boolean(fileError) || submitMutation.isPending} onClick={() => setConfirmOpen(true)}>{t('youth.reviewAndSubmit')}</Button>
>>>>>>> Stashed changes
        <Link to={`/opportunities/${encodeURIComponent(id)}`} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-200 px-5 font-semibold text-forest-800 hover:bg-forest-50">{t('youth.backToOpportunity')}</Link>
      </div>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title={t('youth.confirmApplicationTitle')} footer={<>
        <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>{t('styleguide.cancel')}</Button>
        <Button type="button" loading={submitMutation.isPending} onClick={confirmApplication}>{t('youth.confirmSubmit')}</Button>
      </>}>
        <p className="leading-7">{t('youth.confirmApplicationBody', { title: opportunity.title })}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="success">{t('youth.eligible')}</Badge>
          <Badge variant="outline">{t('youth.filesSelected', { count: selectedDocuments.length })}</Badge>
        </div>
      </Modal>
    </div>
  )
}
