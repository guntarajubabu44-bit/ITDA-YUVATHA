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
import { fetchSuperAnalytics } from './api'
import { EmptyState, ErrorNotice, LoadingState, PageHeading, Panel } from './ui'

const colors = ['#166534', '#0f766e', '#d97706', '#2563eb', '#9333ea', '#dc2626', '#475569']

function Chart({ children, height = 280 }) {
  return (
    <div className="h-[280px] w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  )
}

function AnalyticsCharts({ analytics, overview = false }) {
  const statuses = analytics.applicationsByStatus || []
  const monthly = analytics.monthlyTrend || []
  const hasStatus = statuses.some((item) => item.count > 0)
  const hasTrend = monthly.some((item) => item.applications > 0)
  return (
    <>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Applications over time">
          {hasTrend ? (
            <Chart>
              <LineChart data={monthly} margin={{ top: 10, right: 12, bottom: 4, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="applications"
                  stroke="#166534"
                  strokeWidth={3}
                  dot={false}
                />
              </LineChart>
            </Chart>
          ) : (
            <EmptyState>No application activity in the last 12 months.</EmptyState>
          )}
        </Panel>
        <Panel title="Applications by status">
          {hasStatus ? (
            <Chart>
              <PieChart>
                <Pie
                  data={statuses}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="48%"
                  outerRadius="72%"
                  label={({ name, value }) => `${name.replaceAll('_', ' ')} (${value})`}
                >
                  {statuses.map((item, index) => (
                    <Cell key={item.status} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </Chart>
          ) : (
            <EmptyState>Application status data will appear here.</EmptyState>
          )}
        </Panel>
      </div>
      {!overview && (
        <div className="grid gap-5 xl:grid-cols-2">
          {[
            ['Applications by scheme', analytics.applicationsByScheme],
            ['Applications by district', analytics.applicationsByDistrict],
            ['Applications by ITDA', analytics.applicationsByItda],
          ].map(([title, data]) => (
            <Panel key={title} title={title}>
              {data?.length ? (
                <Chart height={330}>
                  <BarChart
                    data={data.slice(0, 12)}
                    margin={{ top: 8, right: 8, bottom: 45, left: -18 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                      height={65}
                      tick={{ fontSize: 10 }}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#166534" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </Chart>
              ) : (
                <EmptyState>No application records yet.</EmptyState>
              )}
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}

export default function SuperAdminAnalyticsPage({ overview = false }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['super-admin', 'analytics'],
    queryFn: fetchSuperAnalytics,
  })

  return (
    <div className="space-y-5">
      <PageHeading
        title={overview ? 'Overview' : 'Reports & analytics'}
        description={
          overview
            ? 'A live snapshot of youth-scheme applications and portal activity.'
            : 'Explore application trends by status, scheme, district, and ITDA.'
        }
      />
      <ErrorNotice error={error} onRetry={refetch} />
      {isLoading ? (
        <LoadingState />
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Verified students', data.totalStudents],
              ['Applications', data.totalApplications],
              ['Active schemes', data.activeSchemes],
              ['Admin accounts', data.totalAdmins],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <p className="text-sm font-semibold text-slate-600">{label}</p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-forest-900">
                  {Number(value || 0).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
          <AnalyticsCharts analytics={data} overview={overview} />
        </>
      ) : (
        <EmptyState>Analytics are not available yet.</EmptyState>
      )}
    </div>
  )
}
