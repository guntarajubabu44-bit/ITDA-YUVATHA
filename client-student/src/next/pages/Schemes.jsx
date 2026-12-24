import { useMemo } from 'react'
import { answersFromProfile, rankSchemes } from '@yuvatha/shared/eligibility'
import { Card, Skeleton } from '@yuvatha/ui'
import { LinkButton, PageHeader, QueryError } from '../components/Bits'
import { MatchMeter, MissingList } from '../components/MatchSummary'
import { useNextTranslation } from '../i18n'
import { useApplications, useProfile, useSchemes } from '../lib/queries'
import { DeadlineLabel } from './Landing'

export default function Schemes() {
  const { t } = useNextTranslation()
  const schemesQuery = useSchemes()
  const profileQuery = useProfile()
  const applicationsQuery = useApplications()
  const ranked = useMemo(
    () => rankSchemes(answersFromProfile(profileQuery.data), schemesQuery.data || []),
    [profileQuery.data, schemesQuery.data],
  )
  const applied = new Set(
    (applicationsQuery.data || [])
      .filter((application) => application.status !== 'withdrawn')
      .map((application) => application.scheme?.id),
  )

  return (
    <div className="container max-w-3xl py-6">
      <PageHeader intro={t('schemes.intro')} title={t('schemes.title')} />
      {(schemesQuery.isLoading || profileQuery.isLoading) && <Skeleton lines={6} />}
      {schemesQuery.isError && (
        <QueryError error={schemesQuery.error} onRetry={() => schemesQuery.refetch()} />
      )}
      {schemesQuery.isSuccess && ranked.length === 0 && (
        <p className="text-text-secondary">{t('schemes.empty')}</p>
      )}
      <ul className="grid gap-4">
        {ranked.map(({ scheme, result }) => (
          <li key={scheme.id}>
            <Card className="grid gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-text-primary">{scheme.title}</h2>
                <span className="text-sm font-semibold text-terracotta-800 dark:text-terracotta-200">
                  <DeadlineLabel endDate={scheme.endDate} />
                </span>
              </div>
              <p className="text-sm text-text-secondary">{scheme.description}</p>
              {scheme.benefits && (
                <p className="text-sm">
                  <span className="font-semibold">{t('schemes.benefits')}: </span>
                  {scheme.benefits}
                </p>
              )}
              <MatchMeter eligible={result.eligible} percent={result.matchPercent} />
              <MissingList missing={result.missing} />
              {applied.has(scheme.id) ? (
                <p className="font-semibold text-forest-800 dark:text-forest-200">
                  {t('schemes.applied')}
                </p>
              ) : (
                result.eligible && (
                  <LinkButton
                    aria-label={`${t('schemes.apply')}: ${scheme.title}`}
                    className="justify-self-start"
                    to={`/schemes/${scheme.id}/apply`}
                  >
                    {t('schemes.apply')}
                  </LinkButton>
                )
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}
