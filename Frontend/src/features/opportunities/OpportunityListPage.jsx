import { useEffect, useMemo, useRef, useState } from 'react'
import { Filter, Mic, MicOff, X } from 'lucide-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
<<<<<<< Updated upstream
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Button, Card, Drawer, EmptyState, ErrorState, Input, Pagination, Select, Skeleton } from '../../components/ui'
import { POSTED_OPPORTUNITY_TYPES, fetchOpportunities, fetchOpportunityItdas, fetchStudentOpportunities } from './api'
=======
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BottomSheet, Button, Card, EmptyState, ErrorState, Input, Pagination, Select, Skeleton } from '../../components/ui'
import { fetchItdas } from '../itda/api'
import { fetchOpportunities } from './api'
>>>>>>> Stashed changes
import OpportunityCard from './OpportunityCard'
import OpportunityFilters from './OpportunityFilters'
import { clearFilterParams, updateFilterParams } from './filterParams'

const pageTitles = {
  all: 'opportunities.allTitle',
  training: 'opportunities.trainingTitle',
  job: 'opportunities.jobTitle',
  exam: 'opportunities.examTitle',
  skill: 'opportunities.skillTitle',
  apprenticeship: 'opportunities.apprenticeshipTitle',
  job_fair: 'opportunities.jobFairTitle',
}

<<<<<<< Updated upstream
// Category tabs: government schemes first, then what ITDA and State offices post.
const CATEGORY_TABS = [
  { to: '/opportunities', type: 'scheme' },
  { to: '/jobs', type: 'job' },
  { to: '/trainings', type: 'training' },
  { to: '/exams', type: 'exam' },
  { to: '/job-fairs', type: 'job_fair' },
  { to: '/skills', type: 'skill' },
  { to: '/apprenticeships', type: 'apprenticeship' },
]

