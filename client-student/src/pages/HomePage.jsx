import { useEffect, useState } from 'react'
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  BookOpenCheck,
  BriefcaseBusiness,
  CalendarDays,
  Code2,
  Compass,
  GraduationCap,
  Handshake,
  Landmark,
  Leaf,
  MapPin,
  Sparkles,
  Trophy,
  UsersRound,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '../components/ui'
import { fetchHomeItdas, fetchHomeStats, fetchLatestOpportunities } from '../features/home/api'
import OpportunityCard from '../features/opportunities/OpportunityCard'
import { fetchSchemes, fetchStudentProfile } from '../features/schemes/api'
import SchemeCard from '../features/schemes/SchemeCard'
import { useAuthStore } from '../app/store'

const categories = [
  { key: 'group1', type: 'exams', icon: Award },
  { key: 'group2', type: 'exams', icon: Award },
  { key: 'group3', type: 'exams', icon: Award },
  { key: 'group4', type: 'exams', icon: Award },
  { key: 'upsc-appsc', type: 'exams', icon: Landmark },
  { key: 'banking', type: 'exams', icon: Landmark },
  { key: 'skill-development', type: 'skills', icon: Code2 },
  { key: 'jobs', type: 'jobs', icon: BriefcaseBusiness },
  { key: 'apprenticeships', type: 'apprenticeships', icon: Handshake },
  { key: 'job-fairs', type: 'job-fairs', icon: CalendarDays },
  { key: 'sports-leadership', type: 'trainings', icon: Trophy },
]

const steps = [
  { title: 'home.stepOneTitle', body: 'home.stepOneBody', icon: BadgeCheck },
  { title: 'home.stepTwoTitle', body: 'home.stepTwoBody', icon: Compass },
  { title: 'home.stepThreeTitle', body: 'home.stepThreeBody', icon: ArrowDownRight },
]

const faqKeys = ['profile', 'opportunities', 'apply']

