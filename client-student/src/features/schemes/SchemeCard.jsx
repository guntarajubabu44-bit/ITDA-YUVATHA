import { CalendarDays, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Card } from '../../components/ui'
import { getSchemeEligibility } from './eligibility'
import SavedOpportunityButton from '../youth/SavedOpportunityButton'

function formatDate(value, language) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date)
}

export default function SchemeCard({ scheme, profile }) {
  const { t, i18n } = useTranslation()
  const eligibility = getSchemeEligibility(profile, scheme)
  const hasCompleteProfile = profile?.profileCompletePercent === 100
  const isClosed = scheme.isClosed === true

  return (
    <Card className="flex h-full flex-col border-forest-100">
      {scheme.bannerUrl && (
        <img
          src={scheme.bannerUrl}
          alt=""
          className="mb-4 h-40 w-full rounded-2xl object-cover"
          loading="lazy"
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-forest-700">{scheme.department}</p>
          <h2 className="mt-2 text-xl font-extrabold leading-snug text-ink">
            {isClosed ? (
              scheme.title
            ) : (
              <Link
                to={`/schemes/${encodeURIComponent(scheme.id)}`}
                className="rounded-sm hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
              >
                {scheme.title}
              </Link>
            )}
          </h2>
        </div>
        <Badge
          variant={
            isClosed
              ? 'outline'
              : !hasCompleteProfile
                ? 'outline'
                : eligibility.eligible
                  ? 'success'
                  : 'danger'
          }
        >
          {isClosed
            ? t('schemes.statuses.closed')
            : t(
                !hasCompleteProfile
                  ? 'schemes.profileRequired'
                  : eligibility.eligible
                    ? 'schemes.eligible'
                    : 'schemes.notEligible',
              )}
        </Badge>
      </div>
      <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted">{scheme.description}</p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
        <span className="capitalize">{scheme.category?.replaceAll('_', ' ')}</span>
        {scheme.targetItda?.name && <span>{scheme.targetItda.name}</span>}
        {scheme.availableSeats != null && <span>{scheme.availableSeats} seats</span>}
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 text-forest-600" aria-hidden="true" />
          {t(isClosed ? 'schemes.closedOn' : 'schemes.closesOn', {
            date: formatDate(scheme.endDate, i18n.language),
          })}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <FileText className="h-4 w-4 text-forest-600" aria-hidden="true" />
          {t('schemes.documentCount', { count: scheme.requiredDocuments.length })}
        </span>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <SavedOpportunityButton opportunityId={scheme.id} isClosed={isClosed} />
        {!isClosed && (
          <Link
            to={`/schemes/${encodeURIComponent(scheme.id)}`}
            className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            {t('schemes.viewDetails')}
          </Link>
        )}
        {!isClosed && hasCompleteProfile && eligibility.eligible && (
          <Link
            to={`/schemes/${encodeURIComponent(scheme.id)}/apply`}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-forest-600 px-4 text-sm font-bold text-white hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
          >
            {t('schemes.apply')}
          </Link>
        )}
      </div>
    </Card>
  )
}
