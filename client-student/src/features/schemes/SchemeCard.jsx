import { CalendarDays, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Card } from '../../components/ui'
import { getSchemeEligibility } from './eligibility'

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

  return (
    <Card className="flex h-full flex-col border-forest-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-forest-700">{scheme.department}</p>
          <h2 className="mt-2 text-xl font-extrabold leading-snug text-ink">
            <Link
              to={`/schemes/${encodeURIComponent(scheme.id)}`}
              className="rounded-sm hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {scheme.title}
            </Link>
          </h2>
        </div>
        <Badge
          variant={!hasCompleteProfile ? 'outline' : eligibility.eligible ? 'success' : 'danger'}
        >
          {t(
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
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 text-forest-600" aria-hidden="true" />
          {t('schemes.closesOn', { date: formatDate(scheme.endDate, i18n.language) })}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <FileText className="h-4 w-4 text-forest-600" aria-hidden="true" />
          {t('schemes.documentCount', { count: scheme.requiredDocuments.length })}
        </span>
      </div>
      <Link
        to={`/schemes/${encodeURIComponent(scheme.id)}`}
        className="mt-5 inline-flex min-h-11 items-center self-start rounded-xl px-3 text-sm font-bold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
      >
        {t('schemes.viewDetails')}
      </Link>
    </Card>
  )
}
