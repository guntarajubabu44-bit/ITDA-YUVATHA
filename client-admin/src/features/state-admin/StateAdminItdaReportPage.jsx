import { useQuery } from '@tanstack/react-query'
import { ClipboardList, MapPinned } from 'lucide-react'
import { fetchStateItdaReport } from './api'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeading,
  Panel,
  Table,
  TableCell,
} from '../super-admin/ui'

function statusLabel(status = '') {
  return status.replaceAll('_', ' ')
}

export default function StateAdminItdaReportPage() {
  const report = useQuery({
    queryKey: ['state-admin', 'itda-report'],
    queryFn: fetchStateItdaReport,
  })
  const itdas = report.data?.itdas || []
  const totalApplications = Object.values(report.data?.totals || {}).reduce(
    (sum, count) => sum + count,
    0,
  )

  return (
    <>
      <PageHeading
        eyebrow={report.data?.state?.name || 'State Administration'}
        title="ITDA-wise Applications"
        description="Compare application counts and review status across every ITDA in your state."
      />
      <ErrorNotice error={report.error} onRetry={() => report.refetch()} />
      {report.isLoading ? (
        <Panel>
          <LoadingState label="Loading ITDA application totals…" />
        </Panel>
      ) : (
        <>
          <section
            aria-label="ITDA application summary"
            className="mb-5 grid gap-4 sm:grid-cols-2"
          >
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-600">Total applications</p>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-800">
                  <ClipboardList className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950">
                {totalApplications.toLocaleString()}
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-600">ITDAs in this state</p>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-800">
                  <MapPinned className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950">
                {itdas.length.toLocaleString()}
              </p>
            </article>
          </section>
          <Panel title="Applications by ITDA">
            {itdas.length ? (
              <Table
                headers={[
                  'ITDA',
                  ...((report.data?.statuses || []).map(statusLabel)),
                  'Total applications',
                ]}
              >
                {[
                  ...itdas,
                  {
                    itdaId: 'total',
                    itdaName: 'TOTAL',
                    byStatus: report.data.totals,
                    total: totalApplications,
                  },
                ].map((itda, index) => (
                  <tr
                    key={itda.itdaId}
                    className={index === itdas.length ? 'bg-slate-50 font-bold' : ''}
                  >
                    <TableCell className="font-semibold">
                      {itda.itdaName}
                      {itda.itdaCode && (
                        <span className="ml-2 text-xs font-normal text-slate-500">
                          {itda.itdaCode}
                        </span>
                      )}
                    </TableCell>
                    {(report.data?.statuses || []).map((status) => (
                      <TableCell key={status}>{itda.byStatus[status] || 0}</TableCell>
                    ))}
                    <TableCell className="font-bold">{itda.total}</TableCell>
                  </tr>
                ))}
              </Table>
            ) : (
              <EmptyState>No ITDA application data is available for this state yet.</EmptyState>
            )}
          </Panel>
        </>
      )}
    </>
  )
}
