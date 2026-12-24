import { useState } from 'react'
import { ArrowRight, MapPin } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Card, EmptyState, ErrorState, Input, Skeleton } from '../../components/ui'
import { fetchItdas } from './api'

export default function ItdaDirectoryPage() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const query = useQuery({
    queryKey: ['itdas', 'directory', search],
    queryFn: () => fetchItdas({ q: search, page: 1, limit: 50 }),
  })

  return (
    <div className="container-page py-9 sm:py-12">
      <header className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t('itda.title')}
        </h1>
        <p className="mt-3 leading-7 text-muted">{t('itda.description')}</p>
      </header>

      <div className="mt-7 max-w-xl">
        <Input
          label={t('itda.search')}
          placeholder={t('itda.searchPlaceholder')}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          autoComplete="off"
        />
      </div>

      {query.data?.isDemo && (
        <p className="mt-5 text-xs font-semibold leading-5 text-saffron-700">
          {t('data.sampleNotice')}
        </p>
      )}

      <section aria-label={t('itda.title')} className="mt-6">
        {query.isLoading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <Skeleton key={item} className="h-36 rounded-3xl" />
            ))}
          </div>
        )}
        {query.isError && (
          <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
            {query.error?.userMessage || t('errors.network')}
          </ErrorState>
        )}
        {query.isSuccess && query.data.items.length === 0 && (
          <EmptyState title={t('itda.emptyTitle')}>{t('itda.emptyBody')}</EmptyState>
        )}
        {query.isSuccess && query.data.items.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {query.data.items.map((itda) => (
              <Link
                key={itda.id}
                to={`/itdas/${encodeURIComponent(itda.slug)}`}
                className="group rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
              >
                <Card className="flex h-full min-h-36 flex-col justify-between border-forest-100 transition group-hover:-translate-y-0.5 group-hover:border-forest-300 group-hover:shadow-soft">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest-50 text-forest-700">
                      <MapPin className="h-5 w-5" aria-hidden="true" />
                    </span>
                    {itda.isDemo && (
                      <span className="rounded-full bg-saffron-100 px-3 py-1 text-xs font-bold text-saffron-700">
                        {t('data.sample')}
                      </span>
                    )}
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-ink">{itda.name}</h2>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-forest-700 transition group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
