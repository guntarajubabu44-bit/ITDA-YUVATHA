import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ClipboardCheck, ClipboardList, FileCheck2, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchItdaOverview } from './api'
import { EmptyState, ErrorNotice, LoadingState, PageHeading, Panel } from '../super-admin/ui'

const metrics = [
  { key: 'youth', label: 'Verified youth', icon: UsersRound },
  { key: 'applications', label: 'Applications', icon: ClipboardList },
  { key: 'pendingDocuments', label: 'Documents needing review', icon: FileCheck2 },
  { key: 'pendingReview', label: 'Applications in ITDA review', icon: ClipboardList },
  { key: 'verified', label: 'Forwarded to State', icon: ClipboardCheck },
  { key: 'beneficiaries', label: 'Approved beneficiaries', icon: UsersRound },
]

function LocationChart({ title, data, nameKey, empty }) {
  const height = Math.max(300, Math.min(560, data.length * 38 + 72))
  return (
    <Panel title={title}>
      {data.length ? (
        <div className="w-full" style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey={nameKey} width={120} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="total" name="Applications" fill="#146c43" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState>{empty}</EmptyState>
      )}
    </Panel>
  )
}

export default function ItdaAdminOverviewPage() {
  const overview = useQuery({
    queryKey: ['itda-admin', 'overview'],
    queryFn: fetchItdaOverview,
  })
  const groups = overview.data?.groups || { mandals: [], villages: [] }
  const villages = [...groups.villages].sort((a, b) => b.total - a.total).slice(0, 12)

  return (
    <>
      <PageHeading
        eyebrow={overview.data?.itda?.name || 'ITDA Administration'}
        title="Dashboard"
        description="Review youth records, verify scheme documents, and track applications and beneficiaries in your ITDA."
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/itda-admin/schemes"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest-200 px-4 text-sm font-bold text-forest-800 hover:bg-forest-50"
            >
              Manage schemes
            </Link>
            <Link
              to="/itda-admin/certificates"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest-200 px-4 text-sm font-bold text-forest-800 hover:bg-forest-50"
            >
              Review certificates
            </Link>
            <Link
              to="/itda-admin/applications"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-forest-800 px-4 text-sm font-bold text-white hover:bg-forest-900"
            >
              Open applications
            </Link>
          </div>
        }
      />
      <ErrorNotice error={overview.error} onRetry={() => overview.refetch()} />
      {overview.isLoading ? (
        <Panel>
          <LoadingState label="Loading ITDA overview…" />
        </Panel>
      ) : (
        <>
          <section
            aria-label="ITDA key performance indicators"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {metrics.map(({ key, label, icon: Icon }) => (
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
                  {Number(overview.data?.[key] || 0).toLocaleString()}
                </p>
              </article>
            ))}
          </section>
          <section className="mt-6 grid items-start gap-5 xl:grid-cols-2">
            <LocationChart
              title="Applications by mandal"
              data={groups.mandals}
              nameKey="mandal"
              empty="No mandal application data is available."
            />
            <LocationChart
              title="Top villages by applications"
              data={villages}
              nameKey="village"
              empty="No village application data is available."
            />
          </section>
        </>
      )}
    </>
  )
}
