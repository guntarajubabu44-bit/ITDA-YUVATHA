import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Search } from 'lucide-react'
import { Button } from '../../components/ui'
import { downloadSuperAuditCsv, fetchSuperAuditLogs } from './api'
import {
  EmptyState,
  ErrorNotice,
  inputClass,
  LoadingState,
  PageHeading,
  Panel,
  Table,
  TableCell,
} from './ui'

const initialFilters = { actor: '', action: '', entity: '', from: '', to: '' }

export default function SuperAdminAuditPage() {
  const [form, setForm] = useState(initialFilters)
  const [filters, setFilters] = useState(initialFilters)
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const params = useMemo(
    () => ({
      page,
      limit: 25,
      ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    }),
    [page, filters],
  )
  const auditQuery = useQuery({
    queryKey: ['super-admin', 'audit', params],
    queryFn: () => fetchSuperAuditLogs(params),
  })

  const updateForm = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }))
  const applyFilters = (event) => {
    event.preventDefault()
    setPage(1)
    setFilters({ ...form })
  }
  const exportCsv = async () => {
    setExporting(true)
    setExportError('')
    try {
      const blob = await downloadSuperAuditCsv(filters)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'yuvatha-audit-logs.csv'
      document.body.append(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      setExportError(error.userMessage || error.message || 'Unable to export audit logs.')
    } finally {
      setExporting(false)
    }
  }
  const data = auditQuery.data
  const entries = data?.items || []

  return (
    <div>
      <PageHeading
        title="Audit logs"
        description="Review administrative actions, actors, entities, and timestamps. Exports follow the active filters."
        action={
          <Button variant="outline" loading={exporting} onClick={exportCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        }
      />
      {exportError && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {exportError}
        </p>
      )}
      <ErrorNotice error={auditQuery.error} onRetry={auditQuery.refetch} />
      <Panel>
        <form className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-6" onSubmit={applyFilters}>
          <label className="relative block xl:col-span-2">
            <span className="sr-only">Filter by actor user ID</span>
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" aria-hidden="true" />
            <input
              className={`${inputClass} pl-9`}
              placeholder="Actor user ID"
              value={form.actor}
              onChange={updateForm('actor')}
            />
          </label>
          <input
            className={inputClass}
            aria-label="Filter by action"
            placeholder="Action contains…"
            value={form.action}
            onChange={updateForm('action')}
          />
          <input
            className={inputClass}
            aria-label="Filter by entity"
            placeholder="Entity (e.g. Scheme)"
            value={form.entity}
            onChange={updateForm('entity')}
          />
          <input
            className={inputClass}
            type="date"
            aria-label="From date"
            value={form.from}
            onChange={updateForm('from')}
          />
          <input
            className={inputClass}
            type="date"
            aria-label="To date"
            value={form.to}
            onChange={updateForm('to')}
          />
          <div className="flex gap-2 md:col-span-2 xl:col-span-6">
            <Button type="submit">Apply filters</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setForm(initialFilters)
                setFilters(initialFilters)
                setPage(1)
              }}
            >
              Clear
            </Button>
          </div>
        </form>
        {auditQuery.isLoading ? (
          <LoadingState />
        ) : entries.length === 0 ? (
          <EmptyState>No audit records match the selected filters.</EmptyState>
        ) : (
          <Table headers={['Timestamp', 'Actor', 'Role', 'Action', 'Entity', 'IP address']}>
            {entries.map((item) => (
              <tr key={item._id}>
                <TableCell>
                  <time dateTime={item.timestamp}>{new Date(item.timestamp).toLocaleString()}</time>
                </TableCell>
                <TableCell>
                  <p className="font-semibold">{item.actor?.name || 'Unknown actor'}</p>
                  <p className="text-xs text-slate-500">{item.actor?.email || item.actorId}</p>
                </TableCell>
                <TableCell>{item.role}</TableCell>
                <TableCell className="font-mono text-xs">{item.action}</TableCell>
                <TableCell>
                  <p>{item.entity}</p>
                  <p className="max-w-40 truncate text-xs text-slate-500" title={item.entityId}>
                    {item.entityId}
                  </p>
                </TableCell>
                <TableCell>{item.ip || '—'}</TableCell>
              </tr>
            ))}
          </Table>
        )}
        {data?.pagination?.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-sm">
            <span>
              Page {page} of {data.pagination.totalPages} · {data.pagination.total} events
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  )
}
