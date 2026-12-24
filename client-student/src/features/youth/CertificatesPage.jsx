import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
} from '../../components/ui'
import {
  deleteCertificate,
  fetchCertificateEligibility,
  fetchCertificateFile,
  uploadCertificate,
} from '../schemes/api'

const certificateTypes = ['type_1', 'type_2', 'type_3', 'type_4', 'type_5']
const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png']
const maxFileBytes = 5 * 1024 * 1024

function statusVariant(status) {
  if (status === 'approved' || status === 'eligible') return 'success'
  if (
    status === 'pending' ||
    status === 'pending_verification' ||
    status === 'certificate_required'
  )
    return 'warning'
  if (status === 'rejected' || status === 'certificate_rejected' || status === 'not_eligible')
    return 'danger'
  return 'outline'
}

export default function CertificatesPage() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [form, setForm] = useState({
    type: 'type_1',
    name: '',
    certificateNumber: '',
    issuedAt: '',
    expiresAt: '',
  })
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const eligibilityQuery = useQuery({
    queryKey: ['student', 'certificate-eligibility'],
    queryFn: fetchCertificateEligibility,
  })
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['student', 'certificate-eligibility'] })
  const uploadMutation = useMutation({
    mutationFn: () => uploadCertificate(form, file),
    onSuccess: () => {
      setForm({ type: 'type_1', name: '', certificateNumber: '', issuedAt: '', expiresAt: '' })
      setFile(null)
      setFileError('')
      refresh()
    },
  })
  const deleteMutation = useMutation({ mutationFn: deleteCertificate, onSuccess: refresh })
  const eligibility = eligibilityQuery.data?.eligibility
  const certificates = eligibilityQuery.data?.certificates || []
  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])

  const chooseFile = (event) => {
    const selected = event.target.files?.[0] || null
    setFileError('')
    if (selected && !allowedTypes.includes(selected.type)) {
      setFileError(t('certificates.fileTypeError'))
      event.target.value = ''
      setFile(null)
      return
    }
    if (selected && selected.size > maxFileBytes) {
      setFileError(t('certificates.fileSizeError'))
      event.target.value = ''
      setFile(null)
      return
    }
    setFile(selected)
  }

  const submit = (event) => {
    event.preventDefault()
    if (!file) {
      setFileError(t('certificates.fileRequired'))
      return
    }
    if (form.expiresAt && form.expiresAt < form.issuedAt) {
      setFileError(t('certificates.expiryError'))
      return
    }
    uploadMutation.mutate()
  }

  const openCertificate = async (certificate) => {
    const tab = window.open('about:blank', '_blank', 'noopener,noreferrer')
    try {
      const fileDetails = await fetchCertificateFile(certificate.id)
      if (tab) tab.location.href = fileDetails.url
      else window.location.assign(fileDetails.url)
    } catch {
      tab?.close()
    }
  }

  if (eligibilityQuery.isLoading) {
    return (
      <div
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.loading')}
      >
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    )
  }
  if (eligibilityQuery.isError) {
    return (
      <div className="container-page py-10">
        <ErrorState title={t('errors.genericTitle')} onRetry={() => eligibilityQuery.refetch()}>
          {eligibilityQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  return (
    <div className="container-page space-y-6 py-8 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('certificates.title')}
        </h1>
        <p className="mt-2 max-w-3xl leading-7 text-muted">{t('certificates.description')}</p>
      </header>

      {eligibilityQuery.data?.isDemo && (
        <p className="rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">{t('certificates.eligibilityTitle')}</h2>
            <p className="mt-1 text-sm text-muted">
              {t('certificates.ageBand', {
                min: eligibility.minimumAge,
                max: eligibility.maximumAge,
              })}
            </p>
          </div>
          <Badge variant={statusVariant(eligibility.status)}>
            {t(`certificates.statuses.${eligibility.status}`)}
          </Badge>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-muted">{t('certificates.calculatedAge')}</p>
            <p className="mt-1 text-xl font-extrabold text-ink">
              {eligibility.age ?? t('certificates.unavailable')}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-muted">{t('certificates.requiredTypes')}</p>
            <p className="mt-1 font-semibold text-ink">
              {eligibility.requiredCertificateTypes.length
                ? eligibility.requiredCertificateTypes
                    .map((type) => t(`certificates.types.${type}`))
                    .join(', ')
                : t('certificates.noneRequired')}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-muted">{t('certificates.pendingCount')}</p>
            <p className="mt-1 text-xl font-extrabold text-ink">
              {certificates.filter((item) => item.verificationStatus === 'pending').length}
            </p>
          </div>
        </div>
      </Card>

      <section className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card>
          <h2 className="text-lg font-bold text-ink">{t('certificates.uploadTitle')}</h2>
          <p className="mt-1 text-sm leading-6 text-muted">{t('certificates.uploadDescription')}</p>
          <form className="mt-5 space-y-4" onSubmit={submit}>
            <Select
              label={t('certificates.type')}
              value={form.type}
              onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}
              options={certificateTypes.map((type) => ({
                value: type,
                label: t(`certificates.types.${type}`),
              }))}
            />
            <Input
              label={t('certificates.name')}
              value={form.name}
              maxLength={120}
              required
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            />
            <Input
              label={t('certificates.number')}
              value={form.certificateNumber}
              maxLength={100}
              required
              onChange={(event) =>
                setForm((current) => ({ ...current, certificateNumber: event.target.value }))
              }
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('certificates.issueDate')}
                type="date"
                value={form.issuedAt}
                max={today}
                required
                onChange={(event) =>
                  setForm((current) => ({ ...current, issuedAt: event.target.value }))
                }
              />
              <Input
                label={t('certificates.expiryDate')}
                type="date"
                value={form.expiresAt}
                onChange={(event) =>
                  setForm((current) => ({ ...current, expiresAt: event.target.value }))
                }
              />
            </div>
            <Input
              label={t('certificates.document')}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={chooseFile}
              hint={t('certificates.fileHint')}
            />
            {fileError && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {fileError}
              </p>
            )}
            {uploadMutation.isError && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {uploadMutation.error?.userMessage ||
                  uploadMutation.error?.message ||
                  t('errors.network')}
              </p>
            )}
            {uploadMutation.isSuccess && (
              <p role="status" className="rounded-xl bg-forest-50 p-3 text-sm text-forest-800">
                {t('certificates.uploadSuccess')}
              </p>
            )}
            <Button
              type="submit"
              loading={uploadMutation.isPending}
              disabled={
                !form.name.trim() || !form.certificateNumber.trim() || !form.issuedAt || !file
              }
            >
              {t('certificates.submit')}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-lg font-bold text-ink">{t('certificates.myCertificates')}</h2>
          <p className="mt-1 text-sm text-muted">{t('certificates.reviewNote')}</p>
          {certificates.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {certificates.map((certificate) => (
                <li
                  key={certificate.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusVariant(certificate.verificationStatus)}>
                        {t(`certificates.statuses.${certificate.verificationStatus}`)}
                      </Badge>
                      <span className="text-xs text-muted">
                        {t(`certificates.types.${certificate.type}`)}
                      </span>
                    </div>
                    <p className="mt-2 font-bold text-ink">{certificate.name}</p>
                    <p className="mt-1 text-sm text-muted">
                      {t('certificates.number')}: {certificate.certificateNumber}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {t('certificates.issueDate')}:{' '}
                      {new Intl.DateTimeFormat(i18n.language === 'te' ? 'te-IN' : 'en-IN').format(
                        new Date(certificate.issuedAt),
                      )}
                      {certificate.expiresAt
                        ? ` · ${t('certificates.expiryDate')}: ${new Intl.DateTimeFormat(i18n.language === 'te' ? 'te-IN' : 'en-IN').format(new Date(certificate.expiresAt))}`
                        : ''}
                    </p>
                    {certificate.rejectionReason && (
                      <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-800">
                        {certificate.rejectionReason}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openCertificate(certificate)}
                    >
                      {t('certificates.view')}
                    </Button>
                    {['pending', 'rejected'].includes(certificate.verificationStatus) && (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        loading={deleteMutation.isPending}
                        onClick={() => {
                          if (window.confirm(t('certificates.deleteConfirm')))
                            deleteMutation.mutate(certificate.id)
                        }}
                      >
                        {t('certificates.delete')}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <EmptyState title={t('certificates.emptyTitle')}>
                {t('certificates.emptyBody')}
              </EmptyState>
            </div>
          )}
          {deleteMutation.isError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {deleteMutation.error?.userMessage || t('errors.network')}
            </p>
          )}
        </Card>
      </section>
    </div>
  )
}
