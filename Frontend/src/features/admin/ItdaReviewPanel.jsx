import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, ChevronLeft, ChevronRight, CircleDashed, FileText, X, XCircle } from 'lucide-react'
import { useAuthStore } from '../../app/store'
import { Badge, Button, ErrorState, Select, Skeleton, Textarea } from '../../components/ui'
import { fetchItdaApplication, fetchItdaDocumentFile, updateAdminApplications, verifyItdaDocument } from './api'
import SlaPill from './SlaPill'

const REJECT_REASONS = ['blurry', 'wrongDocument', 'expired', 'nameMismatch', 'other']
const DECISIONS = ['itda_verified', 'more_info_needed', 'itda_rejected']
const actionable = ['submitted', 'under_itda_review']

function formatDateTime(value, language) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function DocumentStatusIcon({ status }) {
  if (status === 'verified') return <CheckCircle2 className="h-4 w-4 text-forest-600" aria-hidden="true" />
  if (status === 'rejected') return <XCircle className="h-4 w-4 text-red-700" aria-hidden="true" />
  return <CircleDashed className="h-4 w-4 text-saffron-600" aria-hidden="true" />
}

function DocumentViewer({ documentId, label }) {
  const { t } = useTranslation()
  // Keep the blob and its object URL together so a released URL is never rendered.
  const [view, setView] = useState({ blob: null, url: '' })
  const fileQuery = useQuery({
    queryKey: ['itda', 'document-file', documentId],
    queryFn: () => fetchItdaDocumentFile(documentId),
    enabled: Boolean(documentId),
    staleTime: 5 * 60_000,
  })
  const blob = fileQuery.data
  useEffect(() => {
    if (!(blob instanceof Blob)) return undefined
    const objectUrl = URL.createObjectURL(blob)
    setView({ blob, url: objectUrl })
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  if (!documentId) return <p className="grid h-full place-items-center p-8 text-center text-sm text-muted">{t('admin.review.noDocuments')}</p>
  if (fileQuery.isLoading) return <Skeleton className="h-full min-h-80 rounded-2xl" label={t('admin.review.loadingDocument')} />
  if (fileQuery.isError) return <ErrorState title={t('admin.review.documentError')} onRetry={() => fileQuery.refetch()}>{fileQuery.error?.userMessage || t('errors.network')}</ErrorState>
  if (view.blob !== blob || !view.url) return null
  const { url } = view
  return blob.type?.startsWith('image/')
    ? <img src={url} alt={label} className="mx-auto max-h-[65vh] w-auto rounded-xl object-contain" />
    : <iframe src={url} title={label} className="h-[65vh] w-full rounded-xl border-0 bg-white" />
}

export default function ItdaReviewPanel({ application: summary, onClose, onPrevious, onNext }) {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const closeRef = useRef(null)
  const [activeDocId, setActiveDocId] = useState('')
  const [rejectingDoc, setRejectingDoc] = useState(false)
  const [docReason, setDocReason] = useState('blurry')
  const [docNote, setDocNote] = useState('')
  const [decision, setDecision] = useState('itda_verified')
  const [remark, setRemark] = useState('')
  const [message, setMessage] = useState(null)

  const detailQuery = useQuery({
    queryKey: ['itda', 'application', summary.id],
    queryFn: () => fetchItdaApplication(summary.id),
  })
  const detail = detailQuery.data
  const documents = detail?.documents || []
  // Open on the first document that still needs checking.
  const activeDoc = documents.find((document) => document.id === activeDocId)
    || documents.find((document) => document.verifiedStatus !== 'verified')
    || documents[0]
  const canAct = actionable.includes(detail?.status)
  const allVerified = documents.length > 0 && documents.every((document) => document.verifiedStatus === 'verified')

  useEffect(() => { closeRef.current?.focus() }, [])
  useEffect(() => {
    setActiveDocId('')
    setRejectingDoc(false)
    setRemark('')
    setMessage(null)
  }, [summary.id])
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.target.closest?.('input, textarea, select')) return
      if (event.key === 'ArrowRight' && onNext) onNext()
      if (event.key === 'ArrowLeft' && onPrevious) onPrevious()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, onNext, onPrevious])

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['itda', 'application', summary.id] })
    queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] })
  }
  const verifyMutation = useMutation({
    mutationFn: ({ status }) => verifyItdaDocument(activeDoc.id, {
      status,
      remark: status === 'rejected' ? [t(`admin.review.reasons.${docReason}`), docNote.trim()].filter(Boolean).join(' — ') : '',
    }),
    onSuccess: (_, { status }) => {
      setRejectingDoc(false)
      setDocNote('')
      setMessage({ tone: 'success', text: t(status === 'verified' ? 'admin.review.documentVerified' : 'admin.review.documentRejected') })
      const next = documents.find((document) => document.id !== activeDoc.id && document.verifiedStatus !== 'verified')
      if (status === 'verified' && next) setActiveDocId(next.id)
      refresh()
    },
    onError: (error) => setMessage({ tone: 'error', text: error.userMessage || t('errors.genericBody') }),
  })
  const decideMutation = useMutation({
    mutationFn: () => updateAdminApplications(user, { applicationIds: [summary.id], status: decision, remarks: remark.trim() }),
    onSuccess: (data) => {
      const failure = data.failed?.[0]
      if (failure) {
        setMessage({ tone: 'error', text: failure.message })
        return
      }
      setMessage({ tone: 'success', text: t('admin.review.decisionSaved', { decision: t(`admin.applications.actions.${decision}`) }) })
      setRemark('')
      refresh()
    },
    onError: (error) => setMessage({ tone: 'error', text: error.userMessage || t('errors.genericBody') }),
  })
  const remarkNeeded = decision !== 'itda_verified'
  const forwardBlocked = decision === 'itda_verified' && !allVerified

  // Rendered at page level so no layout container can clip or shift the overlay.
  return createPortal(
    <div className="fixed inset-0 z-[60] bg-ink/50" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="review-heading" className="ml-auto flex h-full w-full max-w-6xl flex-col bg-canvas shadow-2xl">
        <header className="pattern-forest flex flex-wrap items-center gap-3 bg-forest-800 px-5 py-4 text-white sm:px-6">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-saffron-200">{summary.applicationNo || summary.id}</p>
            <h2 id="review-heading" className="truncate text-xl font-extrabold">{summary.youthName || detail?.student.name}</h2>
            <p className="truncate text-sm text-forest-100">{summary.opportunityTitle || detail?.scheme.title}</p>
          </div>
          <SlaPill dueAt={summary.decisionDueAt} inverted />
          <div className="flex items-center gap-1">
            <button type="button" onClick={onPrevious} disabled={!onPrevious} aria-label={t('admin.review.previous')} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 disabled:opacity-40"><ChevronLeft aria-hidden="true" /></button>
            <button type="button" onClick={onNext} disabled={!onNext} aria-label={t('admin.review.next')} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 disabled:opacity-40"><ChevronRight aria-hidden="true" /></button>
            <button ref={closeRef} type="button" onClick={onClose} aria-label={t('ui.close')} className="grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300"><X aria-hidden="true" /></button>
          </div>
        </header>

        {detailQuery.isLoading && <div className="grid flex-1 gap-4 p-5 lg:grid-cols-[1.4fr_1fr]"><Skeleton className="h-full min-h-96 rounded-2xl" /><Skeleton className="h-full min-h-96 rounded-2xl" /></div>}
        {detailQuery.isError && <div className="p-6"><ErrorState title={t('errors.genericTitle')} onRetry={() => detailQuery.refetch()}>{detailQuery.error?.userMessage || t('errors.network')}</ErrorState></div>}

        {detail && (
          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-[1.4fr_1fr] lg:overflow-hidden">
            <div className="flex min-h-0 flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-3 shadow-card">
              <div role="tablist" aria-label={t('admin.review.documents')} className="flex flex-wrap gap-2">
                {documents.map((document) => (
                  <button key={document.id} type="button" role="tab" aria-selected={activeDoc?.id === document.id} onClick={() => { setActiveDocId(document.id); setRejectingDoc(false) }}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${activeDoc?.id === document.id ? 'border-forest-600 bg-forest-50 text-forest-900' : 'border-slate-200 text-ink hover:border-forest-300'}`}>
                    <DocumentStatusIcon status={document.verifiedStatus} />
                    {document.type}
                    <span className="sr-only">{t(`admin.review.documentStatus.${document.verifiedStatus}`)}</span>
                  </button>
                ))}
              </div>
              <div className="min-h-80 flex-1 overflow-auto rounded-xl bg-slate-50 p-2">
                <DocumentViewer documentId={activeDoc?.id} label={activeDoc?.type || ''} />
              </div>
              {activeDoc && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="h-4 w-4 text-muted" aria-hidden="true" />
                    <span className="font-semibold text-ink">{activeDoc.type}</span>
                    <Badge variant={activeDoc.verifiedStatus === 'verified' ? 'success' : activeDoc.verifiedStatus === 'rejected' ? 'danger' : 'warning'}>{t(`admin.review.documentStatus.${activeDoc.verifiedStatus}`)}</Badge>
                    {activeDoc.remark && <span className="text-sm text-muted">{activeDoc.remark}</span>}
                  </div>
                  {canAct && activeDoc.verifiedStatus !== 'verified' && !rejectingDoc && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => verifyMutation.mutate({ status: 'verified' })} loading={verifyMutation.isPending}><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{t('admin.review.verifyDocument')}</Button>
                      <Button size="sm" variant="outline" onClick={() => setRejectingDoc(true)}><XCircle className="h-4 w-4" aria-hidden="true" />{t('admin.review.rejectDocument')}</Button>
                    </div>
                  )}
                  {rejectingDoc && (
                    <div className="grid gap-3 rounded-xl border border-red-100 bg-red-50/60 p-3 sm:grid-cols-2">
                      <Select label={t('admin.review.reason')} value={docReason} onChange={(event) => setDocReason(event.target.value)} options={REJECT_REASONS.map((value) => ({ value, label: t(`admin.review.reasons.${value}`) }))} />
                      <Textarea label={t('admin.review.note')} value={docNote} onChange={(event) => setDocNote(event.target.value)} rows={2} />
                      <div className="flex gap-2 sm:col-span-2">
                        <Button size="sm" variant="danger" onClick={() => verifyMutation.mutate({ status: 'rejected' })} loading={verifyMutation.isPending}>{t('admin.review.confirmReject')}</Button>
                        <Button size="sm" variant="ghost" onClick={() => setRejectingDoc(false)}>{t('admin.review.cancel')}</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex min-h-0 flex-col gap-4 lg:overflow-y-auto">
              {message && <p role={message.tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border p-3 text-sm ${message.tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-forest-200 bg-forest-50 text-forest-900'}`}>{message.text}</p>}

              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-ink">{t('admin.review.applicant')}</h3>
                  <Badge variant={['itda_verified', 'state_approved'].includes(detail.status) ? 'success' : ['itda_rejected', 'state_rejected'].includes(detail.status) ? 'danger' : 'warning'}>{t(`youth.statuses.${detail.status}`, { defaultValue: detail.status })}</Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {[
                    ['name', detail.student.name],
                    ['mobile', detail.student.mobile],
                    ['gender', detail.student.gender && t(`youth.genders.${detail.student.gender}`, { defaultValue: detail.student.gender })],
                    ['age', detail.student.age],
                    ['mandal', detail.student.mandal],
                    ['village', detail.student.village],
                    ['submitted', formatDateTime(detail.submittedAt, i18n.language)],
                    ['documentsVerified', `${documents.filter((document) => document.verifiedStatus === 'verified').length} / ${documents.length}`],
                  ].map(([key, value]) => (
                    <div key={key} className="min-w-0">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{t(`admin.review.fields.${key}`)}</dt>
                      <dd className="truncate font-medium text-ink">{value || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {canAct ? (
                <div className="rounded-2xl border-2 border-saffron-200 bg-white p-4 shadow-card">
                  <h3 className="font-bold text-ink">{t('admin.review.decision')}</h3>
                  <fieldset className="mt-3 grid gap-2">
                    <legend className="sr-only">{t('admin.review.decision')}</legend>
                    {DECISIONS.map((value) => (
                      <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm font-semibold ${decision === value ? 'border-forest-600 bg-forest-50 text-forest-900' : 'border-slate-200 text-ink'}`}>
                        <input type="radio" name="decision" value={value} checked={decision === value} onChange={() => setDecision(value)} className="h-4 w-4 accent-forest-700" />
                        {t(`admin.applications.actions.${value}`)}
                      </label>
                    ))}
                  </fieldset>
                  {forwardBlocked && <p className="mt-2 text-sm text-saffron-800">{t('admin.review.verifyAllFirst')}</p>}
                  <Textarea className="mt-3" label={remarkNeeded ? t('admin.review.remarkRequired') : t('admin.review.remarkOptional')} value={remark} onChange={(event) => setRemark(event.target.value)} rows={3} />
                  <Button className="mt-3 w-full" onClick={() => decideMutation.mutate()} loading={decideMutation.isPending} disabled={forwardBlocked || (remarkNeeded && !remark.trim())}>{t('admin.review.submitDecision')}</Button>
                </div>
              ) : (
                <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-muted">{t('admin.review.noActionNeeded')}</p>
              )}

              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
                <h3 className="font-bold text-ink">{t('admin.review.history')}</h3>
                <ol className="mt-3 space-y-3 border-l-2 border-forest-100 pl-4">
                  {[...detail.history].reverse().map((entry, index) => (
                    <li key={`${entry.status}-${entry.at}-${index}`} className="relative text-sm">
                      <span className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-forest-600" aria-hidden="true" />
                      <p className="font-semibold text-ink">{t(`youth.statuses.${entry.status}`, { defaultValue: entry.status })}</p>
                      <p className="text-xs text-muted">{formatDateTime(entry.at, i18n.language)}{entry.byName ? ` · ${entry.byName}` : ''}</p>
                      {entry.remark && <p className="mt-1 text-muted">{entry.remark}</p>}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>,
    document.body,
  )
}
