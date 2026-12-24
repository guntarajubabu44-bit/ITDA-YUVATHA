import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Upload } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Button, Card, ErrorState, Skeleton } from '../../components/ui'
import { fetchScheme, fetchStudentProfile, submitSchemeApplication } from './api'
import { getSchemeEligibility } from './eligibility'

const maxFileSize = 2 * 1024 * 1024

function isAllowedDocument(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  return (
    (file.type === 'application/pdf' && extension === 'pdf') ||
    (file.type === 'image/jpeg' && ['jpg', 'jpeg'].includes(extension))
  )
}

export default function SchemeApplyPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const [files, setFiles] = useState({})
  const [fileErrors, setFileErrors] = useState({})
  const [step, setStep] = useState('upload')
  const [application, setApplication] = useState(null)

  useEffect(() => {
    setFiles({})
    setFileErrors({})
    setStep('upload')
    setApplication(null)
  }, [id])
  const schemeQuery = useQuery({ queryKey: ['scheme', id], queryFn: () => fetchScheme(id) })
  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
    enabled: Boolean(user),
  })
  const submitMutation = useMutation({
    mutationFn: (documents) => submitSchemeApplication(id, documents),
    onSuccess: (result) => {
      setApplication(result)
      queryClient.invalidateQueries({ queryKey: ['student', 'applications'] })
    },
  })

  if (!user) {
    return (
      <Navigate
        to="/student/login"
        replace
        state={{ from: { pathname: `/schemes/${id}/apply` } }}
      />
    )
  }

  if (schemeQuery.isLoading || profileQuery.isLoading) {
    return (
      <div
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.loading')}
      >
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    )
  }
  if (schemeQuery.isError || profileQuery.isError) {
    const error = schemeQuery.error || profileQuery.error
    return (
      <div className="container-page py-10">
        <ErrorState
          title={t('errors.genericTitle')}
          onRetry={() => {
            schemeQuery.refetch()
            profileQuery.refetch()
          }}
        >
          {error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  const scheme = schemeQuery.data
  const profile = profileQuery.data
  const eligibility = getSchemeEligibility(profile, scheme)
  const requiredDocuments = scheme.requiredDocuments || []
  const selectedDocuments = requiredDocuments
    .filter((type) => files[type])
    .map((type) => ({ type, file: files[type] }))
  const allDocumentsSelected = requiredDocuments.every((type) => files[type])

  if (application) {
    return (
      <div className="container-page max-w-3xl py-10 sm:py-14">
        <Card className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-forest-700" aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-extrabold text-ink">
            {t('schemes.applicationSuccess')}
          </h1>
          <p className="mt-2 text-muted">
            {t('schemes.applicationSuccessBody', { title: scheme.title })}
          </p>
          <p className="mt-4 rounded-xl bg-slate-50 p-4 font-bold text-ink">
            {t('schemes.applicationNumber')}: {application.applicationNo}
          </p>
          <Link
            to={`/student/applications/${encodeURIComponent(application.id)}`}
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-xl bg-forest-600 px-5 font-bold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            {t('schemes.trackApplication')}
          </Link>
        </Card>
      </div>
    )
  }

  if (!eligibility.eligible) {
    return (
      <div className="container-page max-w-3xl py-10">
        <Card>
          <h1 className="text-2xl font-extrabold text-ink">{t('schemes.cannotApply')}</h1>
          <p className="mt-2 leading-7 text-muted">
            {t(
              eligibility.reasons.some((reason) => reason.key === 'profile')
                ? 'schemes.completeProfilePrompt'
                : 'schemes.notEligibleMessage',
            )}
          </p>
          <Link
            to="/profile"
            className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-forest-600 px-5 font-bold text-white hover:bg-forest-700"
          >
            {t('schemes.completeProfileLink')}
          </Link>
        </Card>
      </div>
    )
  }

  const chooseFile = (type, file) => {
    setFileErrors((current) => ({ ...current, [type]: '' }))
    if (!file) {
      setFiles((current) => {
        const next = { ...current }
        delete next[type]
        return next
      })
      return
    }
    if (!isAllowedDocument(file)) {
      setFileErrors((current) => ({ ...current, [type]: t('schemes.invalidFileType') }))
      return
    }
    if (file.size > maxFileSize) {
      setFileErrors((current) => ({ ...current, [type]: t('schemes.fileTooLarge') }))
      return
    }
    setFiles((current) => ({ ...current, [type]: file }))
  }

  const review = () => {
    const invalid = requiredDocuments.some((type) => !files[type] || fileErrors[type])
    if (!invalid) setStep('review')
  }

  const submit = () => {
    submitMutation.mutate(selectedDocuments)
  }

  return (
    <div className="container-page max-w-3xl space-y-5 py-8 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('schemes.applicationForm')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">{scheme.title}</h1>
        <p className="mt-2 leading-7 text-muted">
          {step === 'upload' ? t('schemes.uploadInstructions') : t('schemes.reviewInstructions')}
        </p>
      </header>

      <ol className="grid grid-cols-2 gap-2 text-sm" aria-label={t('schemes.applicationSteps')}>
        {['upload', 'review'].map((value, index) => (
          <li
            key={value}
            aria-current={step === value ? 'step' : undefined}
            className={`rounded-xl px-3 py-3 font-semibold ${
              step === value ? 'bg-forest-700 text-white' : 'bg-forest-50 text-forest-800'
            }`}
          >
            {index + 1}. {t(`schemes.steps.${value}`)}
          </li>
        ))}
      </ol>

      <Card>
        {step === 'upload' ? (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-ink">{t('schemes.requiredDocuments')}</h2>
            {requiredDocuments.length ? (
              requiredDocuments.map((type) => (
                <div key={type}>
                  <label
                    htmlFor={`scheme-document-${requiredDocuments.indexOf(type)}`}
                    className="block text-sm font-semibold text-ink"
                  >
                    {t('schemes.documentType')}: {type}
                  </label>
                  <label className="mt-2 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-forest-300 bg-forest-50/50 px-4 py-3 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-within:ring-2 focus-within:ring-forest-600">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                    {files[type]?.name || t('schemes.chooseFile')}
                    <input
                      id={`scheme-document-${requiredDocuments.indexOf(type)}`}
                      className="sr-only"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                      onChange={(event) => chooseFile(type, event.target.files?.[0])}
                    />
                  </label>
                  <p className="mt-1 text-xs text-muted">{t('schemes.fileRequirements')}</p>
                  {fileErrors[type] && (
                    <p role="alert" className="mt-2 text-sm text-red-700">
                      {fileErrors[type]}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p className="text-sm text-muted">{t('schemes.noDocuments')}</p>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-ink">{t('schemes.reviewTitle')}</h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-semibold text-muted">{t('schemes.schemeLabel')}</dt>
                <dd className="mt-1 font-bold text-ink">{scheme.title}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-muted">{t('schemes.applicant')}</dt>
                <dd className="mt-1 font-bold text-ink">{profile.fullName}</dd>
              </div>
            </dl>
            <div>
              <h3 className="font-semibold text-ink">{t('schemes.documentsToSubmit')}</h3>
              {selectedDocuments.length ? (
                <ul className="mt-2 divide-y divide-slate-100">
                  {selectedDocuments.map(({ type, file }) => (
                    <li key={type} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                      <span className="font-semibold">{type}</span>
                      <span className="text-muted">{file.name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">{t('schemes.noDocumentsRequired')}</p>
              )}
            </div>
          </div>
        )}

        {submitMutation.isError && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {submitMutation.error?.userMessage || t('errors.network')}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row">
          {step === 'upload' ? (
            <Button
              type="button"
              onClick={review}
              disabled={!allDocumentsSelected || Object.values(fileErrors).some(Boolean)}
            >
              {t('schemes.reviewApplication')}
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => setStep('upload')}>
                {t('schemes.editDocuments')}
              </Button>
              <Button type="button" loading={submitMutation.isPending} onClick={submit}>
                {t('schemes.submitApplication')}
              </Button>
            </>
          )}
          <Link
            to={`/schemes/${encodeURIComponent(scheme.id)}`}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-200 px-5 text-sm font-semibold text-forest-800 hover:bg-forest-50"
          >
            {t('styleguide.cancel')}
          </Link>
        </div>
      </Card>
    </div>
  )
}
