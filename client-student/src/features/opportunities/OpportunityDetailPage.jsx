import { useEffect } from 'react'
import { ArrowLeft, CalendarDays, Download, MapPin, Share2, Users } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { useAuthStore } from '../../app/store'
import { fetchOpportunity } from './api'

function formatDate(value, language) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function isSafeDocumentUrl(value) {
  try {
    const url = new URL(value, window.location.origin)
    return url.protocol === 'https:' || url.origin === window.location.origin
  } catch {
    return false
  }
}

export default function OpportunityDetailPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const query = useQuery({
    queryKey: ['opportunity', id],
    queryFn: () => fetchOpportunity(id),
  })

  useEffect(() => {
    if (!query.isSuccess) return undefined

    const metaSelectors = [
      'meta[name="description"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]',
      'meta[property="og:url"]',
      'meta[property="og:locale"]',
      'meta[property="og:type"]',
      'meta[property="og:image"]',
    ]
    const previousMeta = new Map(
      metaSelectors.map((selector) => [
        selector,
        document.querySelector(selector)?.getAttribute('content'),
      ]),
    )
    const canonical = document.querySelector('link[rel="canonical"]')
    const previousCanonical = canonical?.getAttribute('href')
    const opportunity = query.data
    const title = `${opportunity.title} | ${t('app.name')}`
    const description = String(opportunity.summary || opportunity.description || t('app.tagline'))
      .replace(/\s+/g, ' ')
      .slice(0, 200)
    const url = `${window.location.origin}${location.pathname}`
    const metaContent = {
      'meta[name="description"]': description,
      'meta[property="og:title"]': title,
      'meta[property="og:description"]': description,
      'meta[property="og:url"]': url,
      'meta[property="og:locale"]': i18n.language === 'te' ? 'te_IN' : 'en_IN',
      'meta[property="og:type"]': 'article',
      'meta[property="og:image"]': `${window.location.origin}/icons/icon-512.png`,
    }

    document.title = title
    Object.entries(metaContent).forEach(([selector, content]) =>
      document.querySelector(selector)?.setAttribute('content', content),
    )
    canonical?.setAttribute('href', url)

    return () => {
      document.title = t('app.pageTitle')
      previousMeta.forEach((content, selector) => {
        const element = document.querySelector(selector)
        if (content === undefined) element?.removeAttribute('content')
        else element?.setAttribute('content', content)
      })
      if (previousCanonical === undefined) canonical?.removeAttribute('href')
      else canonical?.setAttribute('href', previousCanonical)
    }
  }, [i18n.language, location.pathname, query.data, query.isSuccess, t])

  if (query.isLoading) {
    return (
      <div
        className="container-page space-y-5 py-10"
        aria-label={t('styleguide.skeleton')}
        role="status"
      >
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-12 w-4/5 max-w-2xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    )
  }

  if (query.isError && query.error?.response?.status === 404) {
    return (
      <div className="container-page py-12">
        <EmptyState title={t('opportunities.emptyTitle')}>{t('data.noData')}</EmptyState>
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="container-page py-12">
        <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
          {query.error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  const opportunity = query.data
  const statusVariant =
    opportunity.status === 'closing'
      ? 'warning'
      : opportunity.status === 'closed'
        ? 'danger'
        : 'success'
  const applyPath = user ? `/apply/${encodeURIComponent(opportunity.id)}` : '/login'
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(`${opportunity.title} - ${window.location.origin}${location.pathname}`)}`
  const documents = (opportunity.documents || []).filter(
    (document) => document.url && isSafeDocumentUrl(document.url),
  )
  const qualificationKey = opportunity.qualification || 'any'

  return (
    <article className="container-page max-w-5xl py-8 sm:py-12">
      <Link
        to={opportunity.type === 'training' ? '/trainings' : '/opportunities'}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('opportunities.allTitle')}
      </Link>

      <Card className="mt-4 p-5 sm:p-8">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            {t(`opportunities.types.${opportunity.type}`, {
              defaultValue: t('opportunities.types.training'),
            })}
          </Badge>
          <Badge variant={statusVariant}>
            {t(`opportunities.statuses.${opportunity.status}`, {
              defaultValue: t('opportunities.statuses.open'),
            })}
          </Badge>
          {opportunity.category && (
            <Badge variant="default">
              {t(`categories.${opportunity.category}`, { defaultValue: t('opportunities.detail') })}
            </Badge>
          )}
          {opportunity.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
        </div>
        <h1 className="mt-5 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
          {opportunity.title}
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-7 text-muted">{opportunity.summary}</p>

        {opportunity.isDemo && (
          <p className="mt-5 rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-700">
            {t('data.sampleNotice')}
          </p>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <p className="flex min-h-11 items-center gap-3 text-sm text-muted">
            <MapPin className="h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />
            <span>
              {opportunity.itdaName || t('data.notAvailable')} ·{' '}
              {opportunity.locationName || t('data.notAvailable')}
            </span>
          </p>
          {opportunity.deadline && (
            <p className="flex min-h-11 items-center gap-3 text-sm text-muted">
              <CalendarDays className="h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />
              <span>
                {t('opportunities.deadline')}: {formatDate(opportunity.deadline, i18n.language)}
              </span>
            </p>
          )}
          {opportunity.seats != null && (
            <p className="flex min-h-11 items-center gap-3 text-sm text-muted">
              <Users className="h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />
              <span>
                {t('opportunities.seats')}: {opportunity.seats}
              </span>
            </p>
          )}
        </div>

        <div className="mt-7 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row">
          <Link
            to={applyPath}
            state={{ from: location }}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-forest-600 px-5 text-sm font-bold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
          >
            {t('opportunities.apply')}
          </Link>
          <a
            href={shareUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-forest-200 px-5 text-sm font-bold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {t('opportunities.share')}
          </a>
        </div>
      </Card>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
        <Card>
          <h2 className="text-xl font-bold text-ink">{t('opportunities.description')}</h2>
          <p className="mt-3 whitespace-pre-line leading-7 text-muted">
            {opportunity.description || t('data.noData')}
          </p>
        </Card>
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-bold text-ink">{t('opportunities.eligibility')}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="success">
                {t('opportunities.ageRange', {
                  min: opportunity.ageMin ?? 18,
                  max: opportunity.ageMax ?? 30,
                })}
              </Badge>
              <Badge variant="outline">
                {t(`opportunities.qualifications.${qualificationKey}`, {
                  defaultValue: t('data.notAvailable'),
                })}
              </Badge>
            </div>
            {opportunity.mode && (
              <p className="mt-4 text-sm text-muted">
                {t('opportunities.mode')}:{' '}
                {t(`opportunities.modes.${opportunity.mode}`, {
                  defaultValue: t('data.notAvailable'),
                })}
              </p>
            )}
          </Card>
          <Card>
            <h2 className="text-lg font-bold text-ink">{t('opportunities.dates')}</h2>
            <dl className="mt-3 space-y-3 text-sm">
              {opportunity.startDate && (
                <div>
                  <dt className="font-semibold text-ink">{t('opportunities.startDate')}</dt>
                  <dd className="mt-1 text-muted">
                    {formatDate(opportunity.startDate, i18n.language)}
                  </dd>
                </div>
              )}
              {opportunity.endDate && (
                <div>
                  <dt className="font-semibold text-ink">{t('opportunities.endDate')}</dt>
                  <dd className="mt-1 text-muted">
                    {formatDate(opportunity.endDate, i18n.language)}
                  </dd>
                </div>
              )}
              {opportunity.deadline && (
                <div>
                  <dt className="font-semibold text-ink">{t('opportunities.deadline')}</dt>
                  <dd className="mt-1 text-muted">
                    {formatDate(opportunity.deadline, i18n.language)}
                  </dd>
                </div>
              )}
            </dl>
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <h2 className="text-xl font-bold text-ink">{t('opportunities.documents')}</h2>
        {documents.length ? (
          <ul className="mt-4 space-y-2">
            {documents.map((document) => (
              <li key={document.url}>
                <a
                  href={document.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {document.name}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">{t('opportunities.noDocuments')}</p>
        )}
      </Card>
    </article>
  )
}
