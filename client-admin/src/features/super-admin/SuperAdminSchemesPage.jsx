import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button } from '../../components/ui'
import SchemeEditor from '../schemes/SchemeEditor'
import SchemeHistoryPanel from '../schemes/SchemeHistoryPanel'
import {
  createSuperScheme,
  deleteSuperScheme,
  fetchSuperDistricts,
  fetchSuperItdas,
  fetchSuperMandals,
  fetchSuperSchemes,
  publishSuperScheme,
  updateSuperScheme,
  uploadSuperSchemeBanner,
} from './api'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  Modal,
  PageHeading,
  Panel,
  Table,
  TableCell,
} from './ui'

export default function SuperAdminSchemesPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [modal, setModal] = useState(undefined)
  const [historyScheme, setHistoryScheme] = useState(null)
  const [feedback, setFeedback] = useState('')
  const queryClient = useQueryClient()
  const params = useMemo(() => ({ limit: 100, search, status }), [search, status])
  const schemesQuery = useQuery({
    queryKey: ['super-admin', 'schemes', params],
    queryFn: () => fetchSuperSchemes(params),
  })
  const districtQuery = useQuery({
    queryKey: ['super-admin', 'districts'],
    queryFn: () => fetchSuperDistricts({ limit: 100 }),
  })
  const itdaQuery = useQuery({
    queryKey: ['super-admin', 'itdas', 'all'],
    queryFn: () => fetchSuperItdas({ limit: 100 }),
  })
  const mandalQuery = useQuery({
    queryKey: ['super-admin', 'mandals', 'scheme-editor'],
    queryFn: async () => {
      const first = await fetchSuperMandals({ page: 1, limit: 100 })
      const pages = await Promise.all(
        Array.from({ length: Math.max(0, (first.pagination?.totalPages || 1) - 1) }, (_, index) =>
          fetchSuperMandals({ page: index + 2, limit: 100 }),
        ),
      )
      return [...(first.items || []), ...pages.flatMap((page) => page.items || [])]
    },
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['super-admin', 'schemes'] })
  const saveMutation = useMutation({
    mutationFn: async ({ id, values, banner }) => {
      const result = id ? await updateSuperScheme(id, values) : await createSuperScheme(values)
      if (banner) await uploadSuperSchemeBanner(result.scheme._id, banner)
      return result
    },
    onSuccess: (_result, variables) => {
      setModal(undefined)
      setFeedback(variables.values.status === 'active' ? 'Scheme published.' : 'Scheme saved.')
      refresh()
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }) =>
      nextStatus === 'active'
        ? publishSuperScheme(id)
        : updateSuperScheme(id, { status: nextStatus }),
    onSuccess: (result, variables) => {
      setFeedback(
        variables.nextStatus === 'active'
          ? `Scheme published; ${result.notificationsCreated} student notifications created.`
          : 'Scheme closed.',
      )
      refresh()
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteSuperScheme,
    onSuccess: () => {
      setFeedback('Draft scheme deleted.')
      refresh()
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })

  return (
    <div>
      <PageHeading
        title="Schemes manager"
        description="Manage statewide schemes and review ITDA scheme status. ITDA-owned schemes use the State approval workflow."
        action={
          <Button onClick={() => setModal(null)}>
            <Plus className="h-4 w-4" /> New scheme
          </Button>
        }
      />
      {feedback && <p role="status" className="mb-4 rounded-xl bg-forest-50 p-3 text-sm text-forest-900">{feedback}</p>}
      <ErrorNotice error={schemesQuery.error} onRetry={schemesQuery.refetch} />
      <Panel>
        <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_220px]">
          <input
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
            aria-label="Search schemes"
            placeholder="Search title or department"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
            aria-label="Filter schemes by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            {['draft', 'pending_approval', 'approved', 'rejected', 'active', 'closed'].map((value) => (
              <option value={value} key={value}>{value.replaceAll('_', ' ')}</option>
            ))}
          </select>
        </div>
        {schemesQuery.isLoading ? <LoadingState /> : !schemesQuery.data?.items?.length ? (
          <EmptyState>No schemes found. Create a draft to get started.</EmptyState>
        ) : (
          <Table headers={['Scheme', 'Category / ITDA', 'Seats', 'Dates', 'Status', 'Actions']}>
            {schemesQuery.data.items.map((scheme) => (
              <tr key={scheme._id}>
                <TableCell>
                  <p className="font-bold">{scheme.title}</p>
                  <p className="max-w-sm truncate text-xs text-slate-500">{scheme.department}</p>
                </TableCell>
                <TableCell>
                  <span className="capitalize">{scheme.category || 'employment'}</span>
                  {scheme.ownerItdaId && <p className="text-xs text-slate-500">ITDA-owned</p>}
                </TableCell>
                <TableCell>{scheme.availableSeats ?? '—'}</TableCell>
                <TableCell>
                  {new Date(scheme.startDate).toLocaleDateString()} – {new Date(scheme.endDate).toLocaleDateString()}
                </TableCell>
                <TableCell><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold capitalize">{scheme.status.replaceAll('_', ' ')}</span></TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-3">
                    <button className="font-semibold text-forest-800 underline" type="button" onClick={() => setHistoryScheme(scheme)}>History</button>
                    {!scheme.ownerItdaId && (
                      <button className="font-semibold text-forest-800 underline" type="button" onClick={() => setModal(scheme)}>Edit</button>
                    )}
                    {!scheme.ownerItdaId && scheme.status !== 'active' && (
                      <button className="font-semibold text-forest-800 underline" type="button" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: scheme._id, nextStatus: 'active' })}>Publish</button>
                    )}
                    {!scheme.ownerItdaId && scheme.status === 'active' && (
                      <button className="font-semibold text-forest-800 underline" type="button" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: scheme._id, nextStatus: 'closed' })}>Close</button>
                    )}
                    {!scheme.ownerItdaId && scheme.status === 'draft' && (
                      <button className="font-semibold text-red-700 underline" type="button" disabled={deleteMutation.isPending} onClick={() => { if (window.confirm(`Delete draft “${scheme.title}”?`)) deleteMutation.mutate(scheme._id) }}>Delete draft</button>
                    )}
                  </div>
                </TableCell>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {modal !== undefined && (
        <Modal wide title={modal ? `Edit · ${modal.title}` : 'Create scheme'} description="Define details, eligibility and dates; save a draft or publish." onClose={() => setModal(undefined)}>
          <ErrorNotice error={districtQuery.error || itdaQuery.error || mandalQuery.error} />
          <SchemeEditor
            scheme={modal}
            scope="super"
            districts={districtQuery.data?.items || []}
            itdas={itdaQuery.data?.items || []}
            mandals={mandalQuery.data || []}
            pending={saveMutation.isPending}
            error={saveMutation.error?.userMessage || ''}
            onCancel={() => setModal(undefined)}
            onSave={(values, banner) => saveMutation.mutate({ id: modal?._id, values, banner })}
          />
        </Modal>
      )}
      {historyScheme && (
        <Modal wide title={`History · ${historyScheme.title}`} onClose={() => setHistoryScheme(null)}>
          <SchemeHistoryPanel schemeId={historyScheme._id} scope="super" />
        </Modal>
      )}
    </div>
  )
}
