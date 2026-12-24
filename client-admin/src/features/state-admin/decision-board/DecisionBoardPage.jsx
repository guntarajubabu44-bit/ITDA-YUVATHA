import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Badge,
  Button,
  Drawer,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatusPill,
  Timeline,
  Toast,
} from '@yuvatha/ui'
import {
  decideStateApplication,
  downloadStateDistrictReport,
  fetchStateApplication,
  fetchStateApplications,
  fetchStateDistrictReport,
  fetchStateReviewFilters,
} from '../api'
import { useThemeStore } from '../../workspace/theme'
import { DistrictMap } from './DistrictMap'

export const boardColumns = [
  { status: 'itda_verified', title: 'Awaiting decision', variant: 'pending' },
  { status: 'state_approved', title: 'Approved', variant: 'approved' },
  { status: 'state_rejected', title: 'Rejected', variant: 'rejected' },
]

const metrics = [
  { value: 'itda_verified', label: 'Awaiting decision' },
  { value: 'state_approved', label: 'Approved' },
  { value: 'state_rejected', label: 'Rejected' },
  { value: 'total', label: 'All applications' },
]

function errorText(error, fallback) {
  return error?.userMessage || error?.response?.data?.message || error?.message || fallback
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function csvCell(value) {
  let text = value === undefined || value === null ? '' : String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function boardCsv(columns) {
  const header = [
    'column',
    'application_no',
    'student',
    'scheme',
    'district',
    'itda',
    'forwarded_at',
  ]
  const lines = [header.map(csvCell).join(',')]
  for (const column of columns) {
    for (const item of column.items) {
      lines.push(
        [
          column.title,
          item.applicationNo,
          item.student?.name,
          item.scheme?.title,
          item.district?.name,
          item.itda?.name,
          item.forwardedAt,
        ]
          .map(csvCell)
          .join(','),
      )
    }
  }
  return `${lines.join('\r\n')}\r\n`
}

function DecisionDrawer({ applicationId, presetDecision, onClose, onDecided }) {
  const queryClient = useQueryClient()
  const [decision, setDecision] = useState(presetDecision || 'approve')
  const [remark, setRemark] = useState('')
  const [error, setError] = useState('')
  const detail = useQuery({
    queryKey: ['state-admin', 'application', applicationId],
    queryFn: () => fetchStateApplication(applicationId),
    enabled: Boolean(applicationId),
  })
  const application = detail.data
  useEffect(() => {
    setDecision(presetDecision || 'approve')
    setRemark('')
    setError('')
  }, [applicationId, presetDecision])

  const decide = useMutation({
    mutationFn: () => decideStateApplication(applicationId, { decision, remark: remark.trim() }),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ['state-admin'] })
      onDecided(updated)
    },
    onError: (mutationError) =>
      setError(errorText(mutationError, 'The decision could not be saved.')),
  })

  const decidable = application?.status === 'itda_verified'
  const student = application?.studentId
  const profile = application?.studentProfile

  function submit(event) {
    event.preventDefault()
    setError('')
    if (decision === 'reject' && !remark.trim()) {
      setError('A remark is required when rejecting an application.')
      return
    }
    decide.mutate()
  }

  return (
    <Drawer
      open={Boolean(applicationId)}
      onClose={onClose}
      title={application?.applicationNo || 'Application'}
    >
      {detail.isLoading ? (
        <Skeleton lines={8} label="Loading application…" />
      ) : detail.isError ? (
        <p role="alert" className="rounded-control bg-danger/10 p-3 text-sm text-danger">
          {errorText(detail.error, 'This application could not be loaded.')}
        </p>
      ) : application ? (
        <div className="grid gap-5 text-sm">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-text-secondary">Applicant</dt>
            <dd className="font-semibold">{student?.fullName || student?.name || 'Unknown'}</dd>
            <dt className="text-text-secondary">Scheme</dt>
            <dd>{application.schemeId?.title || '—'}</dd>
            <dt className="text-text-secondary">District</dt>
            <dd>{application.districtId?.name || '—'}</dd>
            <dt className="text-text-secondary">ITDA</dt>
            <dd>{application.itdaId?.name || '—'}</dd>
            <dt className="text-text-secondary">Category</dt>
            <dd>{profile?.category || '—'}</dd>
            <dt className="text-text-secondary">Status</dt>
            <dd>{application.status.replaceAll('_', ' ')}</dd>
          </dl>
          <section aria-labelledby="drawer-documents">
            <h3 id="drawer-documents" className="font-bold">
              Documents
            </h3>
            <ul className="mt-2 grid gap-1">
              {(application.documents || []).map((document) => (
                <li key={document._id} className="flex items-center justify-between gap-2">
                  <span>{document.type}</span>
                  <StatusPill
                    variant={
                      document.verifiedStatus === 'verified'
                        ? 'approved'
                        : document.verifiedStatus === 'rejected'
                          ? 'rejected'
                          : 'pending'
                    }
                    label={document.verifiedStatus}
                  />
                </li>
              ))}
            </ul>
          </section>
          {application.itdaVerificationRemarks?.length > 0 && (
            <section aria-labelledby="drawer-remarks">
              <h3 id="drawer-remarks" className="mb-2 font-bold">
                ITDA remarks
              </h3>
              <Timeline
                label="ITDA remarks"
                items={application.itdaVerificationRemarks.map((entry, index) => ({
                  id: `${entry.at}-${index}`,
                  title: [entry.documentType, entry.status.replaceAll('_', ' ')]
                    .filter(Boolean)
                    .join(': '),
                  description: [entry.by?.name, entry.remark].filter(Boolean).join(' · '),
                  date: entry.at,
                  dateLabel: entry.at ? new Date(entry.at).toLocaleString() : '',
                }))}
              />
            </section>
          )}
          {decidable ? (
            <form className="grid gap-3 border-t border-border pt-4" onSubmit={submit}>
              <fieldset className="grid gap-2">
                <legend className="mb-1 font-bold">Decision</legend>
                {[
                  ['approve', 'Approve'],
                  ['reject', 'Reject'],
                ].map(([value, label]) => (
                  <label key={value} className="flex min-h-10 items-center gap-2">
                    <input
                      type="radio"
                      name="state-decision"
                      value={value}
                      checked={decision === value}
                      onChange={() => setDecision(value)}
                      className="h-5 w-5 accent-forest-700"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <div className="grid gap-1.5">
                <label htmlFor="decision-remark" className="font-semibold">
                  Remark {decision === 'reject' ? '(required)' : '(optional)'}
                </label>
                <textarea
                  id="decision-remark"
                  value={remark}
                  maxLength={3000}
                  onChange={(event) => setRemark(event.target.value)}
                  className="min-h-24 rounded-control border border-border-strong bg-surface px-3 py-2 text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                />
              </div>
              {error && (
                <p role="alert" className="rounded-control bg-danger/10 p-3 text-danger">
                  {error}
                </p>
              )}
              <Button
                type="submit"
                variant={decision === 'reject' ? 'danger' : 'primary'}
                disabled={decide.isPending}
              >
                {decide.isPending
                  ? 'Saving…'
                  : decision === 'reject'
                    ? 'Reject application'
                    : 'Approve application'}
              </Button>
            </form>
          ) : (
            <p className="rounded-control bg-surface-muted p-3">
              This application already has a State decision.
            </p>
          )}
          <Link
            to={`/state-admin/applications/${encodeURIComponent(applicationId)}`}
            className="font-semibold text-accent underline"
          >
            Open full application with documents
          </Link>
        </div>
      ) : null}
    </Drawer>
  )
}

export default function DecisionBoardPage() {
  const theme = useThemeStore((state) => state.theme)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ q: '', district: '', itda: '', scheme: '' })
  const [metric, setMetric] = useState('itda_verified')
  const [open, setOpen] = useState(null)
  const [dropTarget, setDropTarget] = useState('')
  const [message, setMessage] = useState(null)
  const [exporting, setExporting] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(
      () => setFilters((current) => ({ ...current, q: search.trim() })),
      250,
    )
    return () => window.clearTimeout(timer)
  }, [search])

  const reviewFilters = useQuery({
    queryKey: ['state-admin', 'review-filters'],
    queryFn: fetchStateReviewFilters,
  })
  const report = useQuery({
    queryKey: ['state-admin', 'report', 'district-wise'],
    queryFn: fetchStateDistrictReport,
  })
  const params = {
    review: 'true',
    limit: 50,
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.district ? { district: filters.district } : {}),
    ...(filters.itda ? { itda: filters.itda } : {}),
    ...(filters.scheme ? { scheme: filters.scheme } : {}),
  }
  const columnQueries = useQueries({
    queries: boardColumns.map((column) => ({
      queryKey: ['state-admin', 'applications', 'board', column.status, params],
      queryFn: () => fetchStateApplications({ ...params, status: column.status }),
      placeholderData: (previous) => previous,
    })),
  })
  const columns = boardColumns.map((column, index) => ({
    ...column,
    query: columnQueries[index],
    items: columnQueries[index].data?.items || [],
    total: columnQueries[index].data?.pagination?.total ?? 0,
  }))

  const schemes = useMemo(() => {
    const seen = new Map()
    for (const column of columns) {
      for (const item of column.items) if (item.scheme) seen.set(item.scheme.id, item.scheme.title)
    }
    return [...seen].map(([value, label]) => ({ value, label }))
    // Recompute only when the loaded cards change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnQueries.map((query) => query.dataUpdatedAt).join()])

  const itdaOptions = (reviewFilters.data?.itdas || []).filter(
    (itda) => !filters.district || itda.districtId === filters.district,
  )
  const metricLabel = metrics.find((item) => item.value === metric)?.label || ''
  const mapDistricts = (report.data?.districts || []).map((district) => ({
    districtId: district.districtId,
    districtName: district.districtName,
    count: metric === 'total' ? district.total : district.byStatus?.[metric] || 0,
  }))

  function setFilter(key, value) {
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === 'district' ? { itda: '' } : {}),
    }))
  }

  async function exportReport(format) {
    setExporting(format)
    setMessage(null)
    try {
      if (format === 'board') {
        saveBlob(new Blob([boardCsv(columns)], { type: 'text/csv' }), 'decision-board.csv')
      } else {
        const blob = await downloadStateDistrictReport(format)
        saveBlob(blob, `district-report.${format}`)
      }
      setMessage({ tone: 'success', text: 'Your download has started.' })
    } catch (error) {
      setMessage({ tone: 'error', text: errorText(error, 'The report could not be downloaded.') })
    } finally {
      setExporting('')
    }
  }

  function onDrop(event, status) {
    event.preventDefault()
    setDropTarget('')
    const id = event.dataTransfer.getData('text/plain')
    if (!id || status === 'itda_verified') return
    const awaiting = columns[0].items.some((item) => item.id === id)
    if (!awaiting) return
    setOpen({ id, decision: status === 'state_approved' ? 'approve' : 'reject' })
  }

  return (
    <div className="text-text-primary">
      <PageHeader
        eyebrow="State workspace"
        title="Decision board"
        description="Applications the ITDAs have verified, by decision. Open a card to approve or reject it, or drag it to a column."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={Boolean(exporting)}
              onClick={() => exportReport('csv')}
            >
              <Download className="mr-2 inline h-4 w-4" aria-hidden="true" />
              District report (CSV)
            </Button>
            <Button
              variant="secondary"
              disabled={Boolean(exporting)}
              onClick={() => exportReport('pdf')}
            >
              <Download className="mr-2 inline h-4 w-4" aria-hidden="true" />
              District report (PDF)
            </Button>
            <Button
              variant="secondary"
              disabled={Boolean(exporting)}
              onClick={() => exportReport('board')}
            >
              <Download className="mr-2 inline h-4 w-4" aria-hidden="true" />
              This board (CSV)
            </Button>
          </div>
        }
      />
      {message && (
        <div className="mt-4">
          <Toast
            variant={message.tone === 'error' ? 'error' : 'success'}
            title={message.tone === 'error' ? 'Not completed' : 'Done'}
            onDismiss={() => setMessage(null)}
          >
            {message.text}
          </Toast>
        </div>
      )}

      <section
        aria-labelledby="board-filters"
        className="mt-5 rounded-card border border-border bg-surface-raised p-4 shadow-card"
      >
        <h2 id="board-filters" className="sr-only">
          Filters
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Input
            label="Search"
            type="search"
            maxLength={100}
            value={search}
            placeholder="Application, student or mobile"
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            label="District"
            value={filters.district}
            onChange={(event) => setFilter('district', event.target.value)}
            options={[
              { value: '', label: 'All districts' },
              ...(reviewFilters.data?.districts || []).map((district) => ({
                value: district.id,
                label: district.name,
              })),
            ]}
          />
          <Select
            label="ITDA"
            value={filters.itda}
            onChange={(event) => setFilter('itda', event.target.value)}
            options={[
              { value: '', label: 'All ITDAs' },
              ...itdaOptions.map((itda) => ({ value: itda.id, label: itda.name })),
            ]}
          />
          <Select
            label="Scheme"
            value={filters.scheme}
            onChange={(event) => setFilter('scheme', event.target.value)}
            options={[{ value: '', label: 'All schemes' }, ...schemes]}
          />
        </div>
      </section>

      <section aria-labelledby="board-heading" className="mt-5">
        <h2 id="board-heading" className="sr-only">
          Applications by decision
        </h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {columns.map((column) => (
            <section
              key={column.status}
              aria-labelledby={`column-${column.status}`}
              onDragOver={(event) => {
                if (column.status === 'itda_verified') return
                event.preventDefault()
                setDropTarget(column.status)
              }}
              onDragLeave={() => setDropTarget('')}
              onDrop={(event) => onDrop(event, column.status)}
              className={`flex min-h-64 flex-col rounded-card border bg-surface-muted p-3 ${dropTarget === column.status ? 'border-accent ring-2 ring-accent' : 'border-border'}`}
            >
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <h3 id={`column-${column.status}`} className="font-bold">
                  {column.title}
                </h3>
                <Badge
                  variant={
                    column.variant === 'approved'
                      ? 'success'
                      : column.variant === 'rejected'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  <span className="sr-only">Total </span>
                  {column.total}
                </Badge>
              </div>
              {column.query.isLoading ? (
                <Skeleton lines={4} label={`Loading ${column.title.toLocaleLowerCase()}…`} />
              ) : column.query.isError ? (
                <p role="alert" className="text-sm text-danger">
                  {errorText(column.query.error, 'Could not load this column.')}
                </p>
              ) : column.items.length ? (
                <ul
                  aria-labelledby={`column-${column.status}`}
                  className="grid max-h-[32rem] gap-2 overflow-y-auto"
                >
                  {column.items.map((item) => (
                    <li
                      key={item.id}
                      draggable={column.status === 'itda_verified'}
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/plain', item.id)
                        event.dataTransfer.effectAllowed = 'move'
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setOpen({ id: item.id, decision: 'approve' })}
                        className="w-full rounded-control border border-border bg-surface-raised p-3 text-left text-sm shadow-sm hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-bold">{item.applicationNo}</span>
                          {item.autoDecided && <Badge variant="info">Auto-forwarded</Badge>}
                        </span>
                        <span className="mt-1 block truncate font-semibold">
                          {item.student?.name || 'Unknown applicant'}
                        </span>
                        <span className="block truncate text-xs text-text-secondary">
                          {item.scheme?.title}
                        </span>
                        <span className="block truncate text-xs text-text-secondary">
                          {[item.district?.name, item.itda?.name].filter(Boolean).join(' · ')}
                        </span>
                      </button>
                    </li>
                  ))}
                  {column.total > column.items.length && (
                    <li className="px-1 text-xs text-text-secondary">
                      Showing {column.items.length} of {column.total}.{' '}
                      <Link
                        to="/state-admin/applications"
                        className="font-semibold text-accent underline"
                      >
                        See all
                      </Link>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="px-1 text-sm text-text-secondary">No applications here.</p>
              )}
            </section>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="map-heading"
        className="mt-5 rounded-card border border-border bg-surface-raised p-4 shadow-card"
      >
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="map-heading" className="text-base font-bold">
              Districts
            </h2>
            <p className="text-sm text-text-secondary">
              Choose a district to filter the board. Choose it again to clear.
            </p>
          </div>
          <div className="w-56">
            <Select
              label="Shade by"
              value={metric}
              onChange={(event) => setMetric(event.target.value)}
              options={metrics}
            />
          </div>
        </div>
        {report.isLoading ? (
          <Skeleton lines={6} label="Loading district counts…" />
        ) : report.isError ? (
          <p role="alert" className="text-sm text-danger">
            {errorText(report.error, 'District counts could not be loaded.')}
          </p>
        ) : (
          <DistrictMap
            districts={mapDistricts}
            selectedId={filters.district}
            metricLabel={metricLabel}
            theme={theme}
            onSelect={(id) => setFilter('district', filters.district === id ? '' : id)}
          />
        )}
      </section>

      <DecisionDrawer
        applicationId={open?.id || ''}
        presetDecision={open?.decision}
        onClose={() => setOpen(null)}
        onDecided={(updated) => {
          setOpen(null)
          setMessage({
            tone: 'success',
            text: `Application ${updated.applicationNo} is now ${updated.status.replaceAll('_', ' ')}.`,
          })
        }}
      />
    </div>
  )
}