function CategoryTabs() {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('opportunities.categoriesLabel')} className="mt-6 flex gap-2 overflow-x-auto pb-1">
      {CATEGORY_TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end
          className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${isActive ? 'bg-forest-700 text-white' : 'bg-white text-ink shadow-sm hover:bg-forest-50'}`}>
          {t(`opportunities.types.${tab.type}`)}
        </NavLink>
      ))}
    </nav>
  )
}

=======
const discoveryTabs = [
  { type: 'all', path: '/opportunities', key: 'allTitle' },
  { type: 'training', path: '/trainings', key: 'trainingTitle' },
  { type: 'job', path: '/jobs', key: 'jobTitle' },
  { type: 'exam', path: '/exams', key: 'examTitle' },
  { type: 'skill', path: '/skills', key: 'skillTitle' },
  { type: 'apprenticeship', path: '/apprenticeships', key: 'apprenticeshipTitle' },
  { type: 'job_fair', path: '/job-fairs', key: 'jobFairTitle' },
]

>>>>>>> Stashed changes
function ListSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[0, 1, 2, 3].map((item) => <Card key={item} className="space-y-4"><Skeleton className="h-7 w-2/3" /><Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-4/5" /><Skeleton className="mt-6 h-10 w-1/3" /></Card>)}
    </div>
  )
}

export default function OpportunityListPage({ type = 'all' }) {
  const { t, i18n } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchDraft, setSearchDraft] = useState(searchParams.get('q') || '')
  const [voiceListening, setVoiceListening] = useState(false)
  const [voiceMessage, setVoiceMessage] = useState('')
  const recognitionRef = useRef(null)
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  const voiceSupported = Boolean(SpeechRecognition)
  const committedSearch = searchParams.get('q') || ''
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const isStudent = ['student', 'youth'].includes(user?.role)
  // Jobs, trainings, exams and events are matched to each student, so they need a student sign-in.
  const posted = POSTED_OPPORTUNITY_TYPES.includes(type)
  const needsSignIn = posted && !isStudent

  useEffect(() => setSearchDraft(committedSearch), [committedSearch])

  useEffect(() => () => recognitionRef.current?.abort(), [])

  useEffect(() => {
    if (searchDraft.trim() === committedSearch) return undefined
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams)
      const value = searchDraft.trim()
      if (value) next.set('q', value)
      else next.delete('q')
      next.delete('page')
      setSearchParams(next, { replace: true })
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchDraft, committedSearch, searchParams, setSearchParams])

  const params = useMemo(() => {
    const values = Object.fromEntries(searchParams.entries())
    return {
      ...values,
      page: Number(values.page) || 1,
      limit: 6,
      ...(type !== 'all' ? { type } : {}),
    }
  }, [searchParams, type])

  const opportunitiesQuery = useQuery({
    queryKey: [posted ? 'student-opportunities' : 'opportunities', params],
    queryFn: () => (posted ? fetchStudentOpportunities(params) : fetchOpportunities(params)),
    enabled: !needsSignIn,
    placeholderData: keepPreviousData,
  })
  const itdasQuery = useQuery({
    queryKey: ['itdas', 'filter-options'],
    queryFn: fetchOpportunityItdas,
  })

  const updateFilter = (key, value) => {
    const next = updateFilterParams(searchParams, key, value)
    setSearchParams(next, { replace: true })
  }

  const clearFilters = () => {
    setSearchDraft('')
    setSearchParams(clearFilterParams(), { replace: true })
  }

  const toggleVoiceSearch = () => {
    if (!SpeechRecognition) return
    if (recognitionRef.current) {
      recognitionRef.current.abort()
      recognitionRef.current = null
      setVoiceListening(false)
      setVoiceMessage(t('voiceSearch.cancelled'))
      return
    }

    setVoiceMessage('')
    const recognition = new SpeechRecognition()
    recognition.lang = 'te-IN'
    recognition.continuous = false
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim()
      if (transcript) {
        setSearchDraft(transcript)
        setVoiceMessage(t('voiceSearch.searching', { query: transcript }))
      } else {
        setVoiceMessage(t('voiceSearch.noSpeech'))
      }
    }
    recognition.onerror = (event) => {
      if (event.error === 'aborted') return
      const messageKey = {
        'not-allowed': 'permissionDenied',
        'service-not-allowed': 'permissionDenied',
        'no-speech': 'noSpeech',
        'audio-capture': 'noMicrophone',
        network: 'network',
      }[event.error] || 'failed'
      setVoiceMessage(t(`voiceSearch.${messageKey}`))
    }
    recognition.onend = () => {
      recognitionRef.current = null
      setVoiceListening(false)
    }

    try {
      recognitionRef.current = recognition
      recognition.start()
      setVoiceListening(true)
    } catch {
      recognitionRef.current = null
      setVoiceListening(false)
      setVoiceMessage(t('voiceSearch.failed'))
    }
  }

  const activeFilterCount = ['category', 'itda', 'qualification', 'mode', 'lastDate', 'status']
    .filter((key) => searchParams.has(key)).length
  const items = opportunitiesQuery.data?.items || []
  const pagination = opportunitiesQuery.data?.pagination
  const [filtersOpen, setFiltersOpen] = useState(false)

  const filters = (
    <OpportunityFilters
      filters={Object.fromEntries(searchParams.entries())}
      itdas={itdasQuery.data?.items || []}
      itdaLoading={itdasQuery.isLoading}
      itdaError={itdasQuery.isError}
      onChange={updateFilter}
      onClear={clearFilters}
      onDone={() => setFiltersOpen(false)}
    />
  )

  return (
    <div className="container-page py-9 sm:py-12">
      <header className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('app.name')}</p>
<<<<<<< Updated upstream
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{t(pageTitles[type] || pageTitles.all)}</h1>
        <p className="mt-3 leading-7 text-muted">{t(posted ? 'opportunities.matchedDescription' : 'opportunities.listDescription')}</p>
=======
        <h1 className="mt-2 text-3xl font-extrabold tracking-normal text-ink sm:text-4xl">{t(pageTitles[type] || pageTitles.all)}</h1>
        <p className="mt-3 leading-7 text-muted">{t('opportunities.listDescription')}</p>
>>>>>>> Stashed changes
      </header>
      <CategoryTabs />

      <nav aria-label={t('opportunities.discoveryTabs')} className="mt-5 -mx-1 flex gap-2 overflow-x-auto pb-2">
        {discoveryTabs.map((tab) => <Link key={tab.type} to={`${tab.path}${searchParams.size ? `?${searchParams}` : ''}`} aria-current={type === tab.type ? 'page' : undefined} className={`inline-flex min-h-12 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${type === tab.type ? 'border-primary bg-primary text-on-primary' : 'border-border bg-surface-raised text-muted hover:text-primary'}`}>{t(`opportunities.${tab.key}`)}</Link>)}
      </nav>

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <Card className="sticky top-24">
            <h2 className="mb-5 text-lg font-bold text-ink">{t('opportunities.filters')}</h2>
            {itdasQuery.isError && <ErrorState title={t('errors.genericTitle')} onRetry={() => itdasQuery.refetch()}>{itdasQuery.error?.userMessage || t('errors.network')}</ErrorState>}
            {!itdasQuery.isError && filters}
          </Card>
        </aside>

        <section aria-label={t('opportunities.allTitle')} className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-1 items-end gap-2">
              <div className="min-w-0 flex-1">
              <Input
                label={t('opportunities.search')}
                placeholder={t('opportunities.searchPlaceholder')}
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                type="search"
                autoComplete="off"
              />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={toggleVoiceSearch}
                disabled={!voiceSupported}
                aria-label={voiceListening ? t('voiceSearch.stop') : t('voiceSearch.start')}
                aria-pressed={voiceListening}
                title={!voiceSupported ? t('voiceSearch.unsupported') : undefined}
              >
                {voiceListening ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
              </Button>
            </div>
            <Button variant="outline" className="lg:hidden" onClick={() => setFiltersOpen(true)}>
              <Filter className="h-4 w-4" aria-hidden="true" />
              {t('opportunities.filters')}
              {activeFilterCount > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-forest-100 px-1 text-xs text-forest-800">{activeFilterCount}</span>}
            </Button>
            <div className="sm:w-52">
              <Select
                label={t('opportunities.sort')}
                value={searchParams.get('sort') || 'newest'}
                onChange={(event) => updateFilter('sort', event.target.value)}
                options={[
                  { value: 'newest', label: t('opportunities.sortNewest') },
                  { value: 'deadline', label: t('opportunities.sortDeadline') },
                { value: 'relevance', label: t('opportunities.sortRelevance') },
                ]}
              />
            </div>
          </div>
          <p aria-live="polite" className={`mt-2 min-h-5 text-sm ${voiceMessage ? 'text-forest-700' : 'text-muted'}`}>
            {voiceMessage || (!voiceSupported ? t('voiceSearch.unsupported') : voiceListening ? t('voiceSearch.listening') : '')}
          </p>

          <div className="mt-2 flex flex-wrap gap-2" aria-label={t('opportunities.activeFilters')}>
            {[...searchParams.entries()].filter(([key, value]) => key !== 'page' && value).map(([key, value]) => (
              <button key={key} type="button" onClick={() => updateFilter(key, '')} className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-surface-raised px-3 text-sm text-ink hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" aria-label={`${t('ui.dismiss')}: ${key}`}>
                <span>{key === 'q' ? t('opportunities.search') : key === 'itda' ? (itdasQuery.data?.items || []).find((item) => item.id === value)?.name || t('opportunities.itda') : t(`opportunities.${key}`, { defaultValue: key })}: {value}</span><X className="h-4 w-4" aria-hidden="true" />
              </button>
            ))}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm font-semibold text-muted">
              {needsSignIn ? '' : opportunitiesQuery.isLoading
                ? t('styleguide.loading')
                : t('opportunities.results', {
                  count: pagination?.total || 0,
                  formattedCount: new Intl.NumberFormat(i18n.language === 'te' ? 'te-IN' : 'en-IN').format(pagination?.total || 0),
                })}
            </p>
            {opportunitiesQuery.data?.isDemo && <p className="text-xs font-semibold text-saffron-700">{t('data.sampleNotice')}</p>}
          </div>

          <div className="mt-4">
            {needsSignIn && (
              <EmptyState title={t('opportunities.signInTitle')} action={<Link to="/student/login" state={{ from: location }} className="inline-flex min-h-11 items-center rounded-xl bg-forest-600 px-5 text-sm font-bold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">{t('opportunities.signInAction')}</Link>}>
                {t('opportunities.signInBody')}
              </EmptyState>
            )}
            {opportunitiesQuery.isLoading && !needsSignIn && <ListSkeleton />}
            {opportunitiesQuery.isError && (
              <ErrorState title={t('errors.genericTitle')} onRetry={() => opportunitiesQuery.refetch()}>
                {opportunitiesQuery.error?.userMessage || t('errors.network')}
              </ErrorState>
            )}
            {opportunitiesQuery.isSuccess && items.length === 0 && (
              <EmptyState title={t('opportunities.emptyTitle')} action={<Button variant="outline" onClick={clearFilters}>{t('opportunities.clearFilters')}</Button>}>
                {t('opportunities.emptyBody')}
              </EmptyState>
            )}
            {opportunitiesQuery.isSuccess && items.length > 0 && (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  {items.map((item) => <OpportunityCard key={item.id} opportunity={item} />)}
                </div>
                <div className="mt-7">
                  <Pagination
                    currentPage={pagination.page}
                    totalPages={pagination.totalPages}
                    onPageChange={(page) => updateFilter('page', String(page))}
                  />
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      <BottomSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title={t('opportunities.filters')}>
        {itdasQuery.isError ? (
          <ErrorState title={t('errors.genericTitle')} onRetry={() => itdasQuery.refetch()}>{itdasQuery.error?.userMessage || t('errors.network')}</ErrorState>
        ) : filters}
      </BottomSheet>
    </div>
  )
}
