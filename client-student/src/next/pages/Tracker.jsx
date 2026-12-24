import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, CircleAlert, Clock3 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Badge, Button, FileDropzone, Skeleton, Timeline } from '@yuvatha/ui'
import { reuploadApplicationDocuments } from '../../features/schemes/api'
import { errorMessage, LinkButton, QueryError, StatusBadge } from '../components/Bits'
import { formatDate, useNextTranslation } from '../i18n'
import { useOnline } from '../lib/hooks'
import { documentsToFix, statusTone } from '../lib/progress'
import { keys, useApplication, useApplications } from '../lib/queries'
import { checkDocument } from './ApplyFlow'

// Remarks written by server/src/services/itdaAutoDecision.js.
const AUTOMATIC_REMARK = /^No ITDA decision within \d+ hours/

export function timelineItems(application, t, language) {
  return [...(application?.timeline || [])]
    .sort((first, second) => new Date(second.at) - new Date(first.at))
    .map((entry, index) => {
      const automatic = AUTOMATIC_REMARK.test(entry.remark || '')
      const label =
        t(`status.${entry.status}.label`, { defaultValue: '' }) || t('status.unknown.label')
      const explain =
        t(`status.${entry.status}.explain`, { defaultValue: '' }) || t('status.unknown.explain')
      return {
        id: `${entry.status}-${entry.at}-${index}`,
        title: label,
        description: (
          <>
            <span className="block">{explain}</span>
            {automatic ? (
              <span className="mt-1 block font-semibold text-text-primary">
                {t('tracker.automatic')}
              </span>
            ) : (
              entry.remark && (
                <span className="mt-1 block text-text-primary">
                  {t('tracker.remark', { remark: entry.remark })}
                </span>
              )
            )}
            {!automatic && entry.by && (
              <span className="mt-1 block text-xs">{t('tracker.by', { name: entry.by })}</span>
            )}
          </>
        ),
        date: entry.at,
        dateLabel: formatDate(entry.at, language, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }),
      }
    })
}

function FixDocuments({ application, onSent }) {
  const { t } = useNextTranslation()
  const queryClient = useQueryClient()
  const online = useOnline()
  const toFix = documentsToFix(application)
  const [picked, setPicked] = useState({})
  const [errors, setErrors] = useState({})
  const [state, setState] = useState({ status: 'idle', progress: 0, message: '' })
  const single = toFix.length === 1

  const send = async (entries) => {
    if (!online) {
      setState({ status: 'failed', progress: 0, message: t('common.offline') })
      return
    }
    setState({ status: 'uploading', progress: 0, message: '' })
    try {
      await reuploadApplicationDocuments(
        application.id,
        entries.map(([type, file]) => ({ type, file })),
        {
          onUploadProgress: (event) => {
            if (event.total) {
              setState((current) => ({
                ...current,
                progress: Math.round((event.loaded / event.total) * 100),
              }))
            }
          },
        },
      )
      setState({ status: 'sent', progress: 100, message: t('tracker.fix.sent') })
      // The refetch below moves the application out of "more info needed", which unmounts
      // this section; the page keeps showing the confirmation.
      onSent?.(t('tracker.fix.sent'))
      queryClient.invalidateQueries({ queryKey: keys.application(application.id) })
      queryClient.invalidateQueries({ queryKey: keys.applications })
    } catch (error) {
      setState({ status: 'failed', progress: 0, message: errorMessage(error, t) })
    }
  }

  const choose = (type, file) => {
    const problem = checkDocument(file, type, t)
    setErrors((current) => ({ ...current, [type]: problem }))
    if (problem) return
    const next = { ...picked, [type]: file }
    setPicked(next)
    // One tap: with a single document to fix, choosing the file sends it straight away.
    if (single) send([[type, file]])
  }

  if (state.status === 'sent') {
    return (
      <p
        className="rounded-2xl bg-forest-50 p-4 font-semibold text-forest-900 dark:bg-forest-900 dark:text-forest-100"
        role="status"
      >
        {state.message}
      </p>
    )
  }

  const uploadingLabel = (type) => t('tracker.fix.uploading', { type, percent: state.progress })

  return (
    <section
      aria-labelledby="fix-title"
      className="grid gap-4 rounded-3xl border-2 border-terracotta-300 bg-terracotta-50 p-5 dark:bg-terracotta-900/30"
    >
      <h2
        className="flex items-center gap-2 font-heading text-lg font-bold text-text-primary"
        id="fix-title"
      >
        <CircleAlert aria-hidden="true" className="h-5 w-5 text-terracotta-700" />
        {t('tracker.fix.title')}
      </h2>
      {toFix.map(({ type, document }) => (
        <div className="grid gap-2 rounded-2xl bg-surface p-4" key={type}>
          <p className="font-semibold text-text-primary">{type}</p>
          <p className="text-sm text-text-secondary">
            {document?.remark
              ? t('tracker.fix.reason', { remark: document.remark })
              : t('tracker.fix.notUploaded')}
          </p>
          <FileDropzone
            accept="application/pdf,image/jpeg"
            error={
              errors[type] ||
              (state.status === 'failed' && (single || picked[type])
                ? `${t('tracker.fix.failed', { type })} ${state.message}`
                : '')
            }
            hint=""
            label={t('tracker.fix.upload', { type })}
            onFilesSelected={([file]) => choose(type, file)}
            onRetry={
              state.status === 'failed' && picked[type]
                ? () => send(Object.entries(picked))
                : undefined
            }
            progress={state.status === 'uploading' && picked[type] ? state.progress : undefined}
            progressLabel={() => uploadingLabel(type)}
            retryLabel={t('common.retry')}
          />
        </div>
      ))}
      {!single && (
        <Button
          disabled={state.status === 'uploading' || toFix.some(({ type }) => !picked[type])}
          onClick={() => send(Object.entries(picked))}
        >
          {t('tracker.fix.sendAll', { count: toFix.length })}
        </Button>
      )}
    </section>
  )
}

