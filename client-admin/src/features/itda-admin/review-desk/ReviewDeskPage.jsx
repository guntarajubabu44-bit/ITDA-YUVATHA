import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Keyboard, Trash2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatusPill,
  Timeline,
  Toast,
} from '@yuvatha/ui'
import {
  fetchItdaApplication,
  fetchItdaApplications,
  forwardItdaApplication,
  verifyItdaDocument,
} from '../api'
import { useAdminRealtime } from '../../realtime/AdminRealtimeProvider'
import { DocumentViewer } from './DocumentViewer'
import {
  actionableStatuses,
  builtInViews,
  canForward,
  documentChecklist,
  filterQueue,
  loadSavedViews,
  nextPendingDocument,
  queueParams,
  remarkTemplates,
  shortcutFor,
  statusLabel,
  statusVariant,
  storeSavedViews,
  uniqueOptions,
} from './reviewDesk'

const shortcuts = [
  ['J', 'Next application'],
  ['K', 'Previous application'],
  ['V', 'Verify the document on screen'],
  ['R', 'Reject the document on screen (needs a remark)'],
  ['F', 'Forward the application to the State'],
  ['?', 'Show these shortcuts'],
  ['Ctrl K', 'Open the command palette'],
]

function Kbd({ children }) {
  return (
    <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-text-primary">
      {children}
    </kbd>
  )
}

function errorText(error, fallback) {
  return error?.userMessage || error?.response?.data?.message || error?.message || fallback
}

function dateLabel(value) {
  return value ? new Date(value).toLocaleString() : ''
}

