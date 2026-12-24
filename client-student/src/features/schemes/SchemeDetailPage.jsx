import { CalendarDays, FileCheck2, MapPin } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { fetchScheme, fetchStudentProfile } from './api'
import { getSchemeEligibility } from './eligibility'

function formatDate(value, language) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date)
}

export default function SchemeDetailPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const schemeQuery = useQuery({ queryKey: ['scheme', id], queryFn: () => fetchScheme(id) })
  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
    enabled: Boolean(user),
  })

  if (schemeQuery.isLoading) {
    return (
      <div
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.loading')}
      >
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    )
  }
  if (schemeQuery.isError) {
    return (
      <div className="container-page py-10">
        <ErrorState title={t('errors.genericTitle')} onRetry={() => schemeQuery.refetch()}>
          {schemeQuery.error?.response?.status === 404
            ? t('schemes.notFound')
            : schemeQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }
  if (user && profileQuery.isError) {
    return (
      <div className="container-page py-10">
        <ErrorState title={t('errors.genericTitle')} onRetry={() => profileQuery.refetch()}>
          {profileQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  const scheme = schemeQuery.data
  const eligibility = getSchemeEligibility(profileQuery.data, scheme)
  const reasons = eligibility.reasons
  const hasProfile = Boolean(profileQuery.data?.profileCompletePercent === 100)
  const eligibilityLabel = !hasProfile
    ? 'schemes.profileRequired'
    : eligibility.eligible
      ? 'schemes.eligible'
      : 'schemes.notEligible'

  return (
    <article className="container-page max-w-4xl space-y-5 py-8 sm:py-12">
      <Link
        to="/schemes"
        className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
      >
        {t('schemes.backToSchemes')}
      </Link>
      <Card className="p-5 sm:p-8">
        {scheme.bannerUrl && (
          <img
            src={scheme.bannerUrl}
            alt={scheme.title}
            className="mb-6 max-h-72 w-full rounded-2xl object-cover"
          />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{scheme.department}</Badge>
          <Badge variant="outline">{scheme.category?.replaceAll('_', ' ') || 'employment'}</Badge>
          <Badge variant="outline">{scheme.schemeType || 'government'}</Badge>
          <Badge variant={!hasProfile ? 'outline' : eligibility.eligible ? 'success' : 'danger'}>
            {t(eligibilityLabel)}
          </Badge>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
          {scheme.title}
        </h1>
        <p className="mt-4 whitespace-pre-line leading-7 text-muted">{scheme.description}</p>
        <div
          className={`mt-4 rounded-xl border p-3 text-sm leading-6 ${
            scheme.sourceVerified
              ? 'border-forest-200 bg-forest-50 text-forest-900'
              : 'border-saffron-200 bg-saffron-50 text-saffron-900'
          }`}
          role="status"
        >
          {scheme.sourceVerified
            ? t('schemes.sourceVerified', {
                source: scheme.sourceName || scheme.department,
                date: scheme.sourceCheckedAt
                  ? formatDate(scheme.sourceCheckedAt, i18n.language)
                  : '',
              })
            : t('schemes.sourceNotVerified')}
        </div>
        <div className="mt-6 grid gap-3 border-y border-slate-100 py-5 sm:grid-cols-2">
          <p className="flex items-center gap-3 text-sm text-muted">
            <CalendarDays className="h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />
            {t('schemes.applicationPeriod', {
              start: formatDate(scheme.startDate, i18n.language),
              end: formatDate(scheme.endDate, i18n.language),
            })}
          </p>
          {scheme.targetItda?.name && <p className="text-sm text-muted">ITDA: {scheme.targetItda.name}</p>}
          {scheme.targetMandal?.name && <p className="text-sm text-muted">Mandal: {scheme.targetMandal.name}</p>}
          {scheme.availableSeats != null && <p className="text-sm text-muted">Available seats: {scheme.availableSeats}</p>}
          {scheme.eligibility.itdas.length > 0 && (
            <p className="flex items-center gap-3 text-sm text-muted">
              <MapPin className="h-5 w-5 shrink-0 text-forest-600" aria-hidden="true" />
              {scheme.eligibility.itdas
                .map((itda) => itda.name)
                .filter(Boolean)
                .join(', ')}
            </p>
          )}
        </div>
        <section className="mt-6">
          <h2 className="text-xl font-bold text-ink">{t('schemes.benefits')}</h2>
          <p className="mt-2 whitespace-pre-line leading-7 text-muted">{scheme.benefits}</p>
        </section>
        {scheme.selectionCriteria && (
          <section className="mt-6">
            <h2 className="text-xl font-bold text-ink">{t('schemes.selectionCriteria')}</h2>
            <p className="mt-2 whitespace-pre-line leading-7 text-muted">{scheme.selectionCriteria}</p>
          </section>
        )}
        {scheme.contactDetails && (
          <section className="mt-6">
            <h2 className="text-xl font-bold text-ink">{t('schemes.contactDetails')}</h2>
            <p className="mt-2 whitespace-pre-line leading-7 text-muted">{scheme.contactDetails}</p>
          </section>
        )}
        <section className="mt-6">
          <h2 className="text-xl font-bold text-ink">{t('schemes.eligibility')}</h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-muted">
            {scheme.eligibility.ageRange.min != null || scheme.eligibility.ageRange.max != null ? (
              <li>
                {t('schemes.ageRange', {
                  min: scheme.eligibility.ageRange.min ?? '—',
                  max: scheme.eligibility.ageRange.max ?? '—',
                })}
              </li>
            ) : null}
            {scheme.eligibility.categories.length > 0 && (
              <li>
                {t('schemes.categories')}:{' '}
                {scheme.eligibility.categories
                  .map((category) =>
                    t(`studentProfile.categories.${category}`, { defaultValue: category }),
                  )
                  .join(', ')}
              </li>
            )}
            {scheme.eligibility.education.length > 0 && (
              <li>
                {t('schemes.education')}: {scheme.eligibility.education.join(', ')}
              </li>
            )}
            {scheme.eligibility.districts.length > 0 && (
              <li>
                {t('schemes.districts')}:{' '}
                {scheme.eligibility.districts.map((district) => district.name).join(', ')}
              </li>
            )}
            {!scheme.eligibility.ageRange.min &&
              !scheme.eligibility.ageRange.max &&
              !scheme.eligibility.categories.length &&
              !scheme.eligibility.education.length &&
              !scheme.eligibility.districts.length &&
              !scheme.eligibility.itdas.length && <li>{t('schemes.noExtraRules')}</li>}
          </ul>
          {profileQuery.isLoading ? (
            <p role="status" className="mt-4 text-sm text-muted">
              {t('schemes.checkingEligibility')}
            </p>
          ) : !user ? (
            <p className="mt-4 text-sm text-muted">{t('schemes.signInEligibility')}</p>
          ) : !hasProfile ? (
            <p className="mt-4 text-sm text-muted">{t('schemes.completeProfilePrompt')}</p>
          ) : !eligibility.eligible ? (
            <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-red-800">
              {reasons.map((reason) => (
                <li key={reason.key}>{t(`schemes.reasons.${reason.key}`, reason)}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm font-semibold text-forest-800">
              {t('schemes.eligibleMessage')}
            </p>
          )}
        </section>
        <section className="mt-6">
          <h2 className="flex items-center gap-2 text-xl font-bold text-ink">
            <FileCheck2 className="h-5 w-5 text-forest-600" aria-hidden="true" />
            {t('schemes.requiredDocuments')}
          </h2>
          {scheme.requiredDocuments.length ? (
            <>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
                {scheme.requiredDocuments.map((document) => (
                  <li key={document}>{document}</li>
                ))}
              </ul>
              <Link
                to={
                  user
                    ? `/schemes/${encodeURIComponent(scheme.id)}/apply`
                    : '/student/login'
                }
                state={user ? undefined : { from: `/schemes/${scheme.id}/apply` }}
                className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-forest-600 px-4 text-sm font-bold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                {t('schemes.addRequiredDocuments')}
              </Link>
            </>
          ) : (
            <EmptyState>{t('schemes.noDocuments')}</EmptyState>
          )}
        </section>
        <div className="mt-7 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row">
          {scheme.officialUrl && (
            <a
              href={scheme.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-600 px-5 text-sm font-bold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
            >
              {t('schemes.openOfficialApplication')}
            </a>
          )}
          {user ? (
            hasProfile && eligibility.eligible ? (
              <Link
                to={`/schemes/${encodeURIComponent(scheme.id)}/apply`}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-forest-600 px-5 text-sm font-bold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
              >
                {t('schemes.apply')}
              </Link>
            ) : (
              <Link
                to="/profile"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-200 px-5 text-sm font-bold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
              >
                {t('schemes.completeProfileLink')}
              </Link>
            )
          ) : (
            <Link
              to="/student/login"
              state={{ from: `/schemes/${scheme.id}` }}
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-forest-600 px-5 text-sm font-bold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
            >
              {t('nav.login')}
            </Link>
          )}
        </div>
      </Card>
    </article>
  )
}
