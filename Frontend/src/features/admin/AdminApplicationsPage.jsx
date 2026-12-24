import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlarmClock, CheckCircle2, ClipboardList, Hourglass, Send } from 'lucide-react'
import { useAuthStore } from '../../app/store'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  DatePicker,
  ErrorState,
  Input,
  Pagination,
  Select,
  Skeleton,
} from '../../components/ui'
import { fetchAdminApplications, fetchAdminApplicationSchemes, updateAdminApplications } from './api'
import ItdaReviewPanel from './ItdaReviewPanel'
import SlaPill, { useNow } from './SlaPill'
import { countSlaLevels } from './sla'

// ITDA decisions; each one goes through the server's application workflow.
const STATUSES = ['itda_verified', 'more_info_needed', 'itda_rejected']
const FILTER_STATUSES = [
  'submitted',
  'under_itda_review',
  'itda_verified',
  'more_info_needed',
  'itda_rejected',
  'state_approved',
  'state_rejected',
  'withdrawn',
]

// Queue views: what needs the ITDA now, what waits for the student, what went to the State.
const QUEUES = [
  { value: 'needsAction', status: 'submitted,under_itda_review', sort: 'oldest', countKey: 'needsAction' },
  { value: 'waiting', status: 'more_info_needed', countKey: 'waitingForStudent' },
  { value: 'forwarded', status: 'itda_verified', countKey: 'forwarded' },
  { value: 'all', status: '', countKey: 'total' },
]

function statusVariant(status) {
  if (['state_approved', 'itda_verified'].includes(status)) return 'success'
  if (['state_rejected', 'itda_rejected'].includes(status)) return 'danger'
  return 'warning'
}

function formatSubmittedDate(value, language) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', { dateStyle: 'medium' }).format(date)
}

