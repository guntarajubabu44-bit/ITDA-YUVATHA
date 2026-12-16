import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchStateApplications, fetchStateDistrictReport, fetchStateSchemes } from './api'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeading,
  Panel,
  Table,
  TableCell,
  inputClass,
  labelClass,
} from '../super-admin/ui'

const statuses = [
  'submitted',
  'under_itda_review',
  'itda_verified',
  'itda_rejected',
  'state_approved',
  'state_rejected',
  'more_info_needed',
]

function statusLabel(status = '') {
  return status.replaceAll('_', ' ')
}

export default function StateAdminApplicationsPage() {
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState({
    scheme: '',
    district: '',
    status: searchParams.get('status') || '',
    from: '',
    to: '',
  })
  const [page, setPage] = useState(1)
  const schemes = useQuery({
    queryKey: ['state-admin', 'schemes'],
    queryFn: fetchStateSchemes,
  })
  const report = useQuery({
    queryKey: ['state-admin', 'district-report'],
    queryFn: fetchStateDistrictReport,
  })
  const params = {
    page,
    limit: 20,
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
  }
  const applications = useQuery({
    queryKey: ['state-admin', 'applications', params],
    queryFn: () => fetchStateApplications(params),
  })

  const updateFilter = (name, value) => {
    setPage(1)
    setFilters((current) => ({ ...current, [name]: value }))
  }

  return (
    <>
      <PageHeading
        title="Applications"
        description="Review applications from districts in your assigned state. State decisions are limited to ITDA-verified applications."
      />
      <ErrorNotice error={applications.error} onRetry={() => applications.refetch()} />
      <ErrorNotice
        error={schemes.error || report.error}
        onRetry={() => {
          schemes.refetch()
          report.refetch()
        }}
      />
      <Panel title="Filters">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <label className={labelClass}>
            Scheme
            <select
              className={inputClass}
              value={filters.scheme}
              onChange={(event) => updateFilter('scheme', event.target.value)}
            >
              <option value="">All schemes</option>
              {(schemes.data || []).map((scheme) => (
                <option key={scheme.id} value={scheme.id}>
                  {scheme.title}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            District
            <select
              className={inputClass}
              value={filters.district}
              onChange={(event) => updateFilter('district', event.target.value)}
            >
              <option value="">All districts</option>
              {(report.data?.districts || []).map((district) => (
                <option key={district.districtId} value={district.districtId}>
                  {district.districtName}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Status
            <select
              className={inputClass}
              value={filters.status}
              onChange={(event) => updateFilter('status', event.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Submitted from
            <input
              className={inputClass}
              type="date"
              value={filters.from}
              onChange={(event) => updateFilter('from', event.target.value)}
            />
          </label>
          <label className={labelClass}>
            Submitted to
            <input
              className={inputClass}
              type="date"
              value={filters.to}
              onChange={(event) => updateFilter('to', event.target.value)}
            />
          </label>
        </div>
      </Panel>

      <Panel className="mt-5">
        {applications.isLoading ? (
          <LoadingState label="Loading applications…" />
        ) : applications.data?.items?.length ? (
          <>
            <Table
              headers={['Application', 'Student', 'Scheme', 'District', 'Status', 'Submitted']}
            >
              {applications.data.items.map((application) => (
                <tr key={application.id} className="hover:bg-slate-50">
                  <TableCell>
                    <Link
                      to={`/state-admin/applications/${encodeURIComponent(application.id)}`}
                      className="font-bold text-forest-800 underline-offset-2 hover:underline"
                    >
                      {application.applicationNo}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold">{application.student?.name || 'Unknown'}</span>
                    <span className="block text-xs text-slate-500">
                      {application.student?.mobile || ''}
                    </span>
                  </TableCell>
                  <TableCell>{application.scheme?.title || '—'}</TableCell>
                  <TableCell>{application.district?.name || '—'}</TableCell>
                  <TableCell>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">
                      {statusLabel(application.status)}
                    </span>
                  </TableCell>
                  <TableCell>
                    {application.submittedAt
                      ? new Date(application.submittedAt).toLocaleDateString()
                      : '—'}
                  </TableCell>
                </tr>
              ))}
            </Table>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
              <p className="text-slate-600">
                {applications.data.pagination.total.toLocaleString()} application(s) · Page{' '}
                {applications.data.pagination.page} of{' '}
                {Math.max(1, applications.data.pagination.totalPages)}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50"
                  disabled={page <= 1 || applications.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50"
                  disabled={
                    page >= applications.data.pagination.totalPages || applications.isFetching
                  }
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState>No applications match these filters.</EmptyState>
        )}
      </Panel>
    </>
  )
}
