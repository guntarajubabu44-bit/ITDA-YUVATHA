import { ArrowUpRight, CalendarDays, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Card } from '../../components/ui'

function formatDate(value, language) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN'
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export default function OpportunityCard({ opportunity, compact = false }) {
  const { t, i18n } = useTranslation()
  // Posted opportunities (jobs, trainings, exams, events) open the student detail view.
  const detailPath = opportunity.source === 'itda'
    ? `/opportunities/${encodeURIComponent(opportunity.id)}?source=itda`
    : opportunity.type === 'training'
      ? `/trainings/${opportunity.id}`
      : `/opportunities/${opportunity.id}`
  const statusVariant = opportunity.status === 'closing' ? 'warning' : opportunity.status === 'closed' ? 'danger' : 'success'

  return (
    <Card className={`flex h-full flex-col ${compact ? 'p-5' : 'p-5 sm:p-6'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{t(`opportunities.types.${opportunity.type}`, { defaultValue: t('opportunities.types.training') })}</Badge>
        <Badge variant={statusVariant}>{t(`opportunities.statuses.${opportunity.status}`, { defaultValue: t('opportunities.statuses.open') })}</Badge>
        {opportunity.application && opportunity.application.status !== 'withdrawn' && <Badge variant="success">{t('opportunities.appliedStatus', { status: t(`youth.statuses.${opportunity.application.status}`, { defaultValue: opportunity.application.status }) })}</Badge>}
        {opportunity.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
      </div>
      <h3 className="mt-4 text-lg font-bold leading-7 text-ink">
        <Link to={detailPath} className="rounded-sm hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">{opportunity.title}</Link>
      </h3>
      <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{opportunity.summary}</p>
      <div className="mt-4 grid gap-2 text-sm text-muted">
        {opportunity.itdaName && <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-forest-600" aria-hidden="true" /><span>{opportunity.itdaName}</span></p>}
        {opportunity.deadline && <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-forest-600" aria-hidden="true" /><span>{t('opportunities.deadline')}: {formatDate(opportunity.deadline, i18n.language)}</span></p>}
      </div>
      <div className="mt-auto pt-5">
        <Link to={detailPath} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
          {t('opportunities.viewDetails')}<ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  )
}
