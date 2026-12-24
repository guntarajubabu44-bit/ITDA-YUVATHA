import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { fetchItdaApplications, forwardItdaApplication } from './api'
import { canForward } from './review-desk/reviewDesk'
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

export default function ItdaAdminApplicationsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  const params = {
    page,
    limit: 20,
    ...(searchTerm ? { q: searchTerm } : {}),
    ...(status ? { status } : {}),
  }
  const applications = useQuery({
    queryKey: ['itda-admin', 'applications', params],
    queryFn: () => fetchItdaApplications(params),
  })
  const forwardMutation = useMutation({
    mutationFn: (id) => forwardItdaApplication(id, { action: 'forward', remark: '' }),
    onSuccess: async (application) => {
      setActionError('')
      setActionSuccess(`Application ${application.applicationNo} forwarded to the State.`)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['itda-admin', 'applications'] }),
        queryClient.invalidateQueries({ queryKey: ['itda-admin', 'overview'] }),
      ])
    },
    onError: (error) => {
      setActionSuccess('')
      setActionError(
        error.userMessage || error.response?.data?.message || error.message ||
          'Unable to forward this application.',
      )
    },
  })

  return (
    <>
      <PageHeading
        title="Applications"
        description="Review scheme applications assigned to your ITDA, verify submitted documents, and forward complete files to the State Admin."
      />
      <ErrorNotice error={applications.error} onRetry={() => applications.refetch()} />
      {actionSuccess && (
        <p role="status" className="mb-4 rounded-xl bg-green-50 p-4 text-sm text-green-800">
          {actionSuccess}
        </p>
      )}
      {actionError && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">
          {actionError}
        </p>
      )}
      <Panel title="Filters">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Search
            <input
              className={inputClass}
              type="search"
              maxLength={100}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Application number, student, or mobile"
            />
          </label>
          <label className={labelClass}>
            Status
            <select
              className={inputClass}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      <Panel className="mt-5">
        {applications.isLoading ? (
          <LoadingState label="Loading applications…" />
        ) : applications.data?.items?.length ? (
          <>
            <Table
              headers={[
                'Application',
                'Student',
                'Scheme',
                'Mandal / village',
                'Documents',
                'Status',
                'Actions',
              ]}
            >
              {applications.data.items.map((application) => (
                <tr key={application.id} className="hover:bg-slate-50">
                  <TableCell>
                    <span className="font-bold">{application.applicationNo}</span>
                    <span className="block text-xs text-slate-500">
                      {application.submittedAt
                        ? new Date(application.submittedAt).toLocaleDateString()
                        : '—'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold">{application.student?.name || 'Unknown'}</span>
                    <span className="block text-xs text-slate-500">
                      {application.student?.mobile || ''}
                    </span>
                  </TableCell>
                  <TableCell>{application.scheme?.title || '—'}</TableCell>
                  <TableCell>
                    {application.mandal} / {application.village}
                  </TableCell>
                  <TableCell>
                    {application.verifiedDocumentCount}/{application.documentCount} verified
                  </TableCell>
                  <TableCell>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">
                      {statusLabel(application.status)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to={`/itda-admin/applications/${encodeURIComponent(application.id)}`}
                        className="whitespace-nowrap font-bold text-forest-800 underline-offset-2 hover:underline"
                      >
                        Review documents
                      </Link>
                      {['submitted', 'under_itda_review', 'more_info_needed'].includes(
                        application.status,
                      ) && (
                        <button
                          type="button"
                          disabled={!canForward(application) || forwardMutation.isPending}
                          title={
                            canForward(application)
                              ? undefined
                              : application.status === 'submitted'
                                ? 'Verify a document to start ITDA review.'
                                : application.status === 'more_info_needed'
                                  ? 'The student must resubmit the requested information first.'
                                  : application.documentCount === 0
                                    ? 'The student must upload at least one document.'
                                    : 'Verify every submitted document before forwarding.'
                          }
                          onClick={() => {
                            setActionError('')
                            setActionSuccess('')
                            forwardMutation.mutate(application.id)
                          }}
                          className="min-h-10 whitespace-nowrap rounded-lg bg-forest-800 px-3 text-xs font-bold text-white hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {forwardMutation.isPending && forwardMutation.variables === application.id
                            ? 'Forwarding…'
                            : 'Forward to State'}
                        </button>
                      )}
                    </div>
                    {['submitted', 'under_itda_review', 'more_info_needed'].includes(
                      application.status,
                    ) &&
                      !canForward(application) && (
                        <p className="mt-1 text-xs text-slate-500">
                          {application.status === 'submitted'
                            ? 'Verify a document to start ITDA review.'
                            : application.status === 'more_info_needed'
                              ? 'Waiting for the student to resubmit.'
                              : application.documentCount === 0
                                ? 'At least one student document is required.'
                                : 'Verify all documents before forwarding.'}
                        </p>
                      )}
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

      {applications.data?.groups && (
        <section className="mt-5 grid items-start gap-5 xl:grid-cols-2">
          <Panel title="Applications by mandal">
            {applications.data.groups.mandals.length ? (
              <ul className="divide-y divide-slate-100">
                {applications.data.groups.mandals.map((group) => (
                  <li
                    key={group.mandal}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span className="font-semibold">{group.mandal}</span>
                    <span className="font-bold text-forest-800">{group.total}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState>No application groups are available.</EmptyState>
            )}
          </Panel>
          <Panel title="Applications by village">
            {applications.data.groups.villages.length ? (
              <div className="max-h-80 overflow-y-auto">
                <Table headers={['Mandal', 'Village', 'Applications']}>
                  {applications.data.groups.villages.map((group) => (
                    <tr key={`${group.mandal}-${group.village}`}>
                      <TableCell>{group.mandal}</TableCell>
                      <TableCell>{group.village}</TableCell>
                      <TableCell className="font-bold">{group.total}</TableCell>
                    </tr>
                  ))}
                </Table>
              </div>
            ) : (
              <EmptyState>No village application data is available.</EmptyState>
            )}
          </Panel>
        </section>
      )}
    </>
  )
}
