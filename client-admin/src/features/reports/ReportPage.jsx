import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download } from 'lucide-react'
import { useAuthStore } from '../../app/store'
import { EmptyState, ErrorNotice, LoadingState, PageHeading, Panel, Table } from '../super-admin/ui'
import { downloadApplicationReport, fetchApplicationReports } from './api'
import ReportFilters, { defaultReportRange } from './ReportFilters'

const colors = ['#15803d', '#ca8a04', '#2563eb', '#dc2626', '#16a34a', '#b91c1c', '#7c3aed']
const reportDimensions = [
  ['District', 'district'],
  ['Mandal', 'mandal'],
  ['ITDA', 'itda'],
  ['Scheme', 'scheme'],
]

function statusLabel(status = '') {
  return status.replaceAll('_', ' ')
}

function roleTitle(role) {
  if (role === 'super_admin') return 'Super Admin'
  if (role === 'state_admin') return 'State Admin'
  return 'ITDA Admin'
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Chart({ children, height = 320 }) {
  return (
    <div className="h-[320px] min-w-0 w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  )
}

function BreakdownTable({ title, rows, statuses }) {
  return (
    <Panel title={title}>
      {rows.length ? (
        <Table headers={['Name', ...statuses.map(statusLabel), 'Total']}>
          {rows.map((row) => (
            <tr key={row.id || `${title}-unassigned`}>
              <td className="px-3 py-3 font-semibold">{row.name}</td>
              {statuses.map((status) => (
                <td key={status} className="px-3 py-3 tabular-nums">
                  {row.byStatus[status] || 0}
                </td>
              ))}
              <td className="px-3 py-3 font-bold tabular-nums">{row.total}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState>No records in this date range.</EmptyState>
      )}
    </Panel>
  )
}

export default function ReportPage() {
  const user = useAuthStore((state) => state.user)
  const [range, setRange] = useState(defaultReportRange)
  const [dimension, setDimension] = useState('district')
  const [exporting, setExporting] = useState('')
  const [exportError, setExportError] = useState('')
  const report = useQuery({
    queryKey: ['application-reports', user?.id, user?.role, range.from, range.to],
    queryFn: () => fetchApplicationReports(range),
    enabled: Boolean(user?.role),
  })

  const exportReport = async (format) => {
    setExporting(format)
    setExportError('')
    try {
      const file = await downloadApplicationReport(format, range)
      saveBlob(file, `yuvatha-reports.${format}`)
    } catch (error) {
      setExportError(error.userMessage || error.message || `Unable to export ${format}.`)
    } finally {
      setExporting('')
    }
  }

  const data = report.data
  const statuses = data?.statuses || []
  const statusData = statuses.map((status) => ({
    status,
    count: data?.totalsByStatus?.[status] || 0,
  }))
  const selectedRows = data?.[dimension] || []
  const hasStatusData = statusData.some((item) => item.count > 0)
  const hasTrend = data?.monthlyTrend?.some((item) => item.total > 0)

  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow={roleTitle(user?.role)}
        title="Reports & analytics"
        description="Application status breakdowns by district, mandal, ITDA, and scheme, with a monthly trend."
      />
      <ReportFilters
        value={range}
        onApply={setRange}
        disabled={report.isFetching || Boolean(exporting)}
      />
      <div className="flex flex-wrap items-center gap-2" aria-label="Export report">
        {['csv', 'xlsx', 'pdf'].map((format) => (
          <button
            key={format}
            type="button"
            disabled={Boolean(exporting) || report.isLoading}
            onClick={() => exportReport(format)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold uppercase text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting === format ? 'Preparing…' : `Export ${format}`}
          </button>
        ))}
        {data && (
          <span className="text-sm text-slate-600">
            {data.range.from} – {data.range.to}
          </span>
        )}
      </div>
      <ErrorNotice error={report.error} onRetry={() => report.refetch()} />
      {exportError && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
          {exportError}
        </p>
      )}
      {report.isLoading ? (
        <Panel>
          <LoadingState label="Loading scoped reports…" />
        </Panel>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2 xl:col-span-1">
              <p className="text-sm font-semibold text-slate-600">Applications</p>
              <p className="mt-2 text-3xl font-extrabold tabular-nums text-forest-900">
                {data.totalApplications.toLocaleString()}
              </p>
            </div>
            {reportDimensions.map(([label, key]) => (
              <div key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-600">{label}s represented</p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-forest-900">
                  {data[key].length.toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Application status breakdown">
              {hasStatusData ? (
                <Chart>
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="48%"
                      outerRadius="70%"
                      label={({ name, value }) =>
                        `${statusLabel(name)} (${Number(value).toLocaleString()})`
                      }
                    >
                      {statusData.map((item, index) => (
                        <Cell key={item.status} fill={colors[index % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value, name) => [value, statusLabel(name)]} />
                    <Legend formatter={statusLabel} />
                  </PieChart>
                </Chart>
              ) : (
                <EmptyState>No applications in this date range.</EmptyState>
              )}
            </Panel>

            <Panel
              title="Applications by area or scheme"
              action={
                <label className="text-sm font-semibold text-slate-700">
                  Group by
                  <select
                    value={dimension}
                    onChange={(event) => setDimension(event.target.value)}
                    className="ml-2 min-h-10 rounded-lg border border-slate-300 bg-white px-2"
                  >
                    {reportDimensions.map(([label, key]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              }
            >
              {selectedRows.length ? (
                <Chart>
                  <BarChart
                    data={selectedRows.slice(0, 15).map((item) => ({
                      name: item.name,
                      ...item.byStatus,
                    }))}
                    margin={{ top: 10, right: 12, bottom: 56, left: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      angle={-30}
                      textAnchor="end"
                      interval={0}
                      height={72}
                      tick={{ fontSize: 10 }}
                    />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend formatter={statusLabel} />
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
                </Chart>
              ) : (
                <EmptyState>No group data in this date range.</EmptyState>
              )}
              {selectedRows.length > 15 && (
                <p className="mt-2 text-xs text-slate-500">Chart shows the first 15 groups.</p>
              )}
            </Panel>
          </div>

          <Panel title="Monthly application trend">
            {hasTrend ? (
              <Chart height={340}>
                <LineChart
                  data={data.monthlyTrend}
                  margin={{ top: 10, right: 16, bottom: 4, left: -12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="total"
                    name="Applications"
                    stroke="#15803d"
                    strokeWidth={3}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </Chart>
            ) : (
              <EmptyState>No application activity in this date range.</EmptyState>
            )}
          </Panel>

          <div className="grid gap-5 xl:grid-cols-2">
            {reportDimensions.map(([label, key]) => (
              <BreakdownTable
                key={key}
                title={`${label} status totals`}
                rows={data[key]}
                statuses={statuses}
              />
            ))}
          </div>
        </>
      ) : (
        <EmptyState>Reports are not available.</EmptyState>
      )}
    </div>
  )
}
