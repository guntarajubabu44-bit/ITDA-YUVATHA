import { useMemo } from 'react'
import { ArrowRight, Bell, Check, CircleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { answersFromProfile, rankSchemes } from '@yuvatha/shared/eligibility'
import { Card, Skeleton } from '@yuvatha/ui'
import { useAuthStore } from '../../app/store'
import { useNotifications } from '../../features/notifications/NotificationsProvider'
import { LinkButton, QueryError } from '../components/Bits'
import { MatchMeter } from '../components/MatchSummary'
import { formatDate, useNextTranslation } from '../i18n'
import { nextStep, TRAIL_STEPS, trailPosition } from '../lib/progress'
import { useApplications, useApplyDrafts, useProfile, useSchemes } from '../lib/queries'
import { DeadlineLabel } from './Landing'

function NextStepCard({ step }) {
  const { t } = useNextTranslation()
  const scheme =
    step.scheme?.title || step.application?.scheme?.title || step.draft?.schemeTitle || ''
  const status = step.application ? t(`status.${step.application.status}.label`) : ''
  const urgent = step.kind === 'moreInfo'
  return (
    <section
      aria-labelledby="next-step-title"
      className={`rounded-3xl p-6 shadow-card ${urgent ? 'bg-terracotta-50 ring-2 ring-terracotta-300 dark:bg-terracotta-900/40' : 'bg-forest-800 text-white'}`}
    >
      <p
        className={`text-sm font-bold uppercase tracking-wide ${urgent ? 'text-terracotta-800 dark:text-terracotta-200' : 'text-turmeric-200'}`}
      >
        {t('home.nextStep.title')}
      </p>
      <h2 className="mt-2 font-heading text-2xl font-extrabold" id="next-step-title">
        {t(`home.nextStep.${step.kind}.title`, { scheme })}
      </h2>
      <p className={`mt-2 ${urgent ? 'text-text-primary' : 'text-forest-50'}`}>
        {t(`home.nextStep.${step.kind}.body`, { scheme, status, percent: step.percent ?? 0 })}
      </p>
      <Link
        className={`mt-5 inline-flex min-h-touch items-center gap-2 rounded-xl px-5 py-2 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${urgent ? 'bg-terracotta-700 text-white focus-visible:ring-terracotta-700' : 'bg-turmeric-300 text-ink focus-visible:ring-white focus-visible:ring-offset-forest-800'}`}
        to={step.to}
      >
        {t(`home.nextStep.${step.kind}.cta`)}
        <ArrowRight aria-hidden="true" className="h-5 w-5" />
      </Link>
    </section>
  )
}

// Same shape and size as NextStepCard + ProgressTrail, so the sections below do not jump when
// the profile arrives (layout shift).
function HomeLoading() {
  const { t } = useNextTranslation()
  const bar =
    'block animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700'
  return (
    <div className="grid gap-8" role="status">
      <span className="sr-only">{t('common.loading')}</span>
      <div aria-hidden="true" className="rounded-3xl bg-surface-muted p-6 shadow-card">
        <span className={`${bar} h-4 w-28`} />
        <span className={`${bar} mt-3 h-7 w-4/5`} />
        <span className={`${bar} mt-2 h-7 w-3/5`} />
        <span className={`${bar} mt-3 h-4 w-full`} />
        <span className={`${bar} mt-2 h-4 w-2/3`} />
        <span className={`${bar} mt-5 h-11 w-44 rounded-xl`} />
      </div>
      <div aria-hidden="true">
        <span className={`${bar} h-6 w-40`} />
        <div className="mt-3 grid grid-cols-5 gap-1">
          {[0, 1, 2, 3, 4].map((index) => (
            <div className="flex flex-col items-center gap-1" key={index}>
              <span className={`${bar} h-8 w-8 rounded-full`} />
              <span className={`${bar} h-3 w-12`} />
              <span className={`${bar} h-3 w-10`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ProgressTrail({ current, blocked }) {
  const { t } = useNextTranslation()
  return (
    <section aria-labelledby="trail-title">
      <h2 className="font-heading text-lg font-bold" id="trail-title">
        {t('home.trail.title')}
      </h2>
      <ol className="mt-3 grid grid-cols-5 gap-1">
        {TRAIL_STEPS.map((key, index) => {
          const state =
            index < current
              ? 'done'
              : index === current
                ? blocked
                  ? 'blocked'
                  : 'current'
                : 'upcoming'
          const styles = {
            done: 'bg-forest-600 text-white',
            current: 'bg-turmeric-300 text-ink ring-4 ring-turmeric-100',
            blocked: 'bg-terracotta-700 text-white ring-4 ring-terracotta-100',
            upcoming: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100',
          }[state]
          return (
            <li
              aria-current={index === current ? 'step' : undefined}
              className="relative flex flex-col items-center text-center"
              key={key}
            >
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 ${index <= current ? 'bg-forest-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                />
              )}
              <span
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${styles}`}
              >
                {state === 'done' ? (
                  <Check aria-hidden="true" className="h-4 w-4" />
                ) : state === 'blocked' ? (
                  <CircleAlert aria-hidden="true" className="h-4 w-4" />
                ) : (
                  index + 1
                )}
              </span>
              <span className="mt-1 text-xs font-semibold leading-tight text-text-primary">
                {t(`home.trail.steps.${key}`)}
              </span>
              <span className="sr-only">{t(`home.trail.state.${state}`)}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default function Home() {
  const { t, i18n } = useNextTranslation()
  const user = useAuthStore((state) => state.user)
  const profileQuery = useProfile()
  const applicationsQuery = useApplications()
  const schemesQuery = useSchemes()
  const draftsQuery = useApplyDrafts()
  const { notifications, previewLoading } = useNotifications()

  const profile = profileQuery.data
  const applications = useMemo(() => applicationsQuery.data || [], [applicationsQuery.data])
  const matches = useMemo(
    () =>
      profile && schemesQuery.data
        ? rankSchemes(answersFromProfile(profile), schemesQuery.data)
        : [],
    [profile, schemesQuery.data],
  )
  const appliedIds = new Set(
    applications.filter((item) => item.status !== 'withdrawn').map((item) => item.scheme?.id),
  )
  const eligibleMatches = matches.filter(
    ({ scheme, result }) => result.eligible && !appliedIds.has(scheme.id),
  )
  const loading = profileQuery.isLoading || applicationsQuery.isLoading
  const step = nextStep({ profile, applications, matches, drafts: draftsQuery.data || [] })
  const trail = trailPosition({ profile, applications })
  const name = profile?.fullName || user?.name

  return (
    <div className="container grid gap-8 py-6 lg:grid-cols-[1.4fr_1fr] lg:gap-10">
      <div className="grid content-start gap-8">
        <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">
          {name ? t('home.greeting', { name }) : t('home.greetingFallback')}
        </h1>
        {loading && <HomeLoading />}
        {profileQuery.isError && (
          <QueryError error={profileQuery.error} onRetry={() => profileQuery.refetch()} />
        )}
        {!loading && !profileQuery.isError && <NextStepCard step={step} />}
        {!loading && !profileQuery.isError && (
          <ProgressTrail blocked={trail.blocked} current={trail.current} />
        )}

        <section aria-labelledby="matches-title">
          <div className="flex items-end justify-between gap-3">
            <h2 className="font-heading text-lg font-bold" id="matches-title">
              {t('home.matches.title')}
            </h2>
            <Link
              className="min-h-touch inline-flex items-center text-sm font-semibold text-forest-800 underline dark:text-forest-200"
              to="/schemes"
            >
              {t('home.matches.seeAll')}
            </Link>
          </div>
          {schemesQuery.isLoading && <Skeleton className="mt-3" lines={3} />}
          {schemesQuery.isError && (
            <QueryError error={schemesQuery.error} onRetry={() => schemesQuery.refetch()} />
          )}
          {schemesQuery.isSuccess && profile && eligibleMatches.length === 0 && (
            <p className="mt-3 text-text-secondary">{t('home.matches.empty')}</p>
          )}
          <ul className="mt-3 grid gap-3">
            {eligibleMatches.slice(0, 3).map(({ scheme, result }) => (
              <li key={scheme.id}>
                <Card className="grid gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold text-text-primary">{scheme.title}</h3>
                    <span className="shrink-0 text-sm font-semibold text-terracotta-800 dark:text-terracotta-200">
                      <DeadlineLabel endDate={scheme.endDate} />
                    </span>
                  </div>
                  {scheme.benefits && (
                    <p className="text-sm text-text-secondary">{scheme.benefits}</p>
                  )}
                  <MatchMeter eligible={result.eligible} percent={result.matchPercent} />
                  <LinkButton
                    aria-label={`${t('schemes.apply')}: ${scheme.title}`}
                    className="justify-self-start"
                    to={`/schemes/${scheme.id}/apply`}
                  >
                    {t('schemes.apply')}
                  </LinkButton>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside aria-labelledby="alerts-title" className="content-start">
        <div className="flex items-end justify-between gap-3">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold" id="alerts-title">
            <Bell aria-hidden="true" className="h-5 w-5" />
            {t('home.alerts.title')}
          </h2>
          <Link
            className="min-h-touch inline-flex items-center text-sm font-semibold text-forest-800 underline dark:text-forest-200"
            to="/alerts"
          >
            {t('home.alerts.seeAll')}
          </Link>
        </div>
        {previewLoading && <Skeleton className="mt-3" lines={3} />}
        {!previewLoading && notifications.length === 0 && (
          <p className="mt-3 text-text-secondary">{t('home.alerts.empty')}</p>
        )}
        <ul className="mt-3 grid gap-2">
          {notifications.slice(0, 5).map((item) => (
            <li
              className={`rounded-2xl border p-3 ${item.isRead ? 'border-border bg-surface' : 'border-forest-200 bg-forest-50 dark:bg-forest-900'}`}
              key={item.id}
            >
              <p className="font-semibold text-text-primary">
                {!item.isRead && <span className="sr-only">{t('alerts.unread')}: </span>}
                {item.title}
              </p>
              {(item.body || item.message) && (
                <p className="mt-0.5 text-sm text-text-secondary">{item.body || item.message}</p>
              )}
              {item.createdAt && (
                <time className="mt-1 block text-xs text-text-secondary" dateTime={item.createdAt}>
                  {formatDate(item.createdAt, i18n.language)}
                </time>
              )}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}
