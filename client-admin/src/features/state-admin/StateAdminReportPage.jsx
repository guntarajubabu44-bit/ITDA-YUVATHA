import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download } from 'lucide-react'
import { fetchStateDistrictReport, downloadStateDistrictReport } from './api'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeading,
  Panel,
  Table,
  TableCell,
} from '../super-admin/ui'

const colors = ['#15803d', '#ca8a04', '#2563eb', '#dc2626', '#16a34a', '#b91c1c', '#7c3aed']

function statusLabel(status = '') {
  return status.replaceAll('_', ' ')
}

export default function StateAdminReportPage() {
  const [exportError, setExportError] = useState('')
  const [exporting, setExporting] = useState('')
  const report = useQuery({
    queryKey: ['state-admin', 'district-report'],
    queryFn: fetchStateDistrictReport,
  })

  const exportReport = async (format) => {
    setExporting(format)
    setExportError('')
    try {
      const file = await downloadStateDistrictReport(format)
      const url = URL.createObjectURL(file)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `state-district-applications.${format}`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setExportError(
        error.userMessage || error.message || `Unable to export ${format.toUpperCase()}.`,
      )
    } finally {
      setExporting('')
    }
  }

  const statuses = report.data?.statuses || []
  const districts = report.data?.districts || []
  const chartData = districts.map((district) => ({
    district: district.districtName,
    ...district.byStatus,
  }))

  return (
    <>
      <PageHeading
        title="District-wise report"
        description="Application totals by status for districts in your assigned state."
        action={
          <div className="flex flex-wrap gap-2">
            {['csv', 'pdf'].map((format) => (
              <button
                key={format}
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => exportReport(format)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold uppercase text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {exporting === format ? 'Preparing…' : `Export ${format}`}
              </button>
            ))}
          </div>
        }
      />
      <ErrorNotice error={report.error} onRetry={() => report.refetch()} />
      {exportError && (
        <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
          {exportError}
        </p>
      )}
      {report.isLoading ? (
        <Panel>
          <LoadingState label="Loading district report…" />
        </Panel>
      ) : (
        <>
          <Panel title={`${report.data?.state?.name || 'State'} · Applications by status`}>
            {chartData.length ? (
              <div
                className="h-[420px] w-full"
                aria-label="Applications grouped by district and status"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 12, right: 12, bottom: 56, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="district"
                      angle={-30}
                      textAnchor="end"
                      interval={0}
                      height={72}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    {statuses.map((status, index) => (
                      <Bar
                        key={status}
                        dataKey={status}
                        name={statusLabel(status)}
                        stackId="applications"
                        fill={colors[index % colors.length]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState>No districts are assigned to this state.</EmptyState>
            )}
          </Panel>

          <Panel title="District totals" className="mt-5">
            {districts.length ? (
              <Table headers={['District', ...statuses.map(statusLabel), 'Total']}>
                {[
                  ...districts,
                  {
                    districtName: 'TOTAL',
                    byStatus: report.data.totals,
                    total: Object.values(report.data.totals).reduce((sum, count) => sum + count, 0),
                  },
                ].map((district, index) => (
                  <tr
                    key={district.districtId || 'total'}
                    className={index === districts.length ? 'bg-slate-50 font-bold' : ''}
                  >
                    <TableCell className="font-semibold">{district.districtName}</TableCell>
                    {statuses.map((status) => (
                      <TableCell key={status}>{district.byStatus[status] || 0}</TableCell>
                    ))}
                    <TableCell className="font-bold">{district.total}</TableCell>
                  </tr>
                ))}
              </Table>
            ) : (
              <EmptyState>No district data is available yet.</EmptyState>
            )}
          </Panel>
        </>
      )}
    </>
  )
}
