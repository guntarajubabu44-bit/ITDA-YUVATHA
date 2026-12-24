import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../components/ui'
import SchemeHistoryPanel from '../schemes/SchemeHistoryPanel'
import { decideSchemeApproval, fetchSchemeApprovalQueue } from './api'
import { ErrorNotice, LoadingState, Modal, PageHeading, Panel, Table, TableCell } from '../super-admin/ui'

export default function StateAdminSchemesPage() {
  const [review, setReview] = useState(null)
  const [details, setDetails] = useState(null)
  const [remark, setRemark] = useState('')
  const [history, setHistory] = useState(null)
  const [feedback, setFeedback] = useState('')
  const queryClient = useQueryClient()
  const queue = useQuery({ queryKey: ['state-admin', 'scheme-approval-queue'], queryFn: fetchSchemeApprovalQueue })
  const decision = useMutation({
    mutationFn: ({ id, values }) => decideSchemeApproval(id, values),
    onSuccess: (_result, variables) => {
      setReview(null)
      setRemark('')
      setFeedback(variables.values.decision === 'approve' ? 'Scheme approved.' : 'Scheme rejected and returned to the ITDA.')
      queryClient.invalidateQueries({ queryKey: ['state-admin', 'scheme-approval-queue'] })
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const reject = (event) => {
    event.preventDefault()
    if (!remark.trim()) return
    decision.mutate({ id: review._id, values: { decision: 'reject', remark: remark.trim() } })
  }

  return (
    <div>
      <PageHeading title="Scheme approvals" description="Review ITDA-submitted schemes in your State scope." />
      {feedback && <p role="status" className="mb-4 rounded-xl bg-forest-50 p-3 text-sm text-forest-900">{feedback}</p>}
      <ErrorNotice error={queue.error} onRetry={() => queue.refetch()} />
      <Panel>
        {queue.isLoading ? <LoadingState label="Loading scheme approval queue…" /> : !queue.data?.length ? (
          <p className="text-sm text-slate-600">No schemes are waiting for approval.</p>
        ) : (
          <Table headers={['Scheme', 'ITDA', 'Category', 'Dates', 'Version', 'Actions']}>
            {queue.data.map((scheme) => (
              <tr key={scheme._id}>
                <TableCell><p className="font-bold">{scheme.title}</p><p className="max-w-md text-xs text-slate-500">{scheme.description}</p></TableCell>
                <TableCell>{scheme.ownerItda?.name || '—'}</TableCell>
                <TableCell className="capitalize">{(scheme.category || 'employment').replaceAll('_', ' ')}</TableCell>
                <TableCell>{new Date(scheme.startDate).toLocaleDateString()} – {new Date(scheme.endDate).toLocaleDateString()}</TableCell>
                <TableCell>v{scheme.version || 0}</TableCell>
                <TableCell><div className="flex flex-wrap gap-3">
                  <button type="button" className="font-semibold text-forest-800 underline" onClick={() => setDetails(scheme)}>View details</button>
                  <button type="button" className="font-semibold text-forest-800 underline" onClick={() => setHistory(scheme)}>History</button>
                  <button type="button" className="font-semibold text-forest-800 underline" disabled={decision.isPending} onClick={() => decision.mutate({ id: scheme._id, values: { decision: 'approve' } })}>Approve</button>
                  <button type="button" className="font-semibold text-red-700 underline" onClick={() => { setReview(scheme); setRemark('') }}>Reject</button>
                </div></TableCell>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {details && <Modal wide title={`Review · ${details.title}`} description={`Submitted by ${details.ownerItda?.name || 'ITDA'} · version ${details.version || 0}`} onClose={() => setDetails(null)}>
        {details.bannerImage && <p className="mb-4 rounded-xl bg-slate-50 p-3 text-sm">A scheme banner is attached. It is visible to students after publication.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <section><h3 className="font-bold">Category and type</h3><p className="mt-1 capitalize text-sm">{(details.category || 'employment').replaceAll('_', ' ')} · {details.schemeType || 'government'}</p></section>
          <section><h3 className="font-bold">Target</h3><p className="mt-1 text-sm">{details.ownerItda?.name || '—'}{details.targetMandal?.name ? ` · ${details.targetMandal.name}` : ''}</p></section>
          <section><h3 className="font-bold">Eligibility</h3><p className="mt-1 text-sm">Age {details.eligibility?.ageRange?.min ?? '—'}–{details.eligibility?.ageRange?.max ?? '—'}; categories {(details.eligibility?.categories || []).join(', ') || 'all'}; qualifications {(details.eligibility?.education || []).join(', ') || 'not limited'}.</p></section>
          <section><h3 className="font-bold">Available seats</h3><p className="mt-1 text-sm">{details.availableSeats ?? 'Not specified'}</p></section>
          <section className="sm:col-span-2"><h3 className="font-bold">Description</h3><p className="mt-1 whitespace-pre-line text-sm">{details.description}</p></section>
          <section className="sm:col-span-2"><h3 className="font-bold">Benefits</h3><p className="mt-1 whitespace-pre-line text-sm">{details.benefits}</p></section>
          <section className="sm:col-span-2"><h3 className="font-bold">Selection criteria</h3><p className="mt-1 whitespace-pre-line text-sm">{details.selectionCriteria || 'Not specified'}</p></section>
          <section className="sm:col-span-2"><h3 className="font-bold">Required documents</h3><p className="mt-1 text-sm">{(details.requiredDocuments || []).join(', ') || 'None specified'}</p></section>
          <section className="sm:col-span-2"><h3 className="font-bold">Contact details</h3><p className="mt-1 whitespace-pre-line text-sm">{details.contactDetails || 'Not specified'}</p></section>
        </div>
      </Modal>}
      {review && <Modal title={`Reject · ${review.title}`} description="A reason is required and will be recorded in scheme history." onClose={() => setReview(null)}>
        <form className="space-y-4" onSubmit={reject}>
          <label className="block text-sm font-semibold">Rejection reason<textarea className="mt-1 min-h-28 w-full rounded-xl border border-slate-300 p-3" maxLength={3000} required value={remark} onChange={(event) => setRemark(event.target.value)} /></label>
          {decision.error && <p role="alert" className="text-sm text-red-700">{decision.error.userMessage || decision.error.message}</p>}
          <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={() => setReview(null)}>Cancel</Button><Button type="submit" loading={decision.isPending}>Reject scheme</Button></div>
        </form>
      </Modal>}
      {history && <Modal wide title={`History · ${history.title}`} onClose={() => setHistory(null)}><SchemeHistoryPanel schemeId={history._id} scope="state" /></Modal>}
    </div>
  )
}
