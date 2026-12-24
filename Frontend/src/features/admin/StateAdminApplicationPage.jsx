import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Button, Card, ErrorState, Select, Skeleton, Textarea } from '../../components/ui'
import { decideStateApplication, fetchStateApplication, fetchStateDocumentFile } from './api'

function formatDate(value, language, withTime = false) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
  }).format(date)
}

function displayText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (!value || typeof value !== 'object') return ''
  return value.name || value.title || value.fullName || ''
}

function statusLabel(status, t) {
  return t(`youth.statuses.${status}`, { defaultValue: status?.replaceAll('_', ' ') || '—' })
}

function Fact({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-ink">{value || '—'}</dd>
    </div>
  )
}

function DocumentAccess({ document }) {
  const { t } = useTranslation()
  const [requested, setRequested] = useState(false)
  const [view, setView] = useState({ blob: null, url: '' })
  const fileQuery = useQuery({
    queryKey: ['state-admin', 'document-file', document._id],
    queryFn: () => fetchStateDocumentFile(document._id),
    enabled: requested,
    retry: false,
  })

  useEffect(() => {
    if (!(fileQuery.data instanceof Blob)) return undefined
    const url = URL.createObjectURL(fileQuery.data)
    setView({ blob: fileQuery.data, url })
    return () => URL.revokeObjectURL(url)
  }, [fileQuery.data])

  if (document.fileUrl) {
    return (
      <a
        href={document.fileUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-forest-800 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500"
      >
        {t('admin.stateReview.detail.viewFile')}
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    )
  }
  if (!document.hasFile) return null
  if (!requested) {
    return (
      <Button variant="outline" size="sm" onClick={() => setRequested(true)}>
        {t('admin.stateReview.detail.viewFile')}
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </Button>
    )
  }
  if (fileQuery.isLoading) {
    return (
      <p role="status" className="text-sm text-muted">
        {t('admin.stateReview.detail.loadingDocument')}
      </p>
    )
  }
  if (fileQuery.isError) {
    return (
      <p role="alert" className="text-sm text-red-700">
        {t('admin.stateReview.detail.documentError')}
      </p>
    )
  }
  if (view.blob !== fileQuery.data || !view.url) return null
  return fileQuery.data.type?.startsWith('image/') ? (
    <img
      src={view.url}
      alt={document.type || t('admin.stateReview.detail.documents')}
      className="mt-3 max-h-80 max-w-full rounded-xl object-contain"
    />
  ) : (
    <iframe
      src={view.url}
      title={document.type || t('admin.stateReview.detail.documents')}
      className="mt-3 h-80 w-full rounded-xl border border-slate-200"
    />
  )
}

export default function StateAdminApplicationPage() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const user = useAuthStore((state) => state.user)
  const isReadOnly = user?.role === 'super_admin'
  const reviewPath = isReadOnly ? '/super-admin/application-review' : '/admin/applications'
  const queryClient = useQueryClient()
  const [decision, setDecision] = useState('')
  const [remark, setRemark] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const applicationQuery = useQuery({
    queryKey: ['state-admin', 'application', id],
    queryFn: () => fetchStateApplication(id),
  })
  const decisionMutation = useMutation({
    mutationFn: (values) => decideStateApplication(id, values),
    onSuccess: async (result) => {
      setSuccess(
        t('admin.stateReview.detail.saved', {
          applicationNo: result.applicationNo,
          decision: statusLabel(result.status, t),
        }),
      )
      setFormError('')
      queryClient.setQueryData(['state-admin', 'application', id], (current) =>
        current
          ? {
              ...current,
              status: result.status,
              decisionAt: result.decisionAt,
              statusHistory: [
                ...(current.statusHistory || []),
                {
                  status: result.status,
                  by: { fullName: user?.name || '', role: user?.role },
                  at: result.decisionAt,
                  remark: result.remark,
                },
              ],
            }
          : current,
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['state-admin', 'application', id] }),
        queryClient.invalidateQueries({ queryKey: ['state-admin', 'applications'] }),
        queryClient.invalidateQueries({ queryKey: ['state-admin', 'review-summary'] }),
      ])
    },
    onError: (error) => {
      setFormError(error.userMessage || t('admin.stateReview.detail.saveError'))
    },
  })
  const application = applicationQuery.data
  const student = application?.studentId
  const profile = application?.studentProfile
  const scheme = application?.schemeId
  const eligibility = scheme?.eligibility

  const submitDecision = async (event) => {
    event.preventDefault()
    setFormError('')
    setSuccess('')
    if (isReadOnly) return
    if (!decision) {
      setFormError(t('admin.stateReview.detail.chooseError'))
      return
    }
    if (decision === 'reject' && !remark.trim()) {
      setFormError(t('admin.stateReview.detail.rejectRemarkError'))
      return
    }
    decisionMutation.mutate({ decision, remark: remark.trim() })
  }

  if (applicationQuery.isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-14 rounded-2xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    )
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="pattern-forest rounded-3xl bg-forest-800 p-5 text-white shadow-card sm:p-7">
        <Link
          to={reviewPath}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl text-sm font-semibold text-white underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('admin.stateReview.detail.back')}
        </Link>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.15em] text-saffron-200">
          {t('admin.stateReview.detail.title')}
        </p>
        <h1 className="mt-1 break-words text-2xl font-extrabold tracking-tight sm:text-3xl">
          {application?.applicationNo || t('admin.stateReview.detail.application')}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-forest-100">
          {t('admin.stateReview.detail.description')}
          {isReadOnly && ` ${t('admin.stateReview.readOnlyNotice')}`}
        </p>
      </header>

      {applicationQuery.isError && (
        <ErrorState title={t('errors.genericTitle')} onRetry={() => applicationQuery.refetch()}>
          {applicationQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      )}

      {application && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
          <div className="space-y-5">
            <Card>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-ink">
                  {t('admin.stateReview.detail.application')}
                </h2>
                <Badge
                  variant={
                    application.status === 'state_approved'
                      ? 'success'
                      : application.status === 'state_rejected'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {statusLabel(application.status, t)}
                </Badge>
              </div>
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <Fact
                  label={t('admin.stateReview.detail.applicationNo')}
                  value={application.applicationNo}
                />
                <Fact label={t('admin.stateReview.detail.scheme')} value={displayText(scheme)} />
                <Fact
                  label={t('admin.stateReview.detail.district')}
                  value={displayText(application.districtId)}
                />
                <Fact
                  label={t('admin.stateReview.detail.itda')}
                  value={displayText(application.itdaId)}
                />
                <Fact
                  label={t('admin.stateReview.detail.submitted')}
                  value={formatDate(application.createdAt, i18n.language, true)}
                />
                <Fact
                  label={t('admin.stateReview.detail.forwardedAt')}
                  value={formatDate(application.forwardedAt, i18n.language, true)}
                />
                <Fact
                  label={t('admin.stateReview.detail.decisionAt')}
                  value={formatDate(application.decisionAt, i18n.language, true)}
                />
                <Fact
                  label={t('admin.stateReview.detail.autoForwarded')}
                  value={
                    application.autoDecided
                      ? t('admin.stateReview.detail.yes')
                      : t('admin.stateReview.detail.no')
                  }
                />
              </dl>
            </Card>

            <Card>
              <h2 className="text-lg font-bold text-ink">
                {t('admin.stateReview.detail.eligibility')}
              </h2>
              {eligibility ? (
                <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Fact
                    label={t('admin.stateReview.detail.ageRange')}
                    value={
                      eligibility.ageRange?.min !== undefined ||
                      eligibility.ageRange?.max !== undefined
                        ? `${eligibility.ageRange?.min ?? '—'}–${eligibility.ageRange?.max ?? '—'}`
                        : t('admin.stateReview.detail.notSpecified')
                    }
                  />
                  <Fact
                    label={t('admin.stateReview.detail.categories')}
                    value={
                      eligibility.categories?.length
                        ? eligibility.categories.join(', ')
                        : t('admin.stateReview.detail.allCategories')
                    }
                  />
                  <Fact
                    label={t('admin.stateReview.detail.educationRequirements')}
                    value={
                      eligibility.education?.length
                        ? eligibility.education.join(', ')
                        : t('admin.stateReview.detail.notSpecified')
                    }
                  />
                  <Fact
                    label={t('admin.stateReview.detail.applicantCategory')}
                    value={profile?.category || t('admin.stateReview.detail.notProvided')}
                  />
                  <Fact
                    label={t('admin.stateReview.detail.applicantEducation')}
                    value={profile?.education || t('admin.stateReview.detail.notProvided')}
                  />
                </dl>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  {t('admin.stateReview.detail.eligibilityUnavailable')}
                </p>
              )}
            </Card>

            <Card>
              <h2 className="text-lg font-bold text-ink">
                {t('admin.stateReview.detail.student')}
              </h2>
              {student ? (
                <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Fact
                    label={t('admin.stateReview.detail.name')}
                    value={student.fullName || student.name}
                  />
                  <Fact label={t('admin.stateReview.detail.mobile')} value={student.mobile} />
                  <Fact label={t('admin.stateReview.detail.email')} value={student.email} />
                  <Fact
                    label={t('admin.stateReview.detail.dateOfBirth')}
                    value={formatDate(profile?.dob || student.dateOfBirth, i18n.language)}
                  />
                  <Fact
                    label={t('admin.stateReview.detail.gender')}
                    value={profile?.gender || student.gender}
                  />
                  <Fact label={t('admin.stateReview.detail.category')} value={profile?.category} />
                  <Fact
                    label={t('admin.stateReview.detail.education')}
                    value={profile?.education || student.qualification}
                  />
                  <Fact
                    label={t('admin.stateReview.detail.mandal')}
                    value={displayText(profile?.mandal) || student.mandal}
                  />
                  <Fact
                    label={t('admin.stateReview.detail.village')}
                    value={displayText(profile?.village) || student.village}
                  />
                  <Fact
                    label={t('admin.stateReview.detail.address')}
                    value={profile?.address || student.address}
                  />
                </dl>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  {t('admin.stateReview.detail.studentUnavailable')}
                </p>
              )}
            </Card>

            <Card>
              <h2 className="text-lg font-bold text-ink">
                {t('admin.stateReview.detail.documents')}
              </h2>
              {application.documents?.length ? (
                <ul className="mt-3 divide-y divide-slate-100">
                  {application.documents.map((document) => (
                    <li
                      key={document._id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-ink">{document.type || 'Document'}</p>
                          <Badge
                            variant={
                              document.verifiedStatus === 'verified'
                                ? 'success'
                                : document.verifiedStatus === 'rejected'
                                  ? 'danger'
                                  : 'warning'
                            }
                          >
                            {t('admin.stateReview.detail.verification')}:{' '}
                            {statusLabel(document.verifiedStatus, t)}
                          </Badge>
                        </div>
                        {document.remark && (
                          <p className="mt-2 text-sm text-muted">{document.remark}</p>
                        )}
                        <DocumentAccess document={document} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  {t('admin.stateReview.detail.noDocuments')}
                </p>
              )}
            </Card>

            <Card>
              <h2 className="text-lg font-bold text-ink">
                {t('admin.stateReview.detail.itdaRemarks')}
              </h2>
              {application.itdaVerificationRemarks?.length ? (
                <ol className="mt-4 space-y-3">
                  {application.itdaVerificationRemarks.map((entry, index) => (
                    <li
                      key={`${entry.at || 'remark'}-${index}`}
                      className="rounded-2xl border border-slate-100 bg-slate-50 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="outline">{statusLabel(entry.status, t)}</Badge>
                        <time className="text-xs text-muted">
                          {formatDate(entry.at, i18n.language, true)}
                        </time>
                      </div>
                      {entry.remark && <p className="mt-3 text-sm text-ink">{entry.remark}</p>}
                      <p className="mt-2 text-xs text-muted">
                        {entry.by?.name || t('admin.roles.itda_admin')}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-muted">{t('admin.stateReview.detail.noRemarks')}</p>
              )}
            </Card>

            <Card>
              <h2 className="text-lg font-bold text-ink">
                {t('admin.stateReview.detail.history')}
              </h2>
              {application.statusHistory?.length ? (
                <ol className="mt-4 space-y-4 border-l-2 border-forest-100 pl-5">
                  {[...application.statusHistory].reverse().map((entry, index) => (
                    <li key={`${entry.status}-${entry.at || index}`} className="relative">
                      <span
                        className="absolute -left-[1.65rem] top-1.5 h-3 w-3 rounded-full bg-saffron-500 ring-4 ring-white"
                        aria-hidden="true"
                      />
                      <p className="font-semibold text-ink">{statusLabel(entry.status, t)}</p>
                      <p className="mt-1 text-xs text-muted">
                        {formatDate(entry.at, i18n.language, true)}
                        {(entry.by?.fullName || entry.by?.name) &&
                          ` · ${entry.by.fullName || entry.by.name}`}
                      </p>
                      {entry.remark && (
                        <p className="mt-2 whitespace-pre-wrap text-sm text-muted">
                          {entry.remark}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-muted">{t('admin.stateReview.detail.noHistory')}</p>
              )}
            </Card>
          </div>

          <Card className="border-2 border-saffron-200">
            <h2 className="text-lg font-bold text-ink">
              {isReadOnly
                ? t('admin.stateReview.detail.decisionRecord')
                : t('admin.stateReview.detail.decisionPanel')}
            </h2>
            <p className="mt-2 text-sm text-muted">
              {t('admin.stateReview.detail.currentStatus')}:{' '}
              <span className="font-semibold text-ink">{statusLabel(application.status, t)}</span>
            </p>
            {success && (
              <p
                role="status"
                className="mt-4 rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-900"
              >
                {success}
              </p>
            )}
            {formError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                {formError}
              </p>
            )}
            {isReadOnly ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-muted">
                {t('admin.stateReview.detail.readOnlyMessage')}
              </p>
            ) : application.status === 'itda_verified' ? (
              <form
                className="mt-4 space-y-4"
                onSubmit={submitDecision}
                aria-label={t('admin.stateReview.detail.decisionPanel')}
              >
                <Select
                  label={t('admin.stateReview.detail.decision')}
                  value={decision}
                  onChange={(event) => setDecision(event.target.value)}
                  placeholder={t('admin.stateReview.detail.chooseDecision')}
                  options={[
                    { value: 'approve', label: t('admin.stateReview.detail.approve') },
                    { value: 'reject', label: t('admin.stateReview.detail.reject') },
                  ]}
                />
                <Textarea
                  label={
                    decision === 'reject'
                      ? t('admin.stateReview.detail.remarkRequired')
                      : t('admin.stateReview.detail.remarkOptional')
                  }
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                  placeholder={t('admin.stateReview.detail.remarkPlaceholder')}
                  maxLength={3000}
                  required={decision === 'reject'}
                  rows={4}
                />
                <Button
                  type="submit"
                  className="w-full"
                  loading={decisionMutation.isPending}
                  disabled={!decision || (decision === 'reject' && !remark.trim())}
                >
                  {decisionMutation.isPending
                    ? t('admin.stateReview.detail.savingDecision')
                    : t('admin.stateReview.detail.submitDecision')}
                </Button>
              </form>
            ) : (
              <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
                {t('admin.stateReview.detail.notReady')}
              </p>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
