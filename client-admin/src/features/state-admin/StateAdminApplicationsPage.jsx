import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Clock3, FileCheck2, Search, ShieldCheck, XCircle } from 'lucide-react'
import { fetchStateApplications, fetchStateReviewFilters, fetchStateReviewSummary } from './api'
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
import { useAuthStore } from '../../app/store'

const statuses = ['itda_verified', 'state_approved', 'state_rejected']

function statusLabel(status = '') {
  return status.replaceAll('_', ' ')
}

function StatCard({ title, value, icon: Icon, tone }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-slate-600">{title}</p>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 text-2xl font-extrabold tracking-tight text-slate-950">
        {value === undefined ? '—' : Number(value).toLocaleString()}
      </p>
    </article>
  )
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : '—'
}

export default function StateAdminApplicationsPage() {
  const role = useAuthStore((state) => state.user?.role)
  const [searchParams] = useSearchParams()
  const basePath =
    role === 'super_admin' ? '/super-admin/application-review' : '/state-admin/applications'
  const [search, setSearch] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    itda: '',
    district: '',
    mandal: '',
    status: searchParams.get('status') || '',
    from: '',
    to: '',
  })
  const [page, setPage] = useState(1)

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const filterOptions = useQuery({
    queryKey: ['state-admin', 'review-filters'],
    queryFn: fetchStateReviewFilters,
  })
  const summaryParams = useMemo(
    () =>
      Object.fromEntries(
        Object.entries({
          itda: filters.itda,
          district: filters.district,
          mandal: filters.mandal,
          from: filters.from,
          to: filters.to,
        }).filter(([, value]) => value),
      ),
    [filters],
  )
  const summary = useQuery({
    queryKey: ['state-admin', 'review-summary', summaryParams],
    queryFn: () => fetchStateReviewSummary(summaryParams),
  })
  const params = {
    page,
    limit: 20,
    review: 'true',
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    ...(searchTerm ? { q: searchTerm } : {}),
  }
  const applications = useQuery({
    queryKey: ['state-admin', 'applications', params],
    queryFn: () => fetchStateApplications(params),
  })
  const options = filterOptions.data || { itdas: [], districts: [], mandals: [] }
  const pageDescription =
    role === 'super_admin'
      ? 'Monitor applications across all ITDAs and districts. Super Admin can override a final State decision with an audited reason; ITDA releases the updated result to the student.'
      : 'Review applications forwarded by ITDA administrators in your State. Once you decide, the application returns to ITDA for notification release to the student.'
  const visibleItdas = options.itdas.filter(
    (itda) => !filters.district || itda.districtId === filters.district,
  )
  const visibleMandals = options.mandals.filter(
    (mandal) =>
      (!filters.district || mandal.districtId === filters.district) &&
      (!filters.itda || mandal.itdaId === filters.itda),
  )

  const updateFilter = (name, value) => {
    setPage(1)
    setFilters((current) => ({
      ...current,
      [name]: value,
      ...(name === 'district' ? { itda: '', mandal: '' } : {}),
      ...(name === 'itda' ? { mandal: '' } : {}),
    }))
  }

  return (
    <>
      <PageHeading
        eyebrow={role === 'super_admin' ? 'Super Admin' : 'State Admin'}
        title="Applications review"
        description={pageDescription}
      />
      <ErrorNotice error={summary.error} onRetry={() => summary.refetch()} />
      <ErrorNotice error={filterOptions.error} onRetry={() => filterOptions.refetch()} />
      <ErrorNotice error={applications.error} onRetry={() => applications.refetch()} />

      <section
        className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
        aria-label="Application review summary"
      >
        <StatCard
          title="Total forwarded applications"
          value={summary.data?.totalForwarded}
          icon={FileCheck2}
          tone="bg-forest-50 text-forest-800"
        />
        <StatCard
          title="Pending State review"
          value={summary.data?.pending}
          icon={Clock3}
          tone="bg-amber-50 text-amber-700"
        />
        <StatCard
          title="Approved applications"
          value={summary.data?.approved}
          icon={CheckCircle2}
          tone="bg-emerald-50 text-emerald-700"
        />
        <StatCard
          title="Rejected applications"
          value={summary.data?.rejected}
          icon={XCircle}
          tone="bg-rose-50 text-rose-700"
        />
        <StatCard
          title="Auto-decided applications"
          value={summary.data?.autoDecided}
          icon={ShieldCheck}
          tone="bg-orange-50 text-orange-700"
        />
      </section>

      <Panel title="Find and filter applications">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className={labelClass}>
            Search student or application ID
            <span className="relative block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                className={`${inputClass} pl-9`}
                type="search"
                maxLength={100}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Student name or application ID"
              />
            </span>
          </label>
          <label className={labelClass}>
            ITDA
            <select
              className={inputClass}
              value={filters.itda}
              onChange={(event) => updateFilter('itda', event.target.value)}
            >
              <option value="">All ITDAs</option>
              {visibleItdas.map((itda) => (
                <option key={itda.id} value={itda.id}>
                  {itda.name}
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
              {options.districts.map((district) => (
                <option key={district.id} value={district.id}>
                  {district.name}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Mandal
            <select
              className={inputClass}
              value={filters.mandal}
              onChange={(event) => updateFilter('mandal', event.target.value)}
            >
              <option value="">All mandals</option>
              {visibleMandals.map((mandal) => (
                <option key={mandal.id} value={mandal.id}>
                  {mandal.name}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Application status
            <select
              className={inputClass}
              value={filters.status}
              onChange={(event) => updateFilter('status', event.target.value)}
            >
              <option value="">All review statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Forwarded from
            <input
              className={inputClass}
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => updateFilter('from', event.target.value)}
            />
          </label>
          <label className={labelClass}>
            Forwarded to
            <input
              className={inputClass}
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => updateFilter('to', event.target.value)}
            />
          </label>
        </div>
      </Panel>

      <Panel className="mt-5">
        {applications.isLoading ? (
          <LoadingState label="Loading forwarded applications…" />
        ) : applications.data?.items?.length ? (
          <>
            <Table
              headers={[
                'Application',
                'Student',
                'ITDA',
                'District / Mandal',
                'Status',
                'Forwarded',
                'State decision',
                '',
              ]}
            >
              {applications.data.items.map((application) => (
                <tr key={application.id} className="hover:bg-slate-50">
                  <TableCell>
                    <span className="font-bold">{application.applicationNo}</span>
                    {application.autoDecided && (
                      <span className="mt-1 block text-xs font-semibold text-orange-700">
                        Auto-forwarded
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold">{application.student?.name || 'Unknown'}</span>
                    <span className="block text-xs text-slate-500">
                      {application.student?.mobile || ''}
                    </span>
                  </TableCell>
                  <TableCell>{application.itda?.name || '—'}</TableCell>
                  <TableCell>
                    {application.district?.name || '—'}
                    <span className="block text-xs text-slate-500">
                      {application.mandal || 'Mandal unavailable'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">
                      {statusLabel(application.status)}
                    </span>
                  </TableCell>
                  <TableCell>{formatDate(application.forwardedAt)}</TableCell>
                  <TableCell>{formatDate(application.decisionAt)}</TableCell>
                  <TableCell>
                    <Link
                      to={`${basePath}/${encodeURIComponent(application.id)}`}
                      className="whitespace-nowrap font-bold text-forest-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                    >
                      Review details
                    </Link>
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
                  className="min-h-11 rounded-lg border border-slate-300 px-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 disabled:opacity-50"
                  disabled={page <= 1 || applications.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-slate-300 px-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 disabled:opacity-50"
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
          <EmptyState>No forwarded applications match these filters.</EmptyState>
        )}
      </Panel>
    </>
  )
}
