import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { fetchStudentProfile } from '../schemes/api'
import SchemeCard from '../schemes/SchemeCard'
import { fetchSavedOpportunities } from './api'

export default function SavedSchemesPage() {
  const { t } = useTranslation()
  const savedQuery = useQuery({
    queryKey: ['youth', 'saved'],
    queryFn: fetchSavedOpportunities,
  })
  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
  })
  const schemes = savedQuery.data?.items || []

  return (
    <div className="container-page space-y-6 py-8 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('schemes.savedTitle')}
        </h1>
        <p className="mt-2 max-w-2xl leading-7 text-muted">{t('schemes.description')}</p>
      </header>

      {savedQuery.isLoading || profileQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((item) => (
            <Skeleton key={item} className="h-64 rounded-3xl" />
          ))}
        </div>
      ) : savedQuery.isError ? (
        <ErrorState title={t('errors.genericTitle')} onRetry={() => savedQuery.refetch()}>
          {savedQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      ) : profileQuery.isError ? (
        <ErrorState title={t('errors.genericTitle')} onRetry={() => profileQuery.refetch()}>
          {profileQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      ) : schemes.length ? (
        <section className="grid gap-4 md:grid-cols-2" aria-label={t('schemes.savedTitle')}>
          {schemes.map((scheme) => (
            <SchemeCard key={scheme.id} scheme={scheme} profile={profileQuery.data} />
          ))}
        </section>
      ) : (
        <Card className="p-6 sm:p-8">
          <EmptyState title={t('schemes.savedEmptyTitle')}>
            {t('schemes.savedEmptyBody')}
          </EmptyState>
        </Card>
      )}
    </div>
  )
}