export function TrackerPage() {
  const { id } = useParams()
  const { t, i18n } = useNextTranslation()
  const query = useApplication(id)
  const application = query.data
  const headingRef = useRef(null)
  const [sentMessage, setSentMessage] = useState('')
  useEffect(() => {
    if (application) headingRef.current?.focus()
  }, [application?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setSentMessage(''), [id])

  return (
    <div className="container max-w-2xl py-6">
      <Link
        className="mb-4 inline-flex min-h-touch items-center gap-1 text-sm font-semibold text-forest-800 underline dark:text-forest-200"
        to="/applications"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        {t('tracker.back')}
      </Link>
      {query.isLoading && <Skeleton lines={6} />}
      {query.isError && <QueryError error={query.error} onRetry={() => query.refetch()} />}
      {application && (
        <div className="grid gap-6">
          <header className="grid gap-2">
            <h1
              className="font-heading text-2xl font-extrabold outline-none"
              ref={headingRef}
              tabIndex={-1}
            >
              {t('tracker.title', { number: application.applicationNo })}
            </h1>
            <p className="font-semibold text-text-primary">{application.scheme?.title}</p>
            <div className="flex flex-wrap items-center gap-3 text-sm text-text-secondary">
              <StatusBadge status={application.status} />
              <span>
                {t('tracker.submittedOn', {
                  date: formatDate(application.submittedAt, i18n.language),
                })}
              </span>
              {application.itdaName && <span>· {application.itdaName}</span>}
            </div>
          </header>

          {sentMessage && application.status !== 'more_info_needed' && (
            <p
              className="rounded-2xl bg-forest-50 p-4 font-semibold text-forest-900 dark:bg-forest-900 dark:text-forest-100"
              role="status"
            >
              {sentMessage}
            </p>
          )}
          {application.status === 'more_info_needed' && application.canReupload !== false && (
            <FixDocuments application={application} onSent={setSentMessage} />
          )}

          {statusTone(application.status) === 'pending' && (
            <section
              aria-labelledby="next-title"
              className="flex gap-3 rounded-2xl bg-surface-muted p-4"
            >
              <Clock3 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-forest-700" />
              <div>
                <h2 className="font-semibold" id="next-title">
                  {t('tracker.nextTitle')}
                </h2>
                <p className="text-text-secondary">{t(`status.${application.status}.explain`)}</p>
              </div>
            </section>
          )}

          <section aria-labelledby="timeline-title">
            <h2 className="mb-3 font-heading text-lg font-bold" id="timeline-title">
              {t('tracker.timeline')}
            </h2>
            <Timeline
              items={timelineItems(application, t, i18n.language)}
              label={t('tracker.timeline')}
            />
          </section>

          {application.documents?.length > 0 && (
            <section aria-labelledby="documents-title">
              <h2 className="mb-3 font-heading text-lg font-bold" id="documents-title">
                {t('tracker.documents')}
              </h2>
              <ul className="grid gap-2">
                {application.documents.map((document) => (
                  <li
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3"
                    key={document.id}
                  >
                    <span className="font-medium">{document.type}</span>
                    <Badge
                      variant={
                        document.verifiedStatus === 'verified'
                          ? 'success'
                          : document.verifiedStatus === 'rejected'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {t(`tracker.docStatus.${document.verifiedStatus}`, {
                        defaultValue: document.verifiedStatus,
                      })}
                    </Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export function ApplicationsPage() {
  const { t, i18n } = useNextTranslation()
  const query = useApplications()
  return (
    <div className="container max-w-2xl py-6">
      <h1 className="mb-6 font-heading text-2xl font-extrabold sm:text-3xl">
        {t('applications.title')}
      </h1>
      {query.isLoading && <Skeleton lines={5} />}
      {query.isError && <QueryError error={query.error} onRetry={() => query.refetch()} />}
      {query.isSuccess && query.data.length === 0 && (
        <div className="grid justify-items-start gap-3 rounded-3xl bg-surface-muted p-6">
          <p className="text-text-secondary">{t('applications.empty')}</p>
          <LinkButton to="/schemes">{t('applications.explore')}</LinkButton>
        </div>
      )}
      <ul className="grid gap-3">
        {(query.data || []).map((application) => (
          <li key={application.id}>
            <Link
              className={`grid gap-2 rounded-2xl border bg-surface p-4 hover:border-forest-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${application.status === 'more_info_needed' ? 'border-terracotta-300' : 'border-border'}`}
              to={`/applications/${application.id}`}
            >
              <span className="flex flex-wrap items-start justify-between gap-2">
                <span className="font-semibold text-text-primary">{application.scheme?.title}</span>
                <StatusBadge status={application.status} />
              </span>
              <span className="text-sm text-text-secondary">
                {t('applications.reference', { number: application.applicationNo })} ·{' '}
                {formatDate(application.updatedAt || application.submittedAt, i18n.language)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