function SectionHeading({ title, description, action, headingId }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 id={headingId} className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {title}
        </h2>
        {description && <p className="mt-2 max-w-2xl leading-7 text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

function HomeStats({ query, t, i18n }) {
  if (query.isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-28 rounded-3xl" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return (
      <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
        {query.error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }
  if (
    !query.data ||
    !['registeredYouth', 'activeTrainings', 'itdasCovered'].some((key) =>
      Number.isFinite(query.data[key]),
    )
  ) {
    return <EmptyState title={t('data.noData')}>{t('data.noData')}</EmptyState>
  }

  const numberLocale = i18n.language === 'te' ? 'te-IN' : 'en-IN'
  const stats = [
    { key: 'registeredYouth', value: query.data.registeredYouth },
    { key: 'activeTrainings', value: query.data.activeTrainings },
    { key: 'itdasCovered', value: query.data.itdasCovered },
  ]

  return (
    <>
      {query.data.isDemo && (
        <p className="mb-3 text-xs font-semibold text-saffron-700">{t('data.sampleNotice')}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.key} className="border-forest-100 bg-white px-5 py-5 sm:px-6">
            <p className="text-sm font-semibold text-muted">{t(`home.${stat.key}`)}</p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight text-forest-700">
              {Number.isFinite(stat.value)
                ? new Intl.NumberFormat(numberLocale).format(stat.value)
                : '—'}
            </p>
          </Card>
        ))}
      </div>
    </>
  )
}

function HomeCarousel({ query, t }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const items = query.data?.items || []

  useEffect(() => setActiveIndex(0), [items.length])

  if (query.isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((item) => (
          <Skeleton key={item} className="h-64 rounded-3xl" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return (
      <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
        {query.error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }
  if (!items.length) {
    return (
      <EmptyState title={t('opportunities.emptyTitle')}>{t('opportunities.emptyBody')}</EmptyState>
    )
  }

  const item = items[activeIndex]
  return (
    <div
      aria-roledescription="carousel"
      aria-label={t('home.latest')}
      className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(220px,0.65fr)]"
    >
      <div aria-live="polite">
        <p className="sr-only">
          {t('home.carouselPosition', { current: activeIndex + 1, total: items.length })}
        </p>
        <OpportunityCard opportunity={item} compact />
      </div>
      <Card className="flex flex-col justify-between bg-forest-700 text-white">
        <div>
          <Badge variant="warning">{t('data.sample')}</Badge>
          <h3 className="mt-4 text-xl font-bold">{t('home.latest')}</h3>
          <p className="mt-2 text-sm leading-6 text-white/80">{t('home.latestDescription')}</p>
        </div>
        <div className="mt-6 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-white/80">
            {t('home.carouselPosition', { current: activeIndex + 1, total: items.length })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setActiveIndex((value) => Math.max(0, value - 1))}
              disabled={activeIndex === 0}
              aria-label={t('home.previousOpportunity')}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => setActiveIndex((value) => Math.min(items.length - 1, value + 1))}
              disabled={activeIndex === items.length - 1}
              aria-label={t('home.nextOpportunity')}
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

function HomeItdaGrid({ query, t }) {
  if (query.isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-24 rounded-2xl" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return (
      <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
        {query.error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }
  const items = query.data?.items || []
  if (!items.length)
    return <EmptyState title={t('itda.emptyTitle')}>{t('itda.emptyBody')}</EmptyState>

  return (
    <>
      {query.data?.isDemo && (
        <p className="mb-3 text-xs font-semibold text-saffron-700">{t('data.sampleNotice')}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((itda) => (
          <Link
            key={itda.id}
            to={`/itdas/${encodeURIComponent(itda.slug)}`}
            className="group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            <Card className="flex min-h-24 items-center justify-between gap-3 border-forest-100 p-4 transition group-hover:-translate-y-0.5 group-hover:border-forest-300 group-hover:shadow-soft">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-bold text-ink">{itda.name}</span>
                  {itda.isDemo && (
                    <span className="mt-1 block text-xs text-muted">{t('data.sample')}</span>
                  )}
                </span>
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-forest-700 transition group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Card>
          </Link>
        ))}
      </div>
    </>
  )
}

function Questions({ t }) {
  return (
    <div className="divide-y divide-slate-200 rounded-3xl border border-slate-100 bg-white px-5 shadow-card sm:px-7">
      {faqKeys.map((key) => (
        <details key={key} className="group py-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-lg text-left font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
            {t(`support.questions.${key}`)}
            <span
              className="text-xl text-forest-700 transition-transform group-open:rotate-45"
              aria-hidden="true"
            >
              +
            </span>
          </summary>
          <p className="pb-2 pr-7 leading-7 text-muted">{t(`support.questions.${key}Answer`)}</p>
        </details>
      ))}
    </div>
  )
}

export default function HomePage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const statsQuery = useQuery({ queryKey: ['home', 'stats'], queryFn: fetchHomeStats })
  const latestQuery = useQuery({ queryKey: ['home', 'latest'], queryFn: fetchLatestOpportunities })
  const itdasQuery = useQuery({ queryKey: ['home', 'itdas'], queryFn: fetchHomeItdas })
  const schemesQuery = useQuery({
    queryKey: ['schemes', 'active'],
    queryFn: () => fetchSchemes(),
  })
  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
    enabled: Boolean(user),
  })

  return (
    <div className="overflow-hidden">
      <section className="relative isolate">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_75%_35%,rgba(185,223,198,0.42),transparent_48%),linear-gradient(180deg,#f8faf8_0%,#f2f8f3_100%)]" />
        <div className="container-page grid min-h-[620px] items-center gap-12 py-14 sm:py-20 lg:min-h-[680px] lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-24">
          <div className="max-w-2xl">
            <p className="inline-flex min-h-9 items-center gap-2 rounded-full border border-forest-100 bg-white/80 px-3 text-xs font-bold uppercase tracking-[0.12em] text-forest-800 shadow-sm sm:text-sm sm:tracking-[0.08em]">
              <Sparkles className="h-4 w-4 text-saffron-600" aria-hidden="true" />
              {t('home.eyebrow')}
            </p>
            <h1 className="mt-6 max-w-xl text-[2.55rem] font-extrabold leading-[1.18] tracking-tight text-ink sm:text-6xl sm:leading-[1.13]">
              {t('home.headlineFirst')}{' '}
              <span className="text-forest-600">{t('home.headlineAccent')}</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-muted sm:text-lg sm:leading-8">
              {t('home.description')}
            </p>
            <p className="mt-3 max-w-lg text-sm font-bold leading-6 text-forest-700 sm:text-base">
              {t('app.tagline')}
            </p>
            <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
              <Link
                to="/register"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest-600 px-5 text-sm font-bold text-white shadow-soft transition hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              >
                {t('home.createProfile')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-200 bg-white px-5 text-sm font-bold text-forest-800 transition hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              >
                {t('home.login')}
              </Link>
            </div>
            <Link
              to="/opportunities"
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('home.explore')}
              <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <p className="mt-4 flex items-center gap-2 text-sm text-muted">
              <BadgeCheck className="h-4 w-4 text-forest-600" aria-hidden="true" />
              {t('home.trust')}
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-[500px]">
            <div
              className="low-bandwidth-decoration absolute -left-7 top-8 h-28 w-28 rounded-full bg-saffron-200/60 blur-2xl sm:-left-10 sm:h-36 sm:w-36"
              aria-hidden="true"
            />
            <div
              className="low-bandwidth-decoration absolute -right-7 bottom-8 h-36 w-36 rounded-full bg-forest-200/70 blur-2xl sm:-right-8"
              aria-hidden="true"
            />
            <div className="relative overflow-hidden rounded-[2rem] border border-white bg-white p-5 shadow-[0_32px_80px_rgba(16,70,47,0.14)] sm:p-7">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-forest-600">
                    {t('home.previewTitle')}
                  </p>
                  <p className="mt-1 text-sm text-muted">{t('app.shortTagline')}</p>
                </div>
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-saffron-100 text-saffron-700">
                  <Compass className="h-6 w-6" aria-hidden="true" />
                </span>
              </div>
              <div className="relative mt-6 overflow-hidden rounded-3xl bg-forest-700 px-5 pb-6 pt-7 text-white sm:px-7 sm:pb-8">
                <div
                  className="low-bandwidth-decoration absolute -right-5 -top-8 h-36 w-36 rounded-full border-[22px] border-white/10"
                  aria-hidden="true"
                />
                <div
                  className="low-bandwidth-decoration absolute -bottom-12 right-20 h-28 w-28 rounded-full bg-saffron-400/20 blur-xl"
                  aria-hidden="true"
                />
                <div className="relative">
                  <BookOpenCheck className="h-8 w-8 text-saffron-300" aria-hidden="true" />
                  <h2 className="mt-5 max-w-xs text-2xl font-bold leading-tight sm:text-3xl">
                    {t('home.heroCardTitle')}
                  </h2>
                  <p className="mt-3 max-w-sm text-sm leading-6 text-white/80">
                    {t('home.heroCardBody')}
                  </p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
                <div className="flex -space-x-2" aria-hidden="true">
                  <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-white bg-forest-100 text-forest-800">
                    <GraduationCap className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-white bg-saffron-100 text-saffron-700">
                    <UsersRound className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-white bg-forest-200 text-xs font-bold text-forest-800">
                    <Leaf className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <span className="text-right text-xs font-semibold leading-5 text-muted">
                  {t('home.statValue')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-10 sm:py-14" aria-labelledby="home-stats-title">
        <div className="mb-5 flex items-center gap-3">
          <h2 id="home-stats-title" className="text-xl font-extrabold text-ink">
            {t('home.stats')}
          </h2>
          {statsQuery.data?.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
        </div>
        <HomeStats query={statsQuery} t={t} i18n={i18n} />
      </section>

      <section className="bg-white py-12 sm:py-16" aria-labelledby="home-schemes-title">
        <div className="container-page">
          <SectionHeading
            headingId="home-schemes-title"
            title={t('schemes.activeSchemes')}
            description={t('schemes.description')}
            action={
              <Link
                to="/schemes"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
              >
                {t('schemes.viewAll')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
          {schemesQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <Skeleton key={item} className="h-64 rounded-3xl" />
              ))}
            </div>
          ) : schemesQuery.isError ? (
            <ErrorState title={t('errors.genericTitle')} onRetry={() => schemesQuery.refetch()}>
              {schemesQuery.error?.userMessage || t('errors.network')}
            </ErrorState>
          ) : schemesQuery.data?.length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {schemesQuery.data.slice(0, 3).map((scheme) => (
                <SchemeCard key={scheme.id} scheme={scheme} profile={profileQuery.data} />
              ))}
            </div>
          ) : (
            <EmptyState title={t('schemes.emptyTitle')}>{t('schemes.emptyBody')}</EmptyState>
          )}
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="container-page">
          <SectionHeading title={t('home.howItWorks')} />
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map(({ title, body, icon: Icon }, index) => (
              <Card key={title} className="relative overflow-hidden border-forest-100 p-5 sm:p-6">
                <span
                  className="absolute right-4 top-1 text-6xl font-black text-forest-50"
                  aria-hidden="true"
                >
                  0{index + 1}
                </span>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="relative mt-5 text-lg font-bold text-ink">{t(title)}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{t(body)}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        <SectionHeading
          title={t('home.latest')}
          description={t('home.latestDescription')}
          action={
            <Link
              to="/opportunities"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('home.viewAll')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
        <HomeCarousel query={latestQuery} t={t} />
      </section>

      <section className="bg-forest-50/70 py-12 sm:py-16">
        <div className="container-page">
          <SectionHeading
            title={t('home.categoriesTitle')}
            description={t('home.categoriesDescription')}
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map(({ key, type, icon: Icon }) => (
              <Link
                key={key}
                to={`/${type}?category=${encodeURIComponent(key)}`}
                className="group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
              >
                <Card className="flex min-h-[118px] flex-col justify-between border-forest-100 p-4 transition group-hover:-translate-y-0.5 group-hover:border-forest-300 group-hover:shadow-soft sm:min-h-[130px]">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-100 text-forest-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-3 text-sm font-bold leading-5 text-ink group-hover:text-forest-700">
                    {t(`categories.${key}`)}
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        <SectionHeading
          title={t('home.itdaTitle')}
          description={t('home.itdaDescription')}
          action={
            <Link
              to="/itdas"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('home.viewAllItdas')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
        <HomeItdaGrid query={itdasQuery} t={t} />
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="container-page">
          <SectionHeading title={t('home.faqTitle')} description={t('home.faqDescription')} />
          <Questions t={t} />
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        <div className="overflow-hidden rounded-[2rem] bg-forest-700 px-6 py-10 text-white sm:px-10 sm:py-12 lg:flex lg:items-center lg:justify-between lg:gap-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl">
              {t('home.finalTitle')}
            </h2>
            <p className="mt-3 leading-7 text-white/80">{t('home.finalDescription')}</p>
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:mt-0">
            <Link
              to="/register"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-saffron-400 px-5 text-sm font-bold text-ink hover:bg-saffron-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-forest-700"
            >
              {t('home.createProfile')}
            </Link>
            <Link
              to="/opportunities"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 px-5 text-sm font-bold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {t('home.explore')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