export default function ReviewDeskPage() {
  const queryClient = useQueryClient()
  const { status: liveStatus } = useAdminRealtime()
  const [searchParams, setSearchParams] = useSearchParams()
  const [savedViews, setSavedViews] = useState(loadSavedViews)
  const viewId = searchParams.get('view') || 'action'
  const savedView = savedViews.find((view) => view.id === viewId)
  const baseView =
    builtInViews.find((view) => view.id === (savedView?.base || viewId)) || builtInViews[0]
  const [search, setSearch] = useState(savedView?.q || '')
  const [filters, setFilters] = useState({
    q: savedView?.q || '',
    mandal: savedView?.mandal || '',
    scheme: savedView?.scheme || '',
  })
  const [selectedId, setSelectedId] = useState('')
  const [selectedDocumentId, setSelectedDocumentId] = useState('')
  const [remark, setRemark] = useState('')
  const [remarkError, setRemarkError] = useState('')
  const [bulk, setBulk] = useState(() => new Set())
  const [message, setMessage] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  const [savingView, setSavingView] = useState(false)
  const [viewName, setViewName] = useState('')
  const remarkRef = useRef(null)

  // Opening a saved view restores its filters.
  useEffect(() => {
    if (!savedView) return
    setSearch(savedView.q || '')
    setFilters({
      q: savedView.q || '',
      mandal: savedView.mandal || '',
      scheme: savedView.scheme || '',
    })
    // Only when the chosen view changes, not when its filters are edited afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewId])

  useEffect(() => {
    const timer = window.setTimeout(
      () => setFilters((current) => ({ ...current, q: search.trim() })),
      250,
    )
    return () => window.clearTimeout(timer)
  }, [search])

  const params = queueParams(baseView, filters)
  const queue = useQuery({
    queryKey: ['itda-admin', 'applications', 'review-desk', params],
    queryFn: () => fetchItdaApplications(params),
    placeholderData: (previous) => previous,
  })
  const allItems = useMemo(() => queue.data?.items || [], [queue.data])
  const items = useMemo(
    () => filterQueue(allItems, baseView, filters),
    [allItems, baseView, filters],
  )
  const mandalOptions = useMemo(
    () => uniqueOptions(allItems, (item) => ({ value: item.mandal, label: item.mandal })),
    [allItems],
  )
  const schemeOptions = useMemo(
    () =>
      uniqueOptions(allItems, (item) =>
        item.scheme ? { value: item.scheme.id, label: item.scheme.title } : null,
      ),
    [allItems],
  )
  const readyItems = items.filter(canForward)

  // Keep a valid selection as the queue changes underneath (live updates, filters).
  useEffect(() => {
    if (!items.length) {
      if (selectedId) setSelectedId('')
      return
    }
    if (!items.some((item) => item.id === selectedId)) setSelectedId(items[0].id)
  }, [items, selectedId])

  useEffect(() => {
    setBulk((current) => {
      const allowed = new Set(items.filter(canForward).map((item) => item.id))
      const next = new Set([...current].filter((id) => allowed.has(id)))
      return next.size === current.size ? current : next
    })
  }, [items])

  const detail = useQuery({
    queryKey: ['itda-admin', 'application', selectedId],
    queryFn: () => fetchItdaApplication(selectedId),
    enabled: Boolean(selectedId),
  })
  const application =
    detail.data?._id && String(detail.data._id) === selectedId ? detail.data : null
  const selectedItem = items.find((item) => item.id === selectedId) || null
  const documents = application?.documents || []
  const currentDocument =
    documents.find((document) => String(document._id) === selectedDocumentId) ||
    documents.find((document) => document.verifiedStatus !== 'verified') ||
    documents[0] ||
    null
  const checklist = documentChecklist(application)
  const allVerified =
    documents.length > 0 && documents.every((d) => d.verifiedStatus === 'verified')
  const actionable = actionableStatuses.includes(application?.status)
  const forwardable = application?.status === 'under_itda_review' && allVerified
  const studentName = application?.studentId?.fullName || application?.studentId?.name || ''

  useEffect(() => {
    setSelectedDocumentId('')
    setRemark('')
    setRemarkError('')
  }, [selectedId])

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['itda-admin', 'application', selectedId] }),
      queryClient.invalidateQueries({ queryKey: ['itda-admin', 'applications'] }),
      queryClient.invalidateQueries({ queryKey: ['itda-admin', 'overview'] }),
    ])

  const verify = useMutation({
    mutationFn: ({ documentId, status, remark: text }) =>
      verifyItdaDocument(documentId, { status, remark: text }),
    onSuccess: async (document, variables) => {
      setMessage({ tone: 'success', text: `${document.type} marked ${document.verifiedStatus}.` })
      setRemark('')
      const updated = await queryClient.fetchQuery({
        queryKey: ['itda-admin', 'application', selectedId],
        queryFn: () => fetchItdaApplication(selectedId),
      })
      const next = nextPendingDocument(updated, variables.documentId)
      if (next) setSelectedDocumentId(String(next._id))
      await refresh()
    },
    onError: (error) =>
      setMessage({ tone: 'error', text: errorText(error, 'The document could not be updated.') }),
  })

  const decide = useMutation({
    mutationFn: ({ id, action, remark: text }) =>
      forwardItdaApplication(id, { action, remark: text }),
    onSuccess: async (updated) => {
      setMessage({
        tone: 'success',
        text: `Application ${updated.applicationNo} is now ${statusLabel(updated.status)}.`,
      })
      setRemark('')
      await refresh()
    },
    onError: (error) =>
      setMessage({
        tone: 'error',
        text: errorText(error, 'The application could not be updated.'),
      }),
  })

  const bulkForward = useMutation({
    mutationFn: async (ids) => {
      const results = []
      for (const id of ids) {
        const item = items.find((candidate) => candidate.id === id)
        try {
          await forwardItdaApplication(id, { action: 'forward', remark: '' })
          results.push({ id, applicationNo: item?.applicationNo, ok: true })
        } catch (error) {
          results.push({
            id,
            applicationNo: item?.applicationNo,
            ok: false,
            reason: errorText(error, 'could not be forwarded'),
          })
        }
      }
      return results
    },
    onSuccess: async (results) => {
      const done = results.filter((result) => result.ok)
      const failed = results.filter((result) => !result.ok)
      setBulk(new Set())
      setMessage({
        tone: failed.length ? 'error' : 'success',
        text: [
          done.length
            ? `Forwarded ${done.length} application${done.length === 1 ? '' : 's'} to the State.`
            : '',
          ...failed.map((result) => `${result.applicationNo}: ${result.reason}`),
        ]
          .filter(Boolean)
          .join(' '),
      })
      await refresh()
    },
  })

  function move(step) {
    if (!items.length) return
    const index = items.findIndex((item) => item.id === selectedId)
    const next = items[(Math.max(0, index) + step + items.length) % items.length]
    setSelectedId(next.id)
    setAnnouncement(`${next.applicationNo}, ${next.student?.name || 'applicant'} selected`)
    window.document.getElementById(`review-item-${next.id}`)?.scrollIntoView?.({ block: 'nearest' })
  }

  function verifyCurrent(status) {
    setMessage(null)
    if (!currentDocument || !actionable) {
      setMessage({ tone: 'error', text: 'There is no document waiting for a decision here.' })
      return
    }
    if (currentDocument.verifiedStatus === 'verified') {
      setMessage({ tone: 'error', text: `${currentDocument.type} is already verified.` })
      return
    }
    if (status === 'rejected' && !remark.trim()) {
      setRemarkError('Write a remark (or pick a template) before rejecting a document.')
      remarkRef.current?.focus()
      return
    }
    setRemarkError('')
    verify.mutate({ documentId: currentDocument._id, status, remark: remark.trim() })
  }

  function decideCurrent(action) {
    setMessage(null)
    if (!application) return
    if (action === 'forward' && !forwardable) {
      setMessage({
        tone: 'error',
        text: 'Verify every document before forwarding. Only applications under review can be forwarded.',
      })
      return
    }
    if (action !== 'forward' && !remark.trim()) {
      setRemarkError('A remark is required to request more information or reject.')
      remarkRef.current?.focus()
      return
    }
    setRemarkError('')
    decide.mutate({ id: selectedId, action, remark: remark.trim() })
  }

  const handlers = useRef({})
  handlers.current = {
    next: () => move(1),
    previous: () => move(-1),
    verify: () => verifyCurrent('verified'),
    reject: () => verifyCurrent('rejected'),
    forward: () => decideCurrent('forward'),
    help: () => setHelpOpen(true),
  }
  useEffect(() => {
    function onKeyDown(event) {
      const action = shortcutFor(event)
      if (!action) return
      event.preventDefault()
      handlers.current[action]()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function chooseView(id) {
    const next = new URLSearchParams(searchParams)
    next.set('view', id)
    setSearchParams(next, { replace: true })
    if (!savedViews.some((view) => view.id === id)) {
      setSearch('')
      setFilters({ q: '', mandal: '', scheme: '' })
    }
  }

  function saveView(event) {
    event.preventDefault()
    const label = viewName.trim()
    if (!label) return
    const view = { id: `saved-${Date.now()}`, label, base: baseView.id, ...filters }
    const next = [...savedViews, view]
    setSavedViews(next)
    storeSavedViews(next)
    setSavingView(false)
    setViewName('')
    chooseView(view.id)
  }

  function deleteView(id) {
    const next = savedViews.filter((view) => view.id !== id)
    setSavedViews(next)
    storeSavedViews(next)
    if (viewId === id) chooseView('action')
  }

  const busy = verify.isPending || decide.isPending || bulkForward.isPending

  return (
    <div className="text-text-primary">
      <PageHeader
        eyebrow="ITDA workspace"
        title="Review desk"
        description="Work through the live queue: check each document, record remarks and forward complete applications to the State."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {liveStatus !== 'idle' && (
              <Badge variant={liveStatus === 'connected' ? 'success' : 'warning'}>
                {liveStatus === 'connected' ? 'Live queue' : `Queue ${liveStatus}`}
              </Badge>
            )}
            <Button variant="secondary" onClick={() => setHelpOpen(true)}>
              <Keyboard className="mr-2 inline h-4 w-4" aria-hidden="true" />
              Shortcuts
            </Button>
          </div>
        }
      />

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <div className="mt-4">
          <Toast
            variant={message.tone === 'error' ? 'error' : 'success'}
            title={message.tone === 'error' ? 'Action not completed' : 'Saved'}
            onDismiss={() => setMessage(null)}
          >
            {message.text}
          </Toast>
        </div>
      )}

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[20rem_minmax(0,1fr)_22rem]">
        {/* Queue */}
        <section
          aria-labelledby="queue-heading"
          className="grid gap-4 rounded-card border border-border bg-surface-raised p-4 shadow-card"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="queue-heading" className="text-base font-bold">
              Queue
            </h2>
            <span className="text-sm text-text-secondary">{items.length} shown</span>
          </div>
          <nav aria-label="Saved views">
            <ul className="flex flex-wrap gap-1.5">
              {[...builtInViews, ...savedViews].map((view) => (
                <li key={view.id} className="flex items-center">
                  <button
                    type="button"
                    aria-current={view.id === viewId ? 'true' : undefined}
                    onClick={() => chooseView(view.id)}
                    className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold text-text-secondary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-[current]:border-accent aria-[current]:bg-accent aria-[current]:text-on-accent"
                  >
                    {view.label}
                  </button>
                  {view.id.startsWith('saved-') && (
                    <button
                      type="button"
                      aria-label={`Delete saved view ${view.label}`}
                      onClick={() => deleteView(view.id)}
                      className="ml-0.5 grid h-9 w-9 place-items-center rounded-full text-text-secondary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <Input
            label="Search"
            type="search"
            maxLength={100}
            value={search}
            placeholder="Application, student or mobile"
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Mandal"
              value={filters.mandal}
              onChange={(event) =>
                setFilters((current) => ({ ...current, mandal: event.target.value }))
              }
              options={[{ value: '', label: 'All mandals' }, ...mandalOptions]}
            />
            <Select
              label="Scheme"
              value={filters.scheme}
              onChange={(event) =>
                setFilters((current) => ({ ...current, scheme: event.target.value }))
              }
              options={[{ value: '', label: 'All schemes' }, ...schemeOptions]}
            />
          </div>
          {savingView ? (
            <form className="grid gap-2" onSubmit={saveView}>
              <Input
                label="View name"
                value={viewName}
                maxLength={40}
                onChange={(event) => setViewName(event.target.value)}
                autoFocus
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={!viewName.trim()}>
                  Save view
                </Button>
                <Button variant="secondary" onClick={() => setSavingView(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <Button variant="secondary" onClick={() => setSavingView(true)}>
              Save these filters as a view
            </Button>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button
              variant="secondary"
              disabled={!readyItems.length || busy}
              onClick={() => setBulk(new Set(readyItems.map((item) => item.id)))}
            >
              Select all ready ({readyItems.length})
            </Button>
            <Button disabled={!bulk.size || busy} onClick={() => bulkForward.mutate([...bulk])}>
              {bulkForward.isPending ? 'Forwarding…' : `Forward selected (${bulk.size})`}
            </Button>
          </div>

          {queue.isLoading ? (
            <Skeleton lines={6} label="Loading the queue…" />
          ) : queue.isError ? (
            <p role="alert" className="rounded-control bg-danger/10 p-3 text-sm text-danger">
              {errorText(queue.error, 'The queue could not be loaded.')}{' '}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => queue.refetch()}
              >
                Try again
              </button>
            </p>
          ) : items.length ? (
            <ul
              aria-label="Applications in this view"
              className="-mx-1 grid max-h-[60vh] gap-2 overflow-y-auto px-1 py-1"
            >
              {items.map((item) => {
                const selected = item.id === selectedId
                const ready = canForward(item)
                return (
                  <li
                    key={item.id}
                    id={`review-item-${item.id}`}
                    className="flex items-stretch gap-2"
                  >
                    <input
                      type="checkbox"
                      className="mt-3 h-5 w-5 shrink-0 accent-forest-700"
                      aria-label={`Include ${item.applicationNo} in bulk forward`}
                      title={
                        ready
                          ? undefined
                          : 'Only fully verified applications under review can be bulk forwarded'
                      }
                      disabled={!ready || busy}
                      checked={bulk.has(item.id)}
                      onChange={(event) =>
                        setBulk((current) => {
                          const next = new Set(current)
                          if (event.target.checked) next.add(item.id)
                          else next.delete(item.id)
                          return next
                        })
                      }
                    />
                    <button
                      type="button"
                      aria-current={selected ? 'true' : undefined}
                      onClick={() => setSelectedId(item.id)}
                      className="min-w-0 flex-1 rounded-control border border-border bg-surface p-3 text-left text-sm hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-[current]:border-accent aria-[current]:ring-1 aria-[current]:ring-accent"
                    >
                      <span className="block whitespace-nowrap font-bold">
                        {item.applicationNo}
                      </span>
                      <span className="mt-1 block truncate font-semibold">
                        {item.student?.name || 'Unknown applicant'}
                      </span>
                      <span className="block truncate text-xs text-text-secondary">
                        {item.scheme?.title || 'No scheme'} · {item.mandal}
                      </span>
                      <span className="mt-1 block text-xs text-text-secondary">
                        {item.verifiedDocumentCount}/{item.documentCount} documents verified
                        {ready ? ' · ready to forward' : ''}
                      </span>
                      <StatusPill
                        className="mt-2"
                        variant={statusVariant(item.status)}
                        label={statusLabel(item.status)}
                      />
                    </button>
                    {actionableStatuses.includes(item.status) && (
                      <Button
                        variant={ready ? 'primary' : 'secondary'}
                        aria-label={`Forward ${item.applicationNo} to State`}
                        title={
                          ready
                            ? 'Forward to State'
                            : item.status === 'submitted'
                              ? 'Verify a document to start ITDA review.'
                              : item.documentCount === 0
                                ? 'The student must upload at least one document.'
                                : 'Verify every submitted document before forwarding.'
                        }
                        disabled={busy || !ready}
                        onClick={() => {
                          setMessage(null)
                          decide.mutate({ id: item.id, action: 'forward', remark: '' })
                        }}
                      >
                        Forward to State
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState
              heading="Nothing in this view"
              description="New submissions appear here as soon as students send them."
              pattern="woven"
              headingLevel={3}
            />
          )}
        </section>

        {/* Document viewer */}
        <section
          aria-labelledby="viewer-heading"
          className="grid min-w-0 gap-3 rounded-card border border-border bg-surface-raised p-4 shadow-card"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="viewer-heading" className="text-base font-bold">
              {currentDocument ? currentDocument.type : 'Document viewer'}
            </h2>
            {currentDocument && (
              <StatusPill
                variant={statusVariant(currentDocument.verifiedStatus)}
                label={statusLabel(currentDocument.verifiedStatus)}
              />
            )}
          </div>
          {selectedId && detail.isLoading ? (
            <Skeleton lines={8} label="Loading application…" />
          ) : (
            <DocumentViewer document={currentDocument} studentName={studentName} />
          )}
          {currentDocument && actionable && (
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy || currentDocument.verifiedStatus === 'verified'}
                onClick={() => verifyCurrent('verified')}
              >
                Verify document <Kbd>V</Kbd>
              </Button>
              <Button
                variant="danger"
                disabled={busy || currentDocument.verifiedStatus === 'verified'}
                onClick={() => verifyCurrent('rejected')}
              >
                Reject document <Kbd>R</Kbd>
              </Button>
            </div>
          )}
        </section>

        {/* Checklist, remarks and decision */}
        <aside aria-label="Application review" className="grid gap-4">
          {!selectedItem ? (
            <EmptyState
              heading="No application selected"
              description="Choose an application from the queue, or press J."
              headingLevel={2}
            />
          ) : detail.isError ? (
            <p role="alert" className="rounded-control bg-danger/10 p-3 text-sm text-danger">
              {errorText(detail.error, 'This application could not be loaded.')}
            </p>
          ) : application ? (
            <>
              <section
                aria-labelledby="applicant-heading"
                className="rounded-card border border-border bg-surface-raised p-4 shadow-card"
              >
                <h2 id="applicant-heading" className="text-base font-bold">
                  {application.applicationNo}
                </h2>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-text-secondary">Applicant</dt>
                  <dd className="font-semibold">{studentName || 'Unknown'}</dd>
                  <dt className="text-text-secondary">Scheme</dt>
                  <dd>{application.schemeId?.title || '—'}</dd>
                  <dt className="text-text-secondary">Location</dt>
                  <dd>
                    {selectedItem.mandal} / {selectedItem.village}
                  </dd>
                  <dt className="text-text-secondary">Status</dt>
                  <dd>
                    <StatusPill
                      variant={statusVariant(application.status)}
                      label={statusLabel(application.status)}
                    />
                  </dd>
                </dl>
                <Link
                  to={`/itda-admin/applications/${encodeURIComponent(selectedId)}`}
                  className="mt-3 inline-block text-sm font-semibold text-accent underline"
                >
                  Open full application page
                </Link>
              </section>

              <section
                aria-labelledby="checklist-heading"
                className="rounded-card border border-border bg-surface-raised p-4 shadow-card"
              >
                <h2 id="checklist-heading" className="text-base font-bold">
                  Checklist
                </h2>
                <ul className="mt-3 grid gap-2">
                  {checklist.map((row) => (
                    <li key={row.key}>
                      {row.document ? (
                        <button
                          type="button"
                          aria-current={
                            String(row.document._id) === String(currentDocument?._id)
                              ? 'true'
                              : undefined
                          }
                          onClick={() => setSelectedDocumentId(String(row.document._id))}
                          className="flex w-full items-center justify-between gap-2 rounded-control border border-border px-3 py-2 text-left text-sm hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-[current]:border-accent"
                        >
                          <span className="min-w-0">
                            <span className="block font-semibold">{row.type}</span>
                            {row.document.remark && (
                              <span className="block truncate text-xs text-text-secondary">
                                {row.document.remark}
                              </span>
                            )}
                          </span>
                          <StatusPill
                            variant={statusVariant(row.document.verifiedStatus)}
                            label={statusLabel(row.document.verifiedStatus)}
                          />
                        </button>
                      ) : (
                        <p className="flex items-center justify-between gap-2 rounded-control border border-dashed border-border px-3 py-2 text-sm">
                          <span className="font-semibold">{row.type}</span>
                          <Badge variant="danger">Not uploaded</Badge>
                        </p>
                      )}
                    </li>
                  ))}
                  <li className="flex items-center justify-between gap-2 px-1 pt-1 text-sm">
                    <span>All documents verified</span>
                    <Badge variant={allVerified ? 'success' : 'warning'}>
                      {allVerified ? 'Yes' : 'Not yet'}
                    </Badge>
                  </li>
                </ul>
              </section>

              <section
                aria-labelledby="remarks-heading"
                className="grid gap-3 rounded-card border border-border bg-surface-raised p-4 shadow-card"
              >
                <h2 id="remarks-heading" className="text-base font-bold">
                  Remarks
                </h2>
                <Select
                  label="Insert a template"
                  value=""
                  onChange={(event) => {
                    const template = remarkTemplates.find((item) => item.id === event.target.value)
                    if (template) {
                      setRemark(template.text)
                      setRemarkError('')
                    }
                  }}
                  options={[
                    { value: '', label: 'Choose a template…' },
                    ...remarkTemplates.map((template) => ({
                      value: template.id,
                      label: template.label,
                    })),
                  ]}
                />
                <div className="grid gap-1.5">
                  <label htmlFor="review-remark" className="text-sm font-semibold">
                    Remark
                  </label>
                  <textarea
                    id="review-remark"
                    ref={remarkRef}
                    value={remark}
                    maxLength={2000}
                    aria-invalid={remarkError ? true : undefined}
                    aria-describedby={remarkError ? 'review-remark-error' : 'review-remark-hint'}
                    onChange={(event) => {
                      setRemark(event.target.value)
                      if (event.target.value.trim()) setRemarkError('')
                    }}
                    className="min-h-28 rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  />
                  {remarkError ? (
                    <p
                      id="review-remark-error"
                      role="alert"
                      className="text-sm font-semibold text-danger"
                    >
                      {remarkError}
                    </p>
                  ) : (
                    <p id="review-remark-hint" className="text-xs text-text-secondary">
                      Required to reject a document, request more information or reject the
                      application. The student sees it.
                    </p>
                  )}
                </div>
              </section>

              <section
                aria-labelledby="decision-heading"
                className="grid gap-2 rounded-card border border-border bg-surface-raised p-4 shadow-card"
              >
                <h2 id="decision-heading" className="text-base font-bold">
                  Decision
                </h2>
                <Button disabled={busy || !forwardable} onClick={() => decideCurrent('forward')}>
                  Forward to State <Kbd>F</Kbd>
                </Button>
                {!forwardable && actionable && (
                  <p className="text-xs text-text-secondary">
                    Forwarding unlocks once every document is verified.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    disabled={busy || application.status !== 'under_itda_review'}
                    onClick={() => decideCurrent('more_info_needed')}
                  >
                    Ask for more info
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busy || application.status !== 'under_itda_review'}
                    onClick={() => decideCurrent('itda_rejected')}
                  >
                    Reject application
                  </Button>
                </div>
              </section>

              {application.statusHistory?.length > 0 && (
                <section
                  aria-labelledby="history-heading"
                  className="rounded-card border border-border bg-surface-raised p-4 shadow-card"
                >
                  <h2 id="history-heading" className="mb-3 text-base font-bold">
                    History
                  </h2>
                  <Timeline
                    label="Application history"
                    items={[...application.statusHistory].reverse().map((entry, index) => ({
                      id: `${entry.at}-${index}`,
                      title: statusLabel(entry.status),
                      description: [entry.by?.fullName || entry.by?.name, entry.remark]
                        .filter(Boolean)
                        .join(' · '),
                      date: entry.at,
                      dateLabel: dateLabel(entry.at),
                    }))}
                  />
                </section>
              )}
            </>
          ) : (
            <Skeleton lines={8} label="Loading application…" />
          )}
        </aside>
      </div>

      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="Keyboard shortcuts">
        <p className="text-sm text-text-secondary">
          Shortcuts work when you are not typing in a field.
        </p>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {shortcuts.map(([key, description]) => (
            <div key={key} className="contents">
              <dt>
                <Kbd>{key}</Kbd>
              </dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </div>
  )
}
