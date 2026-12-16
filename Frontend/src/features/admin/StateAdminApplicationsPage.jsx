import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Card, ErrorState, Skeleton } from '../../components/ui'
import { fetchAdminApplications } from './api'

function formatDate(value, language) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
    dateStyle: 'medium',
  }).format(date)
}

function displayText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (!value || typeof value !== 'object') return ''
  const name = value.name || value.title || value.fullName
  if (typeof name === 'string') return name
  if (name && typeof name === 'object') {
    const localized = name.en || name.te || Object.values(name).find((item) => typeof item === 'string')
    return typeof localized === 'string' ? localized : ''
  }
  return ''
}

export default function StateAdminApplicationsPage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const applicationsQuery = useQuery({
    queryKey: ['state-admin', 'application-details', user?.id],
    queryFn: () => fetchAdminApplications(user, { page: 1, limit: 100 }),
  })

  if (applicationsQuery.isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-24 rounded-3xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    )
  }
  if (applicationsQuery.isError) {
    return (
      <ErrorState title={t('errors.genericTitle')} onRetry={() => applicationsQuery.refetch()}>
        {applicationsQuery.error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }

  const response = applicationsQuery.data?.data || applicationsQuery.data || {}
  const items = Array.isArray(response.items)
    ? response.items.filter(Boolean)
    : Array.isArray(response.applications)
      ? response.applications.filter(Boolean)
      : []
  const total = Number(response.pagination?.total ?? response.total ?? items.length)

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Application details</h1>
        <p className="mt-2 text-muted">Applicant, opportunity, ITDA, district, and submission status details.</p>
      </header>
      {response.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}
      <Card className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">Total applications</p>
        <p className="text-3xl font-extrabold text-ink">{total.toLocaleString()}</p>
      </Card>
      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                {['Application', 'Applicant', 'Opportunity', 'ITDA', 'District', 'Status', 'Submitted'].map((label) => (
                  <th key={label} scope="col" className="px-4 py-3">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((application, index) => {
                const status = String(application.status || 'unknown')
                return (
                  <tr key={application.id || application._id || index} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-ink">
                      {displayText(application.applicationNo) || displayText(application.id) || displayText(application._id) || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {displayText(application.youthName) || displayText(application.applicantName) || displayText(application.student) || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {displayText(application.opportunityTitle) || displayText(application.scheme) || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {displayText(application.itdaName) || displayText(application.itda) || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {displayText(application.districtName) || displayText(application.district) || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                        {t(`youth.statuses.${status}`, { defaultValue: status.replaceAll('_', ' ') })}
                      </span>
                    </td>
                    <td className="px-4 py-3">{formatDate(application.submittedAt || application.createdAt, i18n.language)}</td>
                  </tr>
                )
              })}
              {!items.length && (
                <tr>
                  <td colSpan="7" className="px-4 py-12 text-center text-muted">
                    No applications found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
