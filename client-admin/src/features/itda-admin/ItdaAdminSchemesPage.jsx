import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../components/ui'
import SchemeEditor from '../schemes/SchemeEditor'
import SchemeHistoryPanel from '../schemes/SchemeHistoryPanel'
import {
  createManagedItdaScheme,
  deleteManagedItdaScheme,
  fetchItdaMandals,
  fetchManagedItdaSchemes,
  publishManagedItdaScheme,
  submitManagedItdaScheme,
  updateManagedItdaScheme,
  uploadManagedItdaSchemeBanner,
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
} from '../super-admin/ui'

export default function ItdaAdminSchemesPage() {
  const [editor, setEditor] = useState(undefined)
  const [history, setHistory] = useState(null)
  const [feedback, setFeedback] = useState('')
  const queryClient = useQueryClient()
  const schemes = useQuery({ queryKey: ['itda-admin', 'managed-schemes'], queryFn: () => fetchManagedItdaSchemes() })
  const mandals = useQuery({ queryKey: ['itda-admin', 'mandals'], queryFn: fetchItdaMandals })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['itda-admin', 'managed-schemes'] })
  const save = useMutation({
    mutationFn: async ({ id, values, banner }) => {
      const scheme = id ? await updateManagedItdaScheme(id, values) : await createManagedItdaScheme(values)
      if (banner) {
        try {
          await uploadManagedItdaSchemeBanner(scheme._id, banner)
        } catch (error) {
          if (!id) error.createdScheme = scheme
          throw error
        }
      }
      return scheme
    },
    onSuccess: () => { setEditor(undefined); setFeedback('Draft saved. Submit it for State approval when ready.'); refresh() },
    onError: (error) => {
      if (error.createdScheme) setEditor(error.createdScheme)
      setFeedback(error.userMessage || error.message)
    },
  })
  const submit = useMutation({
    mutationFn: submitManagedItdaScheme,
    onSuccess: () => { setFeedback('Scheme submitted to the State approval queue.'); refresh() },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const publish = useMutation({
    mutationFn: publishManagedItdaScheme,
    onSuccess: (result) => { setFeedback(`Scheme published. ${result.notificationsCreated} student notifications created.`); refresh() },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const remove = useMutation({
    mutationFn: deleteManagedItdaScheme,
    onSuccess: () => { setFeedback('Draft scheme deleted.'); refresh() },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })

  return (
    <div>
      <PageHeading
        title="ITDA schemes"
        description="Create schemes for your assigned ITDA, submit them for State approval, then publish approved schemes."
        action={<Button onClick={() => setEditor(null)}>New scheme</Button>}
      />
      <p className="mb-4 rounded-xl border border-forest-200 bg-forest-50 p-4 text-sm leading-6 text-forest-950">
        Create and save a draft first. Then submit it for State approval. Once approved, publish it
        here so students in the target ITDA or mandal can apply.
      </p>
      {feedback && <p role="status" className="mb-4 rounded-xl bg-forest-50 p-3 text-sm text-forest-900">{feedback}</p>}
      <ErrorNotice error={schemes.error || mandals.error} onRetry={() => { schemes.refetch(); mandals.refetch() }} />
      <Panel>
        {schemes.isLoading ? <LoadingState label="Loading ITDA schemes…" /> : !schemes.data?.length ? (
          <EmptyState>No schemes yet. Create a draft to get started.</EmptyState>
        ) : (
          <Table headers={['Scheme', 'Category', 'Mandal', 'Seats', 'Status', 'Actions']}>
            {schemes.data.map((scheme) => (
              <tr key={scheme._id}>
                <TableCell><p className="font-bold">{scheme.title}</p><p className="text-xs text-slate-500">v{scheme.version || 0}</p></TableCell>
                <TableCell className="capitalize">{(scheme.category || 'employment').replaceAll('_', ' ')}</TableCell>
                <TableCell>{scheme.targetMandal?.name || 'All ITDA mandals'}</TableCell>
                <TableCell>{scheme.availableSeats ?? '—'}</TableCell>
                <TableCell><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold capitalize">{scheme.status.replaceAll('_', ' ')}</span>{scheme.reviewRemark && <p className="mt-1 max-w-xs text-xs text-red-700">{scheme.reviewRemark}</p>}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" className="font-semibold text-forest-800 underline" onClick={() => setHistory(scheme)}>History</button>
                    {['draft', 'rejected'].includes(scheme.status) && <button type="button" className="font-semibold text-forest-800 underline" onClick={() => setEditor(scheme)}>Edit</button>}
                    {['draft', 'rejected'].includes(scheme.status) && (
                      <Button
                        type="button"
                        size="sm"
                        loading={submit.isPending}
                        aria-label={`Submit ${scheme.title} version ${scheme.version || 1} for approval`}
                        onClick={() => {
                          setFeedback('')
                          submit.mutate(scheme._id)
                        }}
                      >
                        Submit for approval
                      </Button>
                    )}
                    {scheme.status === 'approved' && <button type="button" className="font-semibold text-forest-800 underline" disabled={publish.isPending} onClick={() => publish.mutate(scheme._id)}>Publish</button>}
                    {scheme.status === 'draft' && <button type="button" className="font-semibold text-red-700 underline" disabled={remove.isPending} onClick={() => { if (window.confirm(`Delete draft “${scheme.title}”?`)) remove.mutate(scheme._id) }}>Delete draft</button>}
                  </div>
                </TableCell>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {editor !== undefined && (
        <Modal wide title={editor ? `Edit · ${editor.title}` : 'Create ITDA scheme'} description="Changes are saved as a draft and require State approval before publication." onClose={() => setEditor(undefined)}>
          <SchemeEditor
            scheme={editor}
            scope="itda"
            mandals={mandals.data || []}
            pending={save.isPending}
            error={save.error?.userMessage || ''}
            onCancel={() => setEditor(undefined)}
            onSave={(values, banner) => save.mutate({ id: editor?._id, values, banner })}
          />
        </Modal>
      )}
      {history && <Modal wide title={`History · ${history.title}`} onClose={() => setHistory(null)}><SchemeHistoryPanel schemeId={history._id} scope="itda" /></Modal>}
    </div>
  )
}
