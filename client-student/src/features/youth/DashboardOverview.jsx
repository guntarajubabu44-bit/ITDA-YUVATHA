import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  Building2,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  Megaphone,
  Users,
} from 'lucide-react'
import { Skeleton } from '../../components/ui'
import { useAuthStore } from '../../app/store'
import { useNotifications } from '../notifications/NotificationsProvider'
import { fetchHomeStats } from '../home/api'
import { fetchCertificateEligibility } from '../schemes/api'

const certificateTypes = ['type_1', 'type_2', 'type_3', 'type_4', 'type_5']
const tileColors = [
  'bg-forest-50 text-forest-800',
  'bg-navy-50 text-navy-800',
  'bg-green-50 text-green-800',
  'bg-teal-50 text-teal-800',
  'bg-saffron-50 text-saffron-800',
]

function formatDay(value, language) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date)
}

function formatCount(value, language) {
  return typeof value === 'number'
    ? new Intl.NumberFormat(language === 'te' ? 'te-IN' : 'en-IN').format(value)
    : '–'
}

export function DashboardHero() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const firstName = String(user?.name || '')
    .trim()
    .split(/\s+/)[0]
  return (
    <section className="overflow-hidden rounded-3xl border border-cream-300 bg-white shadow-card">
      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
        <div className="p-5 sm:p-8">
          {firstName && (
            <p className="text-sm font-semibold text-forest-700">
              {t('portal.greeting', { name: firstName })}
            </p>
          )}
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">
            {t('portal.welcome')}
            <span className="block text-4xl tracking-tight text-forest-700 sm:text-5xl">
              {t('app.name')}
            </span>
          </h1>
          <p className="mt-2 text-lg font-bold text-ink-800">{t('portal.brandTagline')}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 text-base italic text-ink-700">
            <span>{t('portal.motto.learn')}</span>
            <span aria-hidden="true">•</span>
            <span>{t('portal.motto.train')}</span>
            <span aria-hidden="true">•</span>
            <span>{t('portal.motto.career')}</span>
          </p>
          <Link
            to="/opportunities"
            className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-forest-600 px-6 font-bold text-white shadow-md hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
          >
            {t('portal.explore')}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid min-h-72 grid-cols-2 overflow-hidden border-t border-cream-300 md:min-h-80 md:border-l md:border-t-0">
          <div
            role="img"
            aria-label={t('auth.registrationStudentPhotoAlt')}
            className="bg-no-repeat"
            style={{
              backgroundImage: "url('/images/student-registration-reference.png')",
              backgroundPosition: '0% 74%',
              backgroundSize: 'auto 125%',
            }}
          />
          <div
            role="img"
            aria-label={t('auth.registrationProfessionalPhotoAlt')}
            className="bg-no-repeat"
            style={{
              backgroundImage: "url('/images/student-registration-reference.png')",
              backgroundPosition: '100% 74%',
              backgroundSize: 'auto 125%',
            }}
          />
        </div>
      </div>
    </section>
  )
}

export function DashboardStats({ applicationsTotal }) {
  const { t, i18n } = useTranslation()
  const statsQuery = useQuery({ queryKey: ['home', 'stats'], queryFn: fetchHomeStats })
  const stats = statsQuery.data || {}
  const items = [
    { key: 'registeredYouth', value: stats.registeredYouth, icon: Users },
    { key: 'trainings', value: stats.activeTrainings, icon: GraduationCap },
    { key: 'itdas', value: stats.itdasCovered, icon: Building2 },
    { key: 'myApplications', value: applicationsTotal ?? 0, icon: ClipboardList },
  ]
  return (
    <section
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      aria-label={t('portal.statsLabel')}
    >
      {items.map(({ key, value, icon: Icon }) => (
        <div
          key={key}
          className="flex items-center gap-4 rounded-2xl border border-cream-200 bg-white p-4 shadow-card sm:p-5"
        >
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-forest-50 text-forest-700 shadow-inner">
            <Icon className="h-7 w-7" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            {statsQuery.isLoading && key !== 'myApplications' ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <p className="text-2xl font-extrabold text-ink">
                {formatCount(value, i18n.language)}
              </p>
            )}
            <p className="text-sm font-medium text-ink-700">{t(`portal.stats.${key}`)}</p>
          </div>
        </div>
      ))}
    </section>
  )
}

function PanelHeader({ icon: Icon, title, to, action }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-navy-900 px-5 py-3 text-white">
      <h2 className="flex items-center gap-3 text-lg font-bold">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {title}
      </h2>
      <Link
        to={to}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-saffron-400 px-4 text-sm font-bold text-navy-900 hover:bg-saffron-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        {action}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  )
}

