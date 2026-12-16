import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, ClipboardList, MapPinned, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchStateOverview } from './api'
import { ErrorNotice, LoadingState, PageHeading, Panel } from '../super-admin/ui'

const cards = [
  { key: 'verifiedStudents', label: 'Verified students', icon: UsersRound },
  { key: 'totalApplications', label: 'Applications', icon: ClipboardList },
  { key: 'awaitingDecision', label: 'Awaiting State decision', icon: ClipboardList },
  { key: 'approved', label: 'Approved', icon: CheckCircle2 },
  { key: 'rejected', label: 'Rejected', icon: CheckCircle2 },
  { key: 'districts', label: 'Districts', icon: MapPinned },
]

export default function StateAdminOverviewPage() {
  const overview = useQuery({
    queryKey: ['state-admin', 'overview'],
    queryFn: fetchStateOverview,
  })

  return (
    <>
      <PageHeading
        eyebrow={overview.data?.state?.name || 'State Administration'}
        title="Dashboard"
        description="Monitor scheme applications and make decisions on ITDA-verified submissions."
      />
      <ErrorNotice error={overview.error} onRetry={() => overview.refetch()} />
      {overview.isLoading ? (
        <Panel>
          <LoadingState label="Loading State Admin overview…" />
        </Panel>
      ) : (
        <>
          <section
            aria-label="State Admin key performance indicators"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {cards.map(({ key, label, icon: Icon }) => (
              <article
                key={key}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-600">{label}</p>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-800">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950">
                  {overview.data?.[key]?.toLocaleString() || 0}
                </p>
              </article>
            ))}
          </section>

          <Panel className="mt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">State review queue</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Only applications verified by an ITDA are ready for a State decision.
                </p>
              </div>
              <Link
                to="/state-admin/applications?status=itda_verified"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest-800 px-4 text-sm font-bold text-white hover:bg-forest-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              >
                Review applications <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </Panel>
        </>
      )}
    </>
  )
}
