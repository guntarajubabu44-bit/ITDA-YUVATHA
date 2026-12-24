import {
  CalendarClock,
  ClipboardCheck,
  FileUp,
  MapPinned,
  MessageCircle,
  Phone,
  UserPlus,
} from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@yuvatha/ui'
import { useAuthStore } from '../../app/store'
import { fetchSchemes } from '../../features/schemes/api'
import SchemeFinder from '../components/SchemeFinder'
import { formatDate, useNextTranslation } from '../i18n'
import { daysUntil } from '../lib/progress'

const HELPLINE = import.meta.env.VITE_HELPLINE_NUMBER || ''
const faqKeys = ['cost', 'documents', 'time', 'moreInfo', 'offline']
const howSteps = [
  { key: 'account', icon: UserPlus },
  { key: 'profile', icon: MapPinned },
  { key: 'apply', icon: FileUp },
  { key: 'track', icon: ClipboardCheck },
]

export function DeadlineLabel({ endDate }) {
  const { t, i18n } = useNextTranslation()
  const days = daysUntil(endDate)
  if (days === null) return null
  if (days <= 0) return t('common.closesToday')
  if (days <= 30) return t('common.daysLeft', { count: days })
  return t('common.closesOn', { date: formatDate(endDate, i18n.language) })
}

function DeadlinesStrip() {
  const { t } = useNextTranslation()
  const query = useQuery({ queryKey: ['schemes', 'public'], queryFn: () => fetchSchemes() })
  const closing = (query.data || [])
    .filter((scheme) => {
      const days = daysUntil(scheme.endDate)
      return days !== null && days >= 0 && days <= 30
    })
    .sort((first, second) => new Date(first.endDate) - new Date(second.endDate))

  return (
    <section aria-labelledby="deadlines-title" className="container py-8">
      <div className="flex items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 font-heading text-xl font-bold" id="deadlines-title">
          <CalendarClock aria-hidden="true" className="h-5 w-5 text-terracotta-700" />
          {t('landing.deadlines.title')}
        </h2>
      </div>
      {query.isLoading && <Skeleton className="mt-4" lines={2} />}
      {query.isError && <p className="mt-3 text-text-secondary">{t('landing.finder.loadError')}</p>}
      {query.isSuccess && closing.length === 0 && (
        <p className="mt-3 text-text-secondary">{t('landing.deadlines.empty')}</p>
      )}
      {closing.length > 0 && (
        // Focusable so keyboard users can scroll the strip sideways.
        <ul
          aria-labelledby="deadlines-title"
          className="-mx-4 mt-4 flex snap-x gap-3 overflow-x-auto rounded-xl px-4 pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          tabIndex={0}
        >
          {closing.map((scheme) => {
            const urgent = daysUntil(scheme.endDate) <= 7
            return (
              <li
                className={`w-64 shrink-0 snap-start rounded-2xl border p-4 ${urgent ? 'border-terracotta-300 bg-terracotta-50 dark:bg-terracotta-900/30' : 'border-border bg-surface'}`}
                key={scheme.id}
              >
                <p
                  className={`text-sm font-bold ${urgent ? 'text-terracotta-800 dark:text-terracotta-200' : 'text-text-secondary'}`}
                >
                  <DeadlineLabel endDate={scheme.endDate} />
                </p>
                <p className="mt-1 font-semibold leading-snug text-text-primary">{scheme.title}</p>
                {scheme.benefits && (
                  <p className="mt-1 text-sm text-text-secondary">{scheme.benefits}</p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function Helpline() {
  const { t } = useNextTranslation()
  return (
    <section aria-labelledby="helpline-title" className="container py-10">
      <div className="grid gap-4 rounded-3xl bg-forest-800 p-6 text-white sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
        <div>
          <h2 className="font-heading text-2xl font-bold" id="helpline-title">
            {t('landing.helpline.title')}
          </h2>
          <p className="mt-2 text-forest-50">{t('landing.helpline.body')}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {HELPLINE && (
            <a
              className="inline-flex min-h-touch items-center gap-2 rounded-xl bg-turmeric-300 px-4 py-2 font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-forest-800"
              href={`tel:${HELPLINE.replace(/[^\d+]/g, '')}`}
            >
              <Phone aria-hidden="true" className="h-5 w-5" />
              {t('landing.helpline.call')}: {HELPLINE}
            </a>
          )}
          <Link
            className="inline-flex min-h-touch items-center gap-2 rounded-xl border border-white/70 px-4 py-2 font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            to="/help"
          >
            <MessageCircle aria-hidden="true" className="h-5 w-5" />
            {t('landing.helpline.message')}
          </Link>
        </div>
      </div>
    </section>
  )
}

export default function Landing() {
  const { t } = useNextTranslation()
  const user = useAuthStore((state) => state.user)
  if (user) return <Navigate replace to="/home" />

  return (
    <>
      <section className="border-b border-border bg-gradient-to-b from-forest-50 to-canvas dark:from-forest-900 dark:to-ink">
        <div className="container grid gap-8 py-10 lg:grid-cols-[1fr_1.1fr] lg:items-start lg:py-16">
          <div className="max-w-xl">
            <p className="text-sm font-bold uppercase tracking-wide text-terracotta-700 dark:text-terracotta-300">
              {t('landing.hero.eyebrow')}
            </p>
            <h1 className="mt-3 font-heading text-3xl font-extrabold leading-tight text-text-primary sm:text-4xl">
              {t('landing.hero.title')}
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-text-secondary">
              {t('landing.hero.body')}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                className="inline-flex min-h-touch items-center rounded-xl bg-forest-700 px-5 py-2 font-semibold text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                href="#finder"
              >
                {t('landing.hero.find')}
              </a>
              <Link
                className="inline-flex min-h-touch items-center rounded-xl border border-forest-700 px-5 py-2 font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus dark:text-forest-100"
                to="/register"
              >
                {t('landing.hero.register')}
              </Link>
            </div>
            <p className="mt-4 text-sm text-text-secondary">{t('landing.hero.trust')}</p>
          </div>
          <SchemeFinder />
        </div>
      </section>

      <DeadlinesStrip />

      <section aria-labelledby="how-title" className="bg-surface-muted py-10">
        <div className="container">
          <h2 className="font-heading text-2xl font-bold" id="how-title">
            {t('landing.how.title')}
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {howSteps.map(({ key, icon: Icon }, index) => (
              <li className="rounded-2xl border border-border bg-surface p-5" key={key}>
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-100 font-bold text-forest-800"
                  >
                    {index + 1}
                  </span>
                  <Icon
                    aria-hidden="true"
                    className="h-5 w-5 text-forest-700 dark:text-forest-200"
                  />
                </span>
                <h3 className="mt-3 font-semibold text-text-primary">
                  {t(`landing.how.steps.${key}.title`)}
                </h3>
                <p className="mt-1 text-sm text-text-secondary">
                  {t(`landing.how.steps.${key}.body`)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="container py-10">
        <h2 className="font-heading text-2xl font-bold" id="faq-title">
          {t('landing.faq.title')}
        </h2>
        <div className="mt-4 grid gap-3">
          {faqKeys.map((key) => (
            <details
              className="group rounded-2xl border border-border bg-surface p-4 open:bg-surface-muted"
              key={key}
            >
              <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-3 font-semibold text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                {t(`landing.faq.items.${key}.q`)}
                <span
                  aria-hidden="true"
                  className="text-xl text-forest-700 transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-2 leading-relaxed text-text-secondary">
                {t(`landing.faq.items.${key}.a`)}
              </p>
            </details>
          ))}
        </div>
      </section>

      <Helpline />
    </>
  )
}
