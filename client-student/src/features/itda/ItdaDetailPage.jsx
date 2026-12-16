import { ArrowLeft, MapPin, UserRound } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import OpportunityCard from '../opportunities/OpportunityCard'
import { fetchItda } from './api'

export default function ItdaDetailPage() {
  const { slug } = useParams()
  const { t } = useTranslation()
  const query = useQuery({
    queryKey: ['itda', slug],
    queryFn: () => fetchItda(slug),
  })

  if (query.isLoading) {
    return (
      <div
        className="container-page space-y-5 py-10"
        aria-label={t('styleguide.skeleton')}
        role="status"
      >
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-2/3 max-w-xl" />
        <Skeleton className="h-48 rounded-3xl" />
        <Skeleton className="h-32 rounded-3xl" />
      </div>
    )
  }
  if (query.isError && query.error?.response?.status === 404) {
    return (
      <div className="container-page py-12">
        <EmptyState title={t('itda.emptyTitle')}>{t('itda.emptyBody')}</EmptyState>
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

  const itda = query.data
  const mandals = itda.mandals || []
  const trainings = itda.activeTrainings || []
  const villageCount = mandals.reduce((count, mandal) => count + (mandal.villages?.length || 0), 0)

  return (
    <article className="container-page py-8 sm:py-12">
      <Link
        to="/itdas"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('itda.backToDirectory')}
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
            {t('itda.title')}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {t('itda.detailTitle', { name: itda.name })}
          </h1>
        </div>
        {itda.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
      </header>

      {itda.isDemo && (
        <p className="mt-5 rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-700">
          {t('data.sampleNotice')}
        </p>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <Card>
          <h2 className="text-xl font-bold text-ink">{t('itda.about')}</h2>
          <p className="mt-3 leading-7 text-muted">{itda.about || t('data.noData')}</p>
          {itda.villageData?.year && (
            <div className="mt-5 space-y-2 rounded-xl bg-forest-50 p-4 text-sm leading-6 text-forest-950">
              <p>
                {t('itda.censusRecordSummary', {
                  year: itda.villageData.year,
                  mandals: mandals.length,
                  villages: villageCount,
                })}
              </p>
              {itda.villageData.yetapakaBoundaryNote && (
                <p>{itda.villageData.yetapakaBoundaryNote}</p>
              )}
              {itda.villageData.sourceUrl && (
                <a
                  href={itda.villageData.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center font-semibold underline"
                >
                  {t('itda.censusSource')}
                </a>
              )}
            </div>
          )}
          <div className="mt-7 border-t border-slate-100 pt-5">
            <h3 className="text-lg font-bold text-ink">{t('itda.mandals')}</h3>
            {mandals.length ? (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {mandals.map((mandal) => (
                  <li key={mandal.id} className="rounded-xl bg-canvas px-3 py-2 text-sm text-ink">
                    {mandal.villages?.length ? (
                      <details>
                        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
                          <MapPin className="h-4 w-4 shrink-0 text-forest-600" aria-hidden="true" />
                          <span className="flex-1">{mandal.name}</span>
                          <span className="text-xs font-medium text-muted">
                            {t('itda.villageCount', { count: mandal.villages.length })}
                          </span>
                        </summary>
                        <ul className="space-y-1 border-t border-slate-200 py-2">
                          {mandal.villages.map((village) => (
                            <li
                              key={village.id}
                              className="flex min-h-9 items-center justify-between gap-3 pl-6"
                            >
                              <span>{village.name}</span>
                              <span className="shrink-0 text-xs text-muted">
                                {village.censusCode || village.id}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      <div className="flex min-h-11 items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-forest-600" aria-hidden="true" />
                        {mandal.name}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">{t('itda.noMandals')}</p>
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-bold text-ink">{t('itda.contactOfficer')}</h2>
          {itda.contactOfficer?.name ? (
            <div className="mt-4 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700">
                <UserRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-semibold text-ink">{itda.contactOfficer.name}</p>
                <p className="mt-1 text-sm text-muted">
                  {itda.contactOfficer.role || t('itda.contactRole')}
                </p>
                {itda.contactOfficer.phone && (
                  <a
                    href={`tel:${itda.contactOfficer.phone}`}
                    className="mt-2 inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-semibold text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                  >
                    {itda.contactOfficer.phone}
                  </a>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm leading-6 text-muted">{t('itda.contactUnavailable')}</p>
          )}
        </Card>
      </div>

      <section className="mt-9" aria-labelledby="itda-training-heading">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="itda-training-heading" className="text-2xl font-extrabold text-ink">
            {t('itda.activeTrainings')}
          </h2>
          <Link
            to={`/trainings?itda=${encodeURIComponent(itda.id)}`}
            className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            {t('home.viewAll')}
          </Link>
        </div>
        {trainings.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {trainings.map((item) => (
              <OpportunityCard key={item.id} opportunity={item} />
            ))}
          </div>
        ) : (
          <EmptyState title={t('itda.noTrainings')}>{t('data.noData')}</EmptyState>
        )}
      </section>
    </article>
  )
}
