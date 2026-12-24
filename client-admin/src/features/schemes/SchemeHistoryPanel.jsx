import { useQuery } from '@tanstack/react-query'
import { fetchSchemeHistory } from './api'
import { ErrorNotice, LoadingState, Panel } from '../super-admin/ui'

export default function SchemeHistoryPanel({ schemeId, scope }) {
  const query = useQuery({
    queryKey: ['scheme-history', scope, schemeId],
    queryFn: () => fetchSchemeHistory(scope, schemeId),
    enabled: Boolean(schemeId),
  })
  return (
    <Panel title="Scheme version history" description="Saved changes and approval actions">
      <ErrorNotice error={query.error} onRetry={() => query.refetch()} />
      {query.isLoading ? <LoadingState label="Loading scheme history…" /> : null}
      {query.data?.length ? (
        <ol className="space-y-3">
          {query.data.map((item) => (
            <li key={item.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>Version {item.version} · {item.action.replaceAll('_', ' ')}</strong>
                <time className="text-xs text-slate-500">{new Date(item.createdAt).toLocaleString()}</time>
              </div>
              <p className="mt-1 text-sm text-slate-600">{item.actor} ({item.actorRole})</p>
              {item.remark && <p className="mt-1 text-sm">{item.remark}</p>}
              {item.snapshot && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-forest-800">
                    View saved scheme details
                  </summary>
                  <dl className="mt-2 grid gap-x-4 gap-y-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
                    <div><dt className="font-semibold">Department</dt><dd>{item.snapshot.department || '—'}</dd></div>
                    <div><dt className="font-semibold">Category / type</dt><dd>{item.snapshot.category || 'employment'} / {item.snapshot.schemeType || 'government'}</dd></div>
                    <div><dt className="font-semibold">Target ITDA</dt><dd>{item.snapshot.targetItdaId?.name || item.snapshot.targetItdaId || 'All ITDAs'}</dd></div>
                    <div><dt className="font-semibold">Target mandal</dt><dd>{item.snapshot.targetMandalId?.name || item.snapshot.targetMandalId || 'All mandals'}</dd></div>
                    <div><dt className="font-semibold">Seats</dt><dd>{item.snapshot.availableSeats ?? 'Not specified'}</dd></div>
                    <div><dt className="font-semibold">Application dates</dt><dd>{item.snapshot.startDate ? new Date(item.snapshot.startDate).toLocaleDateString() : '—'} – {item.snapshot.endDate ? new Date(item.snapshot.endDate).toLocaleDateString() : '—'}</dd></div>
                    <div className="sm:col-span-2"><dt className="font-semibold">Selection criteria</dt><dd className="whitespace-pre-line">{item.snapshot.selectionCriteria || 'Not specified'}</dd></div>
                    <div className="sm:col-span-2"><dt className="font-semibold">Contact details</dt><dd className="whitespace-pre-line">{item.snapshot.contactDetails || 'Not specified'}</dd></div>
                  </dl>
                </details>
              )}
            </li>
          ))}
        </ol>
      ) : !query.isLoading && !query.error ? (
        <p className="text-sm text-slate-600">No saved versions yet.</p>
      ) : null}
    </Panel>
  )
}
