import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchItdaBeneficiaries } from './api'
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

function statusLabel(status = '') {
  return status.replaceAll('_', ' ')
}

export default function ItdaAdminBeneficiariesPage() {
  const [search, setSearch] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  const params = {
    page,
    limit: 20,
    ...(searchTerm ? { q: searchTerm } : {}),
  }
  const beneficiaries = useQuery({
    queryKey: ['itda-admin', 'beneficiaries', params],
    queryFn: () => fetchItdaBeneficiaries(params),
  })

  return (
    <>
      <PageHeading
        title="Beneficiary tracking"
        description="Track State-approved applicants from your ITDA and review their application status timeline."
      />
      <ErrorNotice error={beneficiaries.error} onRetry={() => beneficiaries.refetch()} />
      <Panel title="Search beneficiaries">
        <label className={labelClass}>
          Name, mobile, email, or application number
          <input
            className={inputClass}
            type="search"
            maxLength={100}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            placeholder="Search"
          />
        </label>
      </Panel>
      <Panel className="mt-5">
        {beneficiaries.isLoading ? (
          <LoadingState label="Loading approved beneficiaries…" />
        ) : beneficiaries.data?.items?.length ? (
          <>
            <Table
              headers={['Beneficiary', 'Scheme', 'Mandal / village', 'Application', 'Timeline']}
            >
              {beneficiaries.data.items.map((beneficiary) => (
                <tr key={beneficiary.id} className="align-top">
                  <TableCell>
                    <span className="font-bold">{beneficiary.student?.name || 'Unknown'}</span>
                    <span className="block text-xs text-slate-500">
                      {beneficiary.student?.mobile || ''}
                    </span>
                  </TableCell>
                  <TableCell>{beneficiary.scheme?.title || '—'}</TableCell>
                  <TableCell>
                    {beneficiary.mandal} / {beneficiary.village}
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold">{beneficiary.applicationNo}</span>
                    <span className="mt-1 block text-xs capitalize text-forest-800">
                      {statusLabel(beneficiary.status)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <details className="min-w-52">
                      <summary className="cursor-pointer font-semibold text-forest-800">
                        {beneficiary.timeline.length} status event(s)
                      </summary>
                      <ol className="mt-3 space-y-3">
                        {beneficiary.timeline.map((event, index) => (
                          <li
                            key={`${event.at || 'event'}-${index}`}
                            className="border-l-2 border-forest-300 py-1 pl-3"
                          >
                            <p className="text-sm font-bold capitalize">
                              {statusLabel(event.status)}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {event.at ? new Date(event.at).toLocaleString() : '—'} · {event.by}
                            </p>
                            {event.remark && (
                              <p className="mt-1 text-xs text-slate-700">{event.remark}</p>
                            )}
                          </li>
                        ))}
                      </ol>
                    </details>
                  </TableCell>
                </tr>
              ))}
            </Table>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
              <p className="text-slate-600">
                {beneficiaries.data.pagination.total.toLocaleString()} beneficiary(ies) · Page{' '}
                {beneficiaries.data.pagination.page} of{' '}
                {Math.max(1, beneficiaries.data.pagination.totalPages)}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50"
                  disabled={page <= 1 || beneficiaries.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50"
                  disabled={
                    page >= beneficiaries.data.pagination.totalPages || beneficiaries.isFetching
                  }
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState>No approved beneficiaries match this search.</EmptyState>
        )}
      </Panel>
    </>
  )
}
