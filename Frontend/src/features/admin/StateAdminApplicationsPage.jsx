import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Clock3, FileCheck2, SearchCheck, ShieldCheck, XCircle } from 'lucide-react'
import { useAuthStore } from '../../app/store'
import {
  Badge,
  Card,
  DatePicker,
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  Select,
  Skeleton,
} from '../../components/ui'
import { fetchStateApplications, fetchStateReviewFilters, fetchStateReviewSummary } from './api'

const REVIEW_STATUSES = ['itda_verified', 'state_approved', 'state_rejected']

function formatDate(value, language) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
    dateStyle: 'medium',
  }).format(date)
}

function SummaryCard({ label, value, icon: Icon, tone }) {
  return (
    <article className="flex min-h-24 items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 sm:p-4">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-extrabold leading-none text-white">
          {value === undefined ? '—' : Number(value).toLocaleString()}
        </span>
        <span className="mt-1 block text-xs leading-5 text-forest-100 sm:text-sm">{label}</span>
      </span>
    </article>
  )
}

export default function StateAdminApplicationsPage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({
    itda: '',
    district: '',
    mandal: '',
    status: searchParams.get('status') || '',
    from: '',
    to: '',
  })
  const [page, setPage] = useState(1)
  const isReadOnly = user?.role === 'super_admin'
  const reviewPath = isReadOnly ? '/super-admin/application-review' : '/admin/applications'

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const filterOptions = useQuery({
    queryKey: ['state-admin', 'review-filters'],
    queryFn: fetchStateReviewFilters,
  })
  const summaryParams = useMemo(
    () =>
      Object.fromEntries(
        Object.entries({
          itda: filters.itda,
          district: filters.district,
          mandal: filters.mandal,
          from: filters.from,
          to: filters.to,
        }).filter(([, value]) => value),
      ),
    [filters],
  )
  const summaryQuery = useQuery({
    queryKey: ['state-admin', 'review-summary', summaryParams],
    queryFn: () => fetchStateReviewSummary(summaryParams),
    refetchInterval: 60_000,
  })
  const params = {
    page,
    limit: 20,
    review: 'true',
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    ...(searchTerm ? { q: searchTerm } : {}),
  }
  const applicationsQuery = useQuery({
    queryKey: ['state-admin', 'applications', params],
    queryFn: () => fetchStateApplications(params),
    refetchInterval: 60_000,
  })
  const filterData = filterOptions.data || { itdas: [], districts: [], mandals: [] }
  const visibleItdas = filterData.itdas.filter(
    (itda) => !filters.district || itda.districtId === filters.district,
  )
  const visibleMandals = filterData.mandals.filter(
    (mandal) =>
      (!filters.district || mandal.districtId === filters.district) &&
      (!filters.itda || mandal.itdaId === filters.itda),
  )
  const applications = applicationsQuery.data?.items || []
  const pagination = applicationsQuery.data?.pagination
  const summary = summaryQuery.data
  const summaryCards = [
    { key: 'totalForwarded', icon: FileCheck2, tone: 'bg-saffron-300 text-forest-900' },
    { key: 'pending', icon: Clock3, tone: 'bg-white text-forest-800' },
    { key: 'approved', icon: CheckCircle2, tone: 'bg-forest-300 text-forest-900' },
    { key: 'rejected', icon: XCircle, tone: 'bg-red-400 text-white' },
    { key: 'autoDecided', icon: ShieldCheck, tone: 'bg-saffron-100 text-saffron-800' },
  ]

  const updateFilter = (name, value) => {
    setPage(1)
    setFilters((current) => ({
      ...current,
      [name]: value,
      ...(name === 'district' ? { itda: '', mandal: '' } : {}),
      ...(name === 'itda' ? { mandal: '' } : {}),
    }))
  }
  const updateSearch = (value) => {
    setSearch(value)
    setPage(1)
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="pattern-forest overflow-hidden rounded-3xl bg-forest-800 p-5 text-white shadow-card sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-saffron-200">
          {t('admin.brand')}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t('admin.stateReview.title')}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-forest-100">
          {t('admin.stateReview.description')}
          {isReadOnly && ` ${t('admin.stateReview.readOnlyNotice')}`}
        </p>
        <section
          aria-label={t('admin.stateReview.summaryLabel')}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5"
        >
          {summaryCards.map(({ key, icon, tone }) => (
            <SummaryCard
              key={key}
              label={t(`admin.stateReview.summary.${key}`)}
              value={summary?.[key]}
              icon={icon}
              tone={tone}
            />
          ))}
        </section>
      </header>

      {filterOptions.isError && (
        <ErrorState title={t('errors.genericTitle')} onRetry={() => filterOptions.refetch()}>
          {filterOptions.error?.userMessage || t('errors.network')}
        </ErrorState>
      )}
      {summaryQuery.isError && (
        <ErrorState title={t('errors.genericTitle')} onRetry={() => summaryQuery.refetch()}>
          {summaryQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      )}
      {applicationsQuery.isError && (
        <ErrorState title={t('errors.genericTitle')} onRetry={() => applicationsQuery.refetch()}>
          {applicationsQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      )}

      <Card>
        <h2 className="text-base font-bold text-ink">{t('admin.stateReview.filtersTitle')}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Input
            label={t('admin.stateReview.search')}
            type="search"
            maxLength={100}
            value={search}
            onChange={(event) => updateSearch(event.target.value)}
            placeholder={t('admin.stateReview.searchPlaceholder')}
          />
          <Select
            label={t('admin.stateReview.itda')}
            value={filters.itda}
            onChange={(event) => updateFilter('itda', event.target.value)}
            placeholder={t('admin.stateReview.allItdas')}
            options={visibleItdas.map((itda) => ({ value: itda.id, label: itda.name }))}
          />
          <Select
            label={t('admin.stateReview.district')}
            value={filters.district}
            onChange={(event) => updateFilter('district', event.target.value)}
            placeholder={t('admin.stateReview.allDistricts')}
            options={filterData.districts.map((district) => ({
              value: district.id,
              label: district.name,
            }))}
          />
          <Select
            label={t('admin.stateReview.mandal')}
            value={filters.mandal}
            onChange={(event) => updateFilter('mandal', event.target.value)}
            placeholder={t('admin.stateReview.allMandals')}
            options={visibleMandals.map((mandal) => ({ value: mandal.id, label: mandal.name }))}
          />
          <Select
            label={t('admin.stateReview.status')}
            value={filters.status}
            onChange={(event) => updateFilter('status', event.target.value)}
            placeholder={t('admin.stateReview.allStatuses')}
            options={REVIEW_STATUSES.map((status) => ({
              value: status,
              label: t(`youth.statuses.${status}`, { defaultValue: status.replaceAll('_', ' ') }),
            }))}
          />
          <DatePicker
            label={t('admin.stateReview.forwardedFrom')}
            value={filters.from}
            max={filters.to || undefined}
            onChange={(event) => updateFilter('from', event.target.value)}
          />
          <DatePicker
            label={t('admin.stateReview.forwardedTo')}
            value={filters.to}
            min={filters.from || undefined}
            onChange={(event) => updateFilter('to', event.target.value)}
          />
        </div>
      </Card>

      {applicationsQuery.isLoading ? (
        <div className="space-y-3" role="status" aria-label={t('styleguide.skeleton')}>
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      ) : (
        <Card className="p-0">
          {applications.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                  <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
                    <tr>
                      {[
                        'application',
                        'student',
                        'itda',
                        'location',
                        'status',
                        'forwarded',
                        'decision',
                        'action',
                      ].map((column) => (
                        <th key={column} scope="col" className="px-4 py-3">
                          {t(`admin.stateReview.columns.${column}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applications.map((application) => (
                      <tr key={application.id} className="hover:bg-forest-50/50">
                        <td className="px-4 py-3 font-semibold text-ink">
                          {application.applicationNo || application.id}
                          {application.autoDecided && (
                            <span className="mt-1 block text-xs font-semibold text-saffron-800">
                              {t('admin.stateReview.autoForwarded')}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-ink">
                            {application.student?.name || '—'}
                          </span>
                          {application.student?.mobile && (
                            <span className="block text-xs text-muted">
                              {application.student.mobile}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">{application.itda?.name || '—'}</td>
                        <td className="px-4 py-3">
                          {application.district?.name || '—'}
                          <span className="block text-xs text-muted">
                            {application.mandal || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              application.status === 'state_approved'
                                ? 'success'
                                : application.status === 'state_rejected'
                                  ? 'danger'
                                  : 'warning'
                            }
                          >
                            {t(`youth.statuses.${application.status}`, {
                              defaultValue: application.status?.replaceAll('_', ' ') || '—',
                            })}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {formatDate(application.forwardedAt, i18n.language)}
                        </td>
                        <td className="px-4 py-3">
                          {formatDate(application.decisionAt, i18n.language)}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`${reviewPath}/${encodeURIComponent(application.id)}`}
                            className="inline-flex min-h-11 items-center gap-2 font-semibold text-forest-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-500"
                          >
                            <SearchCheck className="h-4 w-4" aria-hidden="true" />
                            {t('admin.stateReview.review')}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {pagination && (
                <div className="flex flex-col gap-3 border-t border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted">
                    {t('admin.stateReview.pagination', {
                      total: Number(pagination.total || 0).toLocaleString(),
                      page: pagination.page,
                      pages: Math.max(1, pagination.totalPages),
                    })}
                  </p>
                  <Pagination
                    currentPage={page}
                    totalPages={Math.max(1, pagination.totalPages)}
                    onPageChange={setPage}
                  />
                </div>
              )}
            </>
          ) : (
            <EmptyState title={t('admin.stateReview.noResults')}>
              {t('admin.stateReview.noResultsDescription')}
            </EmptyState>
          )}
        </Card>
      )}
    </div>
  )
}
