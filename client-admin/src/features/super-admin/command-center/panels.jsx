import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, Button, DatePicker, Dialog, Input, Select, Skeleton, StatusPill } from '@yuvatha/ui'
import api from '../../../services/axios'
import { useAdminRealtime } from '../../realtime/AdminRealtimeProvider'
import {
  downloadSuperAuditCsv,
  fetchSuperAdmins,
  fetchSuperAnalytics,
  fetchSuperAuditLogs,
  setSuperAdminStatus,
} from '../api'

export function errorText(error, fallback) {
  return error?.userMessage || error?.response?.data?.message || error?.message || fallback
}

export function Panel({ id, title, description, actions, children }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-24 rounded-card border border-border bg-surface-raised p-4 text-text-primary shadow-card sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`${id}-heading`} className="text-base font-bold">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-text-secondary">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

function timeLabel(value) {
  return value ? new Date(value).toLocaleTimeString() : ''
}

const kpis = [
  ['totalStudents', 'Verified students'],
  ['totalApplications', 'Applications'],
  ['activeSchemes', 'Active schemes'],
  ['totalAdmins', 'Administrators'],
]

export function LiveKpis() {
  const analytics = useQuery({
    queryKey: ['super-admin', 'analytics'],
    queryFn: fetchSuperAnalytics,
    refetchInterval: 60_000,
  })
  const data = analytics.data
  const statusTotal = (data?.applicationsByStatus || []).reduce((sum, item) => sum + item.count, 0)
  const trend = data?.monthlyTrend || []
  const peak = Math.max(1, ...trend.map((month) => month.applications))

  return (
    <Panel
      id="live-kpis"
      title="Live figures"
      description={
        analytics.dataUpdatedAt ? `Updated ${timeLabel(analytics.dataUpdatedAt)}` : undefined
      }
    >
      {analytics.isLoading ? (
        <Skeleton lines={4} label="Loading figures…" />
      ) : analytics.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorText(analytics.error, 'Figures could not be loaded.')}
        </p>
      ) : (
        <div className="grid gap-5">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map(([key, label]) => (
              <div key={key} className="rounded-control border border-border bg-surface p-4">
                <dt className="text-sm text-text-secondary">{label}</dt>
                <dd className="mt-1 text-3xl font-extrabold tabular-nums" data-kpi={key}>
                  {(data[key] ?? 0).toLocaleString()}
                </dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold">Applications by status</h3>
              <ul className="grid gap-1.5">
                {(data.applicationsByStatus || []).map((item) => (
                  <li
                    key={item.status}
                    className="grid grid-cols-[9rem_1fr_3rem] items-center gap-2 text-sm"
                  >
                    <span className="truncate capitalize">
                      {String(item.status).replaceAll('_', ' ')}
                    </span>
                    <span
                      className="h-2 overflow-hidden rounded-full bg-surface-muted"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full rounded-full bg-accent"
                        style={{ width: `${statusTotal ? (item.count / statusTotal) * 100 : 0}%` }}
                      />
                    </span>
                    <span className="text-right font-semibold tabular-nums">{item.count}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Applications in the last 12 months</h3>
              <ol className="flex h-28 items-end gap-1" aria-label="Applications per month">
                {trend.map((month) => (
                  <li key={month.month} className="flex flex-1 flex-col items-center gap-1">
                    <span
                      className="w-full rounded-t bg-accent/80"
                      style={{ height: `${Math.max(2, (month.applications / peak) * 88)}px` }}
                      aria-hidden="true"
                    />
                    <span className="text-[10px] text-text-secondary">
                      <span aria-hidden="true">{month.label.slice(0, 1)}</span>
                      <span className="sr-only">
                        {month.label}: {month.applications}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </Panel>
  )
}

const entities = [
  '',
  'Application',
  'Document',
  'EligibilityCertificate',
  'Scheme',
  'User',
  'Notification',
  'Itda',
  'District',
  'Mandal',
  'State',
]

export function AuditStream() {
  const [action, setAction] = useState('')
  const [debouncedAction, setDebouncedAction] = useState('')
  const [entity, setEntity] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [paused, setPaused] = useState(false)
  const [exportError, setExportError] = useState('')
  const seen = useRef(new Set())
  const [fresh, setFresh] = useState(() => new Set())

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedAction(action.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [action])

  const params = {
    limit: 25,
    ...(debouncedAction ? { action: debouncedAction } : {}),
    ...(entity ? { entity } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }
  const audit = useQuery({
    queryKey: ['super-admin', 'audit-logs', 'stream', params],
    queryFn: () => fetchSuperAuditLogs(params),
    refetchInterval: paused ? false : 15_000,
    placeholderData: (previous) => previous,
  })
  const items = useMemo(() => audit.data?.items || [], [audit.data])

  // Mark entries that arrived since the last refresh, so a live stream is easy to follow.
  useEffect(() => {
    if (!items.length) return
    const first = seen.current.size === 0
    const arrived = new Set()
    for (const item of items) {
      const id = String(item._id)
      if (!seen.current.has(id)) {
        if (!first) arrived.add(id)
        seen.current.add(id)
      }
    }
    setFresh(arrived)
  }, [items])

  async function exportCsv() {
    setExportError('')
    try {
      const blob = await downloadSuperAuditCsv(params)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'audit-log.csv'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setExportError(errorText(error, 'The audit log could not be exported.'))
    }
  }

  return (
    <Panel
      id="audit-stream"
      title="Audit stream"
      description="Every administrative action, newest first. Refreshes on its own while live."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            aria-pressed={paused}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? 'Resume live updates' : 'Pause live updates'}
          </Button>
          <Button variant="secondary" onClick={exportCsv}>
            <Download className="mr-2 inline h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Action contains"
          value={action}
          maxLength={120}
          onChange={(event) => setAction(event.target.value)}
          placeholder="e.g. scheme.create"
        />
        <Select
          label="Entity"
          value={entity}
          onChange={(event) => setEntity(event.target.value)}
          options={entities.map((value) => ({ value, label: value || 'All entities' }))}
        />
        <DatePicker
          label="From"
          value={from}
          max={to || undefined}
          onChange={(event) => setFrom(event.target.value)}
        />
        <DatePicker
          label="To"
          value={to}
          min={from || undefined}
          onChange={(event) => setTo(event.target.value)}
        />
      </div>
      {exportError && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {exportError}
        </p>
      )}
      <div className="mt-4">
        {audit.isLoading ? (
          <Skeleton lines={5} label="Loading the audit log…" />
        ) : audit.isError ? (
          <p role="alert" className="text-sm text-danger">
            {errorText(audit.error, 'The audit log could not be loaded.')}
          </p>
        ) : items.length ? (
          <ol
            aria-label="Audit entries"
            className="grid max-h-[28rem] gap-1 overflow-y-auto"
            tabIndex={0}
          >
            {items.map((item) => (
              <li
                key={item._id}
                className="grid gap-1 rounded-control border border-border bg-surface px-3 py-2 text-sm sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-center"
              >
                <time
                  dateTime={item.timestamp}
                  className="text-xs tabular-nums text-text-secondary"
                >
                  {new Date(item.timestamp).toLocaleString()}
                </time>
                <span className="min-w-0">
                  <span className="font-mono text-xs font-semibold">{item.action}</span>{' '}
                  <span className="text-text-secondary">
                    on {item.entity}
                    {item.actor?.name ? ` by ${item.actor.name}` : ''}
                  </span>
                </span>
                {fresh.has(String(item._id)) && <Badge variant="info">New</Badge>}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-text-secondary">No audit entries match these filters.</p>
        )}
      </div>
      <p className="mt-3 text-sm">
        <Link to="/super-admin/audit" className="font-semibold text-accent underline">
          Open the full audit log
        </Link>
      </p>
    </Panel>
  )
}

const roleLabels = {
  super_admin: 'Super admin',
  state_admin: 'State admin',
  itda_admin: 'ITDA admin',
}

export function AdminRoster() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [role, setRole] = useState('')
  const [pending, setPending] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const params = { limit: 8, ...(term ? { search: term } : {}), ...(role ? { role } : {}) }
  const admins = useQuery({
    queryKey: ['super-admin', 'admins', 'roster', params],
    queryFn: () => fetchSuperAdmins(params),
    placeholderData: (previous) => previous,
  })
  const change = useMutation({
    mutationFn: ({ admin, status }) => setSuperAdminStatus(admin.id, status),
    onSuccess: async (_data, { admin, status }) => {
      setMessage(`${admin.name} is now ${status === 'blocked' ? 'deactivated' : 'active'}.`)
      setPending(null)
      await queryClient.invalidateQueries({ queryKey: ['super-admin', 'admins'] })
    },
    onError: (error) => {
      setMessage(errorText(error, 'The administrator could not be updated.'))
      setPending(null)
    },
  })

  return (
    <Panel
      id="admin-roster"
      title="Administrators"
      description="Activate or deactivate accounts. Create and edit them on the full page."
      actions={
        <Link
          to="/super-admin/admins"
          className="inline-flex min-h-touch items-center rounded-xl border border-border px-4 text-sm font-semibold hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          Manage all administrators
        </Link>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Search administrators"
          type="search"
          value={search}
          maxLength={120}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          label="Role"
          value={role}
          onChange={(event) => setRole(event.target.value)}
          options={[
            { value: '', label: 'All roles' },
            ...Object.entries(roleLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
      </div>
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
      <div className="mt-4">
        {admins.isLoading ? (
          <Skeleton lines={4} label="Loading administrators…" />
        ) : admins.isError ? (
          <p role="alert" className="text-sm text-danger">
            {errorText(admins.error, 'Administrators could not be loaded.')}
          </p>
        ) : admins.data?.items?.length ? (
          <ul className="divide-y divide-border" aria-label="Administrators">
            {admins.data.items.map((admin) => (
              <li
                key={admin.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm sm:flex-nowrap"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{admin.name}</span>
                  <span className="block text-xs text-text-secondary">
                    {roleLabels[admin.role] || admin.role}
                    {admin.assignedItdaName
                      ? ` · ${admin.assignedItdaName}`
                      : admin.assignedStateName
                        ? ` · ${admin.assignedStateName}`
                        : ''}
                    {admin.lastLogin
                      ? ` · last sign-in ${new Date(admin.lastLogin).toLocaleDateString()}`
                      : ''}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <StatusPill
                    variant={admin.status === 'blocked' ? 'rejected' : 'approved'}
                    label={admin.status === 'blocked' ? 'Deactivated' : 'Active'}
                  />
                  <Button
                    variant="secondary"
                    disabled={change.isPending}
                    onClick={() =>
                      setPending({
                        admin,
                        status: admin.status === 'blocked' ? 'active' : 'blocked',
                      })
                    }
                  >
                    {admin.status === 'blocked' ? 'Activate' : 'Deactivate'}
                    <span className="sr-only"> {admin.name}</span>
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-secondary">No administrators match.</p>
        )}
      </div>
      <Dialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        title={
          pending?.status === 'blocked' ? 'Deactivate administrator?' : 'Activate administrator?'
        }
      >
        <p className="text-sm">
          {pending?.status === 'blocked'
            ? `${pending?.admin.name} will be signed out and will not be able to sign in until reactivated.`
            : `${pending?.admin.name} will be able to sign in again.`}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setPending(null)}>
            Cancel
          </Button>
          <Button
            variant={pending?.status === 'blocked' ? 'danger' : 'primary'}
            disabled={change.isPending}
            onClick={() => change.mutate(pending)}
          >
            {pending?.status === 'blocked' ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      </Dialog>
    </Panel>
  )
}

async function checkHealth() {
  const started = performance.now()
  try {
    const { data } = await api.get('/health')
    return { ok: true, latencyMs: Math.round(performance.now() - started), ...data }
  } catch (error) {
    const data = error.response?.data?.data || {}
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      status: error.response ? 'degraded' : 'unreachable',
      database: data.database || 'unknown',
    }
  }
}

export function SystemHealth() {
  const { status: socketStatus } = useAdminRealtime()
  const health = useQuery({
    queryKey: ['super-admin', 'system-health'],
    queryFn: checkHealth,
    refetchInterval: 30_000,
  })
  const data = health.data
  const rows = data
    ? [
        [
          'API',
          data.ok ? 'Healthy' : data.status === 'unreachable' ? 'Unreachable' : 'Degraded',
          data.ok,
        ],
        [
          'Database',
          data.database === 'connected'
            ? 'Connected'
            : data.database === 'unknown'
              ? 'Unknown'
              : 'Disconnected',
          data.database === 'connected',
        ],
        ['Response time', `${data.latencyMs} ms`, data.latencyMs < 1000],
        [
          'Live updates',
          socketStatus === 'idle'
            ? 'Not configured'
            : socketStatus.charAt(0).toUpperCase() + socketStatus.slice(1),
          socketStatus === 'connected',
        ],
      ]
    : []

  return (
    <Panel
      id="system-health"
      title="System health"
      description={health.dataUpdatedAt ? `Checked ${timeLabel(health.dataUpdatedAt)}` : undefined}
      actions={
        <Button variant="secondary" disabled={health.isFetching} onClick={() => health.refetch()}>
          {health.isFetching ? 'Checking…' : 'Check now'}
        </Button>
      }
    >
      {health.isLoading ? (
        <Skeleton lines={4} label="Checking services…" />
      ) : (
        <dl className="grid gap-2 text-sm">
          {rows.map(([label, value, ok]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-3 rounded-control border border-border bg-surface px-3 py-2"
            >
              <dt>{label}</dt>
              <dd>
                <StatusPill variant={ok ? 'approved' : 'rejected'} label={value} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  )
}
