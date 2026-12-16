import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchItdaMandals, fetchItdaVillages, fetchItdaYouth } from './api'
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

export default function ItdaAdminYouthPage() {
  const [search, setSearch] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [mandalId, setMandalId] = useState('')
  const [villageId, setVillageId] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  const mandals = useQuery({
    queryKey: ['itda-admin', 'mandals'],
    queryFn: fetchItdaMandals,
  })
  const villages = useQuery({
    queryKey: ['itda-admin', 'villages', mandalId],
    queryFn: () => fetchItdaVillages(mandalId),
    enabled: Boolean(mandalId),
  })
  const params = {
    page,
    limit: 20,
    ...(searchTerm ? { q: searchTerm } : {}),
    ...(mandalId ? { mandalId } : {}),
    ...(villageId ? { villageId } : {}),
  }
  const youth = useQuery({
    queryKey: ['itda-admin', 'youth', params],
    queryFn: () => fetchItdaYouth(params),
  })

  const updateMandal = (value) => {
    setPage(1)
    setMandalId(value)
    setVillageId('')
  }

  return (
    <>
      <PageHeading
        title="Youth records"
        description="Search verified youth accounts and filter records by mandal and village within your ITDA."
      />
      <ErrorNotice
        error={youth.error || mandals.error || villages.error}
        onRetry={() => {
          youth.refetch()
          mandals.refetch()
          if (mandalId) villages.refetch()
        }}
      />
      <Panel title="Search and filters">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className={labelClass}>
            Search youth
            <input
              className={inputClass}
              type="search"
              maxLength={100}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Name, mobile, or email"
            />
          </label>
          <label className={labelClass}>
            Mandal
            <select
              className={inputClass}
              value={mandalId}
              onChange={(event) => updateMandal(event.target.value)}
            >
              <option value="">All mandals</option>
              {(mandals.data || []).map((mandal) => (
                <option key={mandal.id} value={mandal.id}>
                  {mandal.name}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Village
            <select
              className={inputClass}
              value={villageId}
              disabled={!mandalId}
              onChange={(event) => {
                setVillageId(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All villages</option>
              {(villages.data || []).map((village) => (
                <option key={village.id} value={village.id}>
                  {village.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      <Panel className="mt-5">
        {youth.isLoading ? (
          <LoadingState label="Loading youth records…" />
        ) : youth.data?.items?.length ? (
          <>
            <Table headers={['Youth', 'Mobile', 'Age / gender', 'Education', 'Mandal', 'Village']}>
              {youth.data.items.map((person) => (
                <tr key={person.id} className="hover:bg-slate-50">
                  <TableCell>
                    <span className="font-bold">{person.name}</span>
                    {person.email && (
                      <span className="block text-xs text-slate-500">{person.email}</span>
                    )}
                  </TableCell>
                  <TableCell>{person.mobile}</TableCell>
                  <TableCell>
                    {[person.age ? `${person.age} years` : '', person.gender]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </TableCell>
                  <TableCell>{person.education || '—'}</TableCell>
                  <TableCell>{person.mandal || '—'}</TableCell>
                  <TableCell>{person.village || '—'}</TableCell>
                </tr>
              ))}
            </Table>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
              <p className="text-slate-600">
                {youth.data.pagination.total.toLocaleString()} youth · Page{' '}
                {youth.data.pagination.page} of {Math.max(1, youth.data.pagination.totalPages)}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50"
                  disabled={page <= 1 || youth.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50"
                  disabled={page >= youth.data.pagination.totalPages || youth.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState>No youth records match these filters.</EmptyState>
        )}
      </Panel>
    </>
  )
}