function StatTile({ icon: Icon, label, value, tone, active, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`flex min-h-20 flex-col items-start gap-2 rounded-2xl border p-3 text-left sm:min-h-24 sm:flex-row sm:items-center sm:gap-4 sm:p-4 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 ${active ? 'border-saffron-300 bg-white/15' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl sm:h-11 sm:w-11 ${tone}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <span>
        <span className="block text-2xl font-extrabold leading-none text-white">{Number(value || 0).toLocaleString()}</span>
        <span className="mt-1 block text-sm text-forest-100">{label}</span>
      </span>
    </button>
  )
}

export default function AdminApplicationsPage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const now = useNow()
  const [queue, setQueue] = useState('needsAction')
  const [opportunityId, setOpportunityId] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [search, setSearch] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState('oldest')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState([])
  const [decisionStatus, setDecisionStatus] = useState('itda_verified')
  const [remarks, setRemarks] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [result, setResult] = useState(null)
  const [reviewIndex, setReviewIndex] = useState(-1)
  const [focusIndex, setFocusIndex] = useState(0)
  const remarkRequired = decisionStatus !== 'itda_verified'
  // Only ITDA Admins decide here; Super Admins see the same list read-only.
  const canDecide = user?.role === 'itda_admin'
  const activeQueue = QUEUES.find((item) => item.value === queue) || QUEUES[0]

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const schemesQuery = useQuery({
    queryKey: ['admin', 'application-schemes', user?.id],
    queryFn: () => fetchAdminApplicationSchemes(user),
  })
  const query = useQuery({
<<<<<<< Updated upstream
    queryKey: [
      'admin',
      'applications',
      user?.id,
      opportunityId,
      filterStatus,
      searchTerm,
      from,
      to,
      sort,
      page,
      queue,
    ],
    queryFn: () => fetchAdminApplications(user, {
      opportunityId: opportunityId || undefined,
      status: filterStatus || activeQueue.status || undefined,
      q: searchTerm || undefined,
      from: from || undefined,
      to: to || undefined,
      sort: sort || activeQueue.sort,
      page,
      limit: 20,
    }),
    placeholderData: (previousData) => previousData,
    refetchInterval: 60_000,
  })
  const updateMutation = useMutation({
    mutationFn: () => updateAdminApplications(user, { applicationIds: selectedIds, status: decisionStatus, remarks }),
    onSuccess: (data) => {
      setResult(data)
      setSelectedIds((data.failed || []).map((item) => item.id))
=======
    queryKey: ['admin', 'applications', user?.id, opportunityId],
    queryFn: () => fetchAdminApplications(user, { opportunityId: opportunityId || undefined, page: 1, limit: 100 }),
    enabled: Boolean(opportunityId),
  })
  const updateMutation = useMutation({
    mutationFn: () => updateAdminApplications(user, { opportunityId, applicationIds: selectedIds, status, remarks, notifyApplicants: notify }),
    onSuccess: () => {
      setSelectedIds([])
>>>>>>> Stashed changes
      setRemarks('')
      setErrorMessage('')
      queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    },
    onError: (error) => {
      setResult(null)
      setErrorMessage(error.userMessage || t('errors.genericBody'))
    },
  })

  const pageData = query.data || {}
  const items = useMemo(() => (Array.isArray(pageData.items) ? pageData.items : []), [pageData.items])
  const slaCounts = useMemo(() => countSlaLevels(items, now), [items, now])
  const summary = pageData.summary || {}
  const pagination = pageData.pagination

  const openReview = useCallback((index) => setReviewIndex(index), [])
  useEffect(() => {
    if (reviewIndex >= 0) return undefined
    const onKeyDown = (event) => {
      if (!canDecide || event.target.closest?.('input, textarea, select, [role="dialog"]') || !items.length) return
      if (event.key === 'j') setFocusIndex((index) => Math.min(items.length - 1, index + 1))
      else if (event.key === 'k') setFocusIndex((index) => Math.max(0, index - 1))
      else if (event.key === 'Enter' && event.target === document.body) openReview(focusIndex)
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [canDecide, focusIndex, items.length, openReview, reviewIndex])

  if (query.isLoading || schemesQuery.isLoading) return <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-40 rounded-3xl" /><Skeleton className="h-80 rounded-3xl" /></div>
  if (query.isError || schemesQuery.isError) {
    const error = query.error || schemesQuery.error
    return <ErrorState title={t('errors.genericTitle')} onRetry={() => { query.refetch(); schemesQuery.refetch() }}>{error?.userMessage || t('errors.network')}</ErrorState>
  }

<<<<<<< Updated upstream
  const options = (schemesQuery.data?.items || []).map((item) => ({ value: item.id, label: item.title }))
=======
  const items = query.data?.items || []
  const options = (opportunitiesQuery.data.items || []).map((item) => ({ value: item.id, label: item.title }))
>>>>>>> Stashed changes
  const allVisibleSelected = items.length > 0 && items.every((item) => selectedIds.includes(item.id))
  const toggleOne = (id, checked) => setSelectedIds((current) => checked ? [...new Set([...current, id])] : current.filter((value) => value !== id))
  const toggleVisible = (checked) => setSelectedIds((current) => checked
    ? [...new Set([...current, ...items.map((item) => item.id)])]
    : current.filter((id) => !items.some((item) => item.id === id)))
  const changeQueue = (value) => {
    setQueue(value)
    setFilterStatus('')
    setSort(QUEUES.find((item) => item.value === value)?.sort || 'newest')
    setPage(1)
    setSelectedIds([])
    setResult(null)
    setFocusIndex(0)
    setReviewIndex(-1)
  }
  const changeFilter = (callback) => {
    callback()
    setPage(1)
    setSelectedIds([])
    setReviewIndex(-1)
  }
  const reviewing = reviewIndex >= 0 ? items[reviewIndex] : null
  const dueSoon = slaCounts.soon + slaCounts.urgent + slaCounts.overdue

  return (
    <div className="space-y-6">
<<<<<<< Updated upstream
      <header className="pattern-forest overflow-hidden rounded-3xl bg-forest-800 p-5 text-white shadow-card sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-saffron-200">{t('admin.brand')}</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{t('admin.queue.title')}</h1>
            <p className="mt-2 text-forest-100">{t('admin.applications.description')}</p>
          </div>
          {canDecide && pageData.slaHours > 0 && (
            <p className="inline-flex items-center gap-2 rounded-full bg-saffron-400/20 px-4 py-2 text-sm font-semibold text-saffron-100">
              <AlarmClock className="h-4 w-4" aria-hidden="true" />
              {t('admin.queue.slaBanner', { hours: pageData.slaHours })}
            </p>
          )}
=======
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-normal text-ink">{t('admin.applications.title')}</h1>
        <p className="mt-2 text-muted">{t('admin.applications.description')}</p>
      </header>
      {query.data?.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">{t('data.sampleNotice')}</p>}

      <Card className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-end">
        <Select label={t('admin.applications.filterOpportunity')} value={opportunityId} onChange={(event) => { setOpportunityId(event.target.value); setSelectedIds([]) }} options={options} placeholder={t('admin.applications.allOpportunities')} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select label={t('admin.applications.newStatus')} value={status} onChange={(event) => setStatus(event.target.value)} options={STATUSES.map((value) => ({ value, label: t(`youth.statuses.${value}`) }))} />
          <Input label={t('admin.applications.remarks')} value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder={t('admin.applications.remarksPlaceholder')} />
          <Checkbox label={t('admin.applications.notifyApplicants')} checked={notify} onChange={(event) => setNotify(event.target.checked)} />
          <Button onClick={() => updateMutation.mutate()} disabled={!selectedIds.length} loading={updateMutation.isPending}>{t('admin.applications.applyBulk', { count: selectedIds.length })}</Button>
>>>>>>> Stashed changes
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatTile icon={ClipboardList} label={t('admin.queue.tabs.needsAction')} value={summary.needsAction} tone="bg-saffron-400 text-forest-900" active={queue === 'needsAction'} onClick={() => changeQueue('needsAction')} />
          <StatTile icon={AlarmClock} label={t('admin.queue.dueSoon')} value={queue === 'needsAction' ? dueSoon : '—'} tone="bg-red-500 text-white" active={false} onClick={() => changeQueue('needsAction')} />
          <StatTile icon={Hourglass} label={t('admin.queue.tabs.waiting')} value={summary.waitingForStudent} tone="bg-white text-forest-800" active={queue === 'waiting'} onClick={() => changeQueue('waiting')} />
          <StatTile icon={Send} label={t('admin.queue.tabs.forwarded')} value={summary.forwarded} tone="bg-forest-300 text-forest-900" active={queue === 'forwarded'} onClick={() => changeQueue('forwarded')} />
        </div>
      </header>
      {pageData.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">{t('data.sampleNotice')}</p>}

      <div role="tablist" aria-label={t('admin.queue.title')} className="flex gap-2 overflow-x-auto">
        {QUEUES.map((item) => (
          <button key={item.value} type="button" role="tab" aria-selected={queue === item.value} onClick={() => changeQueue(item.value)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${queue === item.value ? 'bg-forest-700 text-white' : 'bg-white text-ink shadow-sm hover:bg-forest-50'}`}>
            {t(`admin.queue.tabs.${item.value}`)}
            <span className={`rounded-full px-2 text-xs ${queue === item.value ? 'bg-white/20' : 'bg-slate-100'}`}>{summary[item.countKey] ?? 0}</span>
          </button>
        ))}
      </div>

      <Card className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Input
          label={t('admin.queue.search')}
          type="search"
          maxLength={100}
          value={search}
          onChange={(event) => changeFilter(() => setSearch(event.target.value))}
          placeholder={t('admin.queue.searchPlaceholder')}
        />
        <Select
          label={t('admin.applications.filterOpportunity')}
          value={opportunityId}
          onChange={(event) => changeFilter(() => setOpportunityId(event.target.value))}
          options={options}
          placeholder={t('admin.applications.allOpportunities')}
        />
        <Select
          label={t('admin.queue.filterStatus')}
          value={filterStatus}
          onChange={(event) => {
            setQueue('all')
            changeFilter(() => setFilterStatus(event.target.value))
          }}
          options={FILTER_STATUSES.map((value) => ({
            value,
            label: t(`youth.statuses.${value}`, { defaultValue: value.replaceAll('_', ' ') }),
          }))}
          placeholder={t('admin.queue.allStatuses')}
        />
        <Select
          label={t('admin.queue.sortBySubmission')}
          value={sort}
          onChange={(event) => changeFilter(() => setSort(event.target.value))}
          options={[
            { value: 'newest', label: t('admin.queue.newestFirst') },
            { value: 'oldest', label: t('admin.queue.oldestFirst') },
          ]}
        />
        <DatePicker
          label={t('admin.queue.submittedFrom')}
          value={from}
          max={to || undefined}
          onChange={(event) => changeFilter(() => setFrom(event.target.value))}
        />
        <DatePicker
          label={t('admin.queue.submittedTo')}
          value={to}
          min={from || undefined}
          onChange={(event) => changeFilter(() => setTo(event.target.value))}
        />
        {canDecide && (
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end xl:col-span-4">
            <Select
              label={t('admin.applications.newStatus')}
              value={decisionStatus}
              onChange={(event) => setDecisionStatus(event.target.value)}
              options={STATUSES.map((value) => ({
                value,
                label: t(`admin.applications.actions.${value}`),
              }))}
            />
            <Input
              label={t('admin.applications.remarks')}
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder={t('admin.applications.remarksPlaceholder')}
              required={remarkRequired}
            />
            <Button
              onClick={() => updateMutation.mutate()}
              disabled={!selectedIds.length || (remarkRequired && !remarks.trim())}
              loading={updateMutation.isPending}
            >
              {t('admin.applications.applyBulk', { count: selectedIds.length })}
            </Button>
          </div>
        )}
      </Card>
      {result && (
        <div role="status" className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-900">
          {t('admin.applications.bulkResult', { updated: result.updated ?? 0, failed: result.failed?.length ?? 0 })}
          {result.failed?.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-red-800">
              {result.failed.map((item) => {
                const application = items.find((entry) => entry.id === item.id)
                return <li key={item.id}>{application?.applicationNo || application?.youthName || item.id}: {item.message}</li>
              })}
            </ul>
          )}
        </div>
      )}
      {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                {canDecide && <th scope="col" className="px-4 py-3"><Checkbox aria-label={t('admin.applications.selectVisible')} checked={allVisibleSelected} onChange={(event) => toggleVisible(event.target.checked)} /></th>}
                {['applicant', 'opportunity', 'documents', 'submitted', 'status', 'timeLeft'].map((column) => <th key={column} scope="col" className="px-4 py-3">{t(column === 'documents' || column === 'timeLeft' ? `admin.queue.columns.${column}` : `admin.applications.${column}`)}</th>)}
                <th scope="col" className="px-4 py-3"><span className="sr-only">{t('admin.queue.review')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((application, index) => (
                <tr key={application.id} className={`hover:bg-forest-50/50 ${focusIndex === index ? 'bg-saffron-50/70' : ''}`}>
                  {canDecide && <td className="px-4 py-3"><Checkbox aria-label={t('admin.applications.selectApplicant', { name: application.youthName })} checked={selectedIds.includes(application.id)} onChange={(event) => toggleOne(application.id, event.target.checked)} /></td>}
                  <td className="px-4 py-3 font-semibold text-ink">{application.youthName}<span className="block text-xs font-normal text-muted">{application.applicationNo || application.id}</span></td>
                  <td className="px-4 py-3">{application.opportunityTitle}<span className="block text-xs text-muted">{application.itdaName}</span></td>
                  <td className="px-4 py-3">
                    {Number.isFinite(application.documentCount) ? (
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className={`h-4 w-4 ${application.documentCount && application.verifiedDocumentCount === application.documentCount ? 'text-forest-600' : 'text-slate-300'}`} aria-hidden="true" />
                        {t('admin.queue.documentsVerified', { verified: application.verifiedDocumentCount ?? 0, total: application.documentCount })}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-3">{formatSubmittedDate(application.submittedAt, i18n.language)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(application.status)}>{t(`youth.statuses.${application.status}`, { defaultValue: application.status })}</Badge></td>
                  <td className="px-4 py-3"><SlaPill dueAt={application.decisionDueAt} /></td>
                  <td className="px-4 py-3 text-right">{canDecide && <Button size="sm" onClick={() => { setFocusIndex(index); openReview(index) }}>{t('admin.queue.review')}</Button>}</td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={canDecide ? 8 : 7} className="px-4 py-12 text-center text-muted">{t(queue === 'needsAction' && !filterStatus && !searchTerm && !opportunityId && !from && !to ? 'admin.queue.allClear' : 'admin.applications.noResults')}</td></tr>}
            </tbody>
          </table>
        </div>
        {canDecide && items.length > 0 && <p className="border-t border-slate-100 px-4 py-3 text-xs text-muted">{t('admin.queue.shortcuts')}</p>}
      </Card>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            {t('admin.queue.pagination', {
              total: Number(pagination.total || 0).toLocaleString(),
              page: pagination.page,
              pages: pagination.totalPages,
            })}
          </p>
          <Pagination
            currentPage={page}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => {
              setPage(nextPage)
              setReviewIndex(-1)
              setSelectedIds([])
            }}
          />
        </div>
      )}

      {reviewing && (
        <ItdaReviewPanel
          application={reviewing}
          onClose={() => setReviewIndex(-1)}
          onPrevious={reviewIndex > 0 ? () => setReviewIndex(reviewIndex - 1) : undefined}
          onNext={reviewIndex < items.length - 1 ? () => setReviewIndex(reviewIndex + 1) : undefined}
        />
      )}
    </div>
  )
}
