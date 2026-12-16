import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, FileCheck2, Upload } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, ErrorState, Skeleton } from '../../components/ui'
import { fetchStudentApplication, reuploadApplicationDocuments } from './api'

const maxFileSize = 2 * 1024 * 1024

function isAllowedDocument(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  return (
    (file.type === 'application/pdf' && extension === 'pdf') ||
    (file.type === 'image/jpeg' && ['jpg', 'jpeg'].includes(extension))
  )
}

function formatDate(value, language) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(date)
}

function statusVariant(status) {
  if (status === 'state_approved' || status === 'itda_verified') return 'success'
  if (status === 'more_info_needed' || status === 'under_itda_review') return 'warning'
  if (status === 'itda_rejected' || status === 'state_rejected') return 'danger'
  return 'outline'
}

export default function StudentApplicationDetailPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [files, setFiles] = useState({})
  const [fileErrors, setFileErrors] = useState({})
  const query = useQuery({
    queryKey: ['student', 'application', id],
    queryFn: () => fetchStudentApplication(id),
  })
  const reuploadMutation = useMutation({
    mutationFn: (documents) => reuploadApplicationDocuments(id, documents),
    onSuccess: () => {
      setFiles({})
      setFileErrors({})
      queryClient.invalidateQueries({ queryKey: ['student', 'application', id] })
      queryClient.invalidateQueries({ queryKey: ['student', 'applications'] })
    },
  })

  if (query.isLoading) {
    return (
      <div
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.loading')}
      >
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-56 rounded-3xl" />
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

  const application = query.data
  const requiredDocuments = application.requiredDocuments || []
  const selectedDocuments = Object.entries(files).map(([type, file]) => ({ type, file }))
  const handleFile = (type, file, input) => {
    setFileErrors((current) => ({ ...current, [type]: '' }))
    if (!file) return
    if (!isAllowedDocument(file)) {
      setFileErrors((current) => ({ ...current, [type]: t('schemes.invalidFileType') }))
      input.value = ''
      return
    }
    if (file.size > maxFileSize) {
      setFileErrors((current) => ({ ...current, [type]: t('schemes.fileTooLarge') }))
      input.value = ''
      return
    }
    setFiles((current) => ({ ...current, [type]: file }))
  }

  return (
    <div className="container-page space-y-5 py-8 sm:py-12">
      <Link
        to="/student/applications"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('schemes.applicationsTitle')}
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
              {t('schemes.applicationNumber')}: {application.applicationNo}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold text-ink sm:text-3xl">
              {application.scheme?.title || t('schemes.title')}
            </h1>
          </div>
          <Badge variant={statusVariant(application.status)}>
            {t(`schemes.${application.status}`, { defaultValue: application.status })}
          </Badge>
        </div>
        <p className="mt-4 text-sm text-muted">
          {t('schemes.submittedOn', {
            date: formatDate(application.submittedAt, i18n.language),
          })}
        </p>
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-ink">{t('schemes.timeline')}</h2>
        {application.timeline?.length ? (
          <ol className="mt-5 space-y-4">
            {application.timeline.map((item, index) => (
              <li key={`${item.status}-${item.at}-${index}`} className="relative flex gap-4">
                {index < application.timeline.length - 1 && (
                  <span
                    className="absolute left-[0.55rem] top-6 h-full w-px bg-forest-200"
                    aria-hidden="true"
                  />
                )}
                <span
                  className="mt-1 h-5 w-5 shrink-0 rounded-full border-4 border-forest-100 bg-forest-600"
                  aria-hidden="true"
                />
                <div className="pb-2">
                  <p className="font-semibold text-ink">
                    {t(`schemes.${item.status}`, { defaultValue: item.status })}
                  </p>
                  <time dateTime={item.at} className="mt-1 block text-sm text-muted">
                    {formatDate(item.at, i18n.language)}
                  </time>
                  {item.remark && (
                    <p className="mt-2 text-sm leading-6 text-muted">{item.remark}</p>
                  )}
                  {item.by && <p className="mt-1 text-xs text-muted">{item.by}</p>}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-muted">{t('schemes.noRemarks')}</p>
        )}
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-ink">{t('schemes.documentsStatus')}</h2>
        {application.documents?.length ? (
          <ul className="mt-4 divide-y divide-slate-100">
            {application.documents.map((document) => (
              <li key={document.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-ink">
                    <FileCheck2 className="h-4 w-4 text-forest-600" aria-hidden="true" />
                    {document.type}
                  </span>
                  <Badge
                    variant={
                      document.verifiedStatus === 'verified'
                        ? 'success'
                        : document.verifiedStatus === 'rejected'
                          ? 'danger'
                          : 'outline'
                    }
                  >
                    {t(`schemes.${document.verifiedStatus}`, {
                      defaultValue: document.verifiedStatus,
                    })}
                  </Badge>
                </div>
                {document.remark && (
                  <p className="mt-2 text-sm leading-6 text-muted">
                    <span className="font-semibold text-ink">{t('schemes.documentRemark')}: </span>
                    {document.remark}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">{t('schemes.noDocuments')}</p>
        )}
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-ink">{t('schemes.administratorRemarks')}</h2>
        {application.remarks?.length ? (
          <ul className="mt-4 space-y-3">
            {application.remarks.map((item, index) => (
              <li
                key={`${item.at}-${index}`}
                className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-ink"
              >
                <p>{item.remark}</p>
                <p className="mt-2 text-xs text-muted">
                  {item.by} · {formatDate(item.at, i18n.language)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">{t('schemes.noRemarks')}</p>
        )}
      </Card>

      {application.canReupload && (
        <Card>
          <h2 className="text-xl font-bold text-ink">{t('schemes.reuploadTitle')}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">{t('schemes.reuploadInstructions')}</p>
          <div className="mt-5 space-y-4">
            {requiredDocuments.map((type, index) => (
              <div key={`${type}-${index}`}>
                <label
                  htmlFor={`replacement-document-${index}`}
                  className="block text-sm font-semibold text-ink"
                >
                  {type}
                </label>
                <label className="mt-2 flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-forest-300 bg-forest-50/50 px-4 py-3 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-within:ring-2 focus-within:ring-forest-600">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                  {files[type]?.name || t('schemes.chooseReplacement')}
                  <input
                    id={`replacement-document-${index}`}
                    className="sr-only"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                    onChange={(event) => handleFile(type, event.target.files?.[0], event.target)}
                  />
                </label>
                <p className="mt-1 text-xs text-muted">{t('schemes.fileRequirements')}</p>
                {fileErrors[type] && (
                  <p role="alert" className="mt-2 text-sm text-red-700">
                    {fileErrors[type]}
                  </p>
                )}
              </div>
            ))}
          </div>
          {reuploadMutation.isSuccess && (
            <p role="status" className="mt-4 rounded-xl bg-forest-50 p-3 text-sm text-forest-800">
              {t('schemes.reuploadSuccess')}
            </p>
          )}
          {reuploadMutation.isError && (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
              {reuploadMutation.error?.userMessage || t('errors.network')}
            </p>
          )}
          <Button
            type="button"
            className="mt-5"
            loading={reuploadMutation.isPending}
            disabled={selectedDocuments.length === 0 || Object.values(fileErrors).some(Boolean)}
            onClick={() => reuploadMutation.mutate(selectedDocuments)}
          >
            {t('schemes.reupload')}
          </Button>
        </Card>
      )}
    </div>
  )
}