export function EligibilityPanel() {
  const { t } = useTranslation()
  const query = useQuery({
    queryKey: ['student', 'certificate-eligibility'],
    queryFn: fetchCertificateEligibility,
  })
  const eligibility = query.data?.eligibility
  const missing = new Set(eligibility?.missingCertificateTypes || [])
  const required = new Set(eligibility?.requiredCertificateTypes || [])
  const eligible = eligibility?.status === 'eligible'

  return (
    <section className="overflow-hidden rounded-3xl border border-cream-300 bg-cream-50 shadow-sm">
      <PanelHeader
        icon={BadgeCheck}
        title={t('portal.eligibilityTitle')}
        to="/certificates"
        action={t('portal.viewDetails')}
      />
      <div className="p-5 sm:p-6">
        {query.isLoading ? (
          <Skeleton className="h-28 rounded-2xl" />
        ) : query.isError || !eligibility ? (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">
            {query.error?.userMessage || t('errors.network')}
          </p>
        ) : (
          <div className="flex flex-col items-center text-center">
            <p
              className={`flex items-center gap-3 text-2xl font-extrabold sm:text-3xl ${eligible ? 'text-green-700' : 'text-saffron-800'}`}
            >
              {eligible ? (
                <CircleCheck className="h-11 w-11 fill-green-600 text-white" aria-hidden="true" />
              ) : (
                <CircleAlert className="h-11 w-11 fill-saffron-600 text-white" aria-hidden="true" />
              )}
              {eligible
                ? t('portal.eligibleHeadline')
                : t(`certificates.statuses.${eligibility.status}`)}
            </p>
            <p className="mt-3 max-w-xl leading-7 text-ink-700">
              {eligible
                ? t('portal.eligibleBody')
                : t('portal.ageBody', {
                    age: eligibility.age ?? '–',
                    min: eligibility.minimumAge,
                    max: eligibility.maximumAge,
                  })}
            </p>
          </div>
        )}

        <h3 className="mt-6 font-bold text-ink">{t('portal.certificateTypes')}</h3>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {certificateTypes.map((type, index) => {
            const needed = required.has(type)
            const done = needed && !missing.has(type)
            return (
              <li key={type}>
                <Link
                  to="/certificates"
                  className={`flex h-full min-h-24 flex-col items-center justify-center gap-1.5 rounded-2xl p-3 text-center shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-700 ${tileColors[index]}`}
                >
                  <FileCheck2 className="h-6 w-6" aria-hidden="true" />
                  <span className="text-sm font-bold leading-5">
                    {t(`certificates.types.${type}`)}
                  </span>
                  {needed && (
                    <span
                      className={`text-xs font-semibold ${done ? 'text-green-700' : 'text-saffron-800'}`}
                    >
                      {t(done ? 'portal.certificateDone' : 'portal.certificateNeeded')}
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

export function LatestUpdates({ deadlines = [] }) {
  const { t, i18n } = useTranslation()
  const { notifications = [], previewLoading } = useNotifications()
  const updates = [
    ...notifications.map((item) => ({
      id: `n-${item.id}`,
      date: item.createdAt,
      text: item.title || item.message || item.body,
      to: '/notifications',
      icon: BellRing,
    })),
    ...deadlines.map((item) => ({
      id: `d-${item.id}`,
      date: item.deadline,
      text: t('portal.deadlineUpdate', { title: item.title }),
      to: `/opportunities/${item.id}`,
      icon: CalendarDays,
    })),
  ].slice(0, 5)

  return (
    <section className="overflow-hidden rounded-3xl border border-cream-300 bg-cream-50 shadow-sm">
      <PanelHeader
        icon={Megaphone}
        title={t('portal.latestUpdates')}
        to="/notifications"
        action={t('portal.viewAll')}
      />
      <div className="p-5 sm:p-6">
        {previewLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-12 rounded-xl" />
            ))}
          </div>
        ) : updates.length ? (
          <ol className="relative space-y-5 border-l-2 border-saffron-300 pl-6">
            {updates.map(({ id, date, text, to, icon: Icon }) => (
              <li key={id} className="relative">
                <span
                  className="absolute -left-[1.95rem] top-1 h-3.5 w-3.5 rounded-full border-2 border-cream-50 bg-saffron-500"
                  aria-hidden="true"
                />
                <Link
                  to={to}
                  className="flex gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-700"
                >
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-saffron-800" aria-hidden="true" />
                  <span>
                    <time dateTime={date} className="block text-sm font-bold text-ink">
                      {formatDay(date, i18n.language)}
                    </time>
                    <span className="block leading-6 text-ink-700 hover:text-saffron-900">
                      {text}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm leading-6 text-ink-700">{t('portal.noUpdates')}</p>
        )}
      </div>
    </section>
  )
}
