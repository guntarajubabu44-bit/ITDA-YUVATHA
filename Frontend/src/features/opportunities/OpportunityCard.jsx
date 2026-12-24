import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Bookmark, BookmarkCheck, BriefcaseBusiness, CalendarDays, GraduationCap, Share2, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Button, Card, DeadlineRing, EligibilityChip, Skeleton, TrustBadge } from '../../components/ui'
import { fetchOpportunityEligibility } from './api'
import { daysUntilDeadline } from '../../utils/dates'
import SavedOpportunityButton from '../youth/SavedOpportunityButton'
import { USE_MYPATH } from '../../services/runtimeConfig'

function LegacySaveButton({ opportunity, t }) {
  const [saved, setSaved] = useState(() => { try { return JSON.parse(localStorage.getItem('yuvatha.savedOpportunities') || '[]').includes(opportunity.id) } catch { return false } })
  const toggle = () => {
    let ids = []
    try { ids = JSON.parse(localStorage.getItem('yuvatha.savedOpportunities') || '[]') } catch { /* start empty */ }
    ids = saved ? ids.filter((id) => id !== opportunity.id) : [...new Set([...ids, opportunity.id])]
    localStorage.setItem('yuvatha.savedOpportunities', JSON.stringify(ids))
    setSaved(!saved)
  }
  return <Button type="button" size="icon" variant="outline" aria-label={saved ? t('opportunities.removeSaved') : t('opportunities.save')} aria-pressed={saved} onClick={toggle}>{saved ? <BookmarkCheck className="h-5 w-5"/> : <Bookmark className="h-5 w-5"/>}</Button>
}

const typeIcons = {
  job: BriefcaseBusiness,
  apprenticeship: BriefcaseBusiness,
  job_fair: BriefcaseBusiness,
  exam: GraduationCap,
  training: GraduationCap,
  skill: Wrench,
}

function formatDate(value, language) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
<<<<<<< Updated upstream
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN'
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
=======
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
>>>>>>> Stashed changes
}

export default function OpportunityCard({ opportunity, compact = false }) {
  const { t, i18n } = useTranslation()
<<<<<<< Updated upstream
  // Posted opportunities (jobs, trainings, exams, events) open the student detail view.
  const detailPath = opportunity.source === 'itda'
    ? `/opportunities/${encodeURIComponent(opportunity.id)}?source=itda`
    : opportunity.type === 'training'
      ? `/trainings/${opportunity.id}`
      : `/opportunities/${opportunity.id}`
  const statusVariant = opportunity.status === 'closing' ? 'warning' : opportunity.status === 'closed' ? 'danger' : 'success'
=======
  const user = useAuthStore((state) => state.user)
  const eligibilityQuery = useQuery({
    queryKey: ['opportunity-eligibility', opportunity.id, user?.id],
    queryFn: () => fetchOpportunityEligibility(opportunity.id),
    enabled: Boolean(user),
    staleTime: 60_000,
  })
  const detailPath = opportunity.type === 'training' ? `/trainings/${opportunity.id}` : `/opportunities/${opportunity.id}`
  const Icon = typeIcons[opportunity.type] || GraduationCap
  const daysLeft = daysUntilDeadline(opportunity.deadline)
  const message = `${opportunity.title}\n${t('opportunities.deadline')}: ${formatDate(opportunity.deadline, i18n.language) || t('data.notAvailable')}\n${window.location.origin}/o/${opportunity.id}`
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(message)}`
>>>>>>> Stashed changes

  return <Card className={`flex h-full flex-col ${compact ? 'p-5' : 'p-5 sm:p-6'}`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
<<<<<<< Updated upstream
        <Badge variant="outline">{t(`opportunities.types.${opportunity.type}`, { defaultValue: t('opportunities.types.training') })}</Badge>
        <Badge variant={statusVariant}>{t(`opportunities.statuses.${opportunity.status}`, { defaultValue: t('opportunities.statuses.open') })}</Badge>
        {opportunity.application && opportunity.application.status !== 'withdrawn' && <Badge variant="success">{t('opportunities.appliedStatus', { status: t(`youth.statuses.${opportunity.application.status}`, { defaultValue: opportunity.application.status }) })}</Badge>}
=======
        <Badge variant="outline"><Icon className="mr-1 h-4 w-4" aria-hidden="true" />{t(`opportunities.types.${opportunity.type}`, { defaultValue: t('opportunities.types.training') })}</Badge>
>>>>>>> Stashed changes
        {opportunity.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
      </div>
      {daysLeft !== null && <DeadlineRing daysLeft={daysLeft} totalDays={30} label={t('opportunities.daysRemaining', { count: daysLeft })} />}
    </div>
    <h3 className="mt-4 text-lg font-bold leading-7 text-ink">
      <Link to={detailPath} className="rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">{opportunity.title}</Link>
    </h3>
    <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{opportunity.summary}</p>
    <div className="mt-4 grid gap-2 text-sm text-muted">
      {opportunity.itdaName && <p>{opportunity.itdaName}</p>}
      {opportunity.deadline && <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span>{t('opportunities.deadline')}: {formatDate(opportunity.deadline, i18n.language)}</span></p>}
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {opportunity.verifiedBy && <TrustBadge itda={opportunity.verifiedBy} />}
      {user && eligibilityQuery.isLoading && <Skeleton className="h-9 w-32" />}
      {user && eligibilityQuery.data && <EligibilityChip variant={eligibilityQuery.data.verdict === 'not_eligible' ? 'not-eligible' : eligibilityQuery.data.verdict} reasons={eligibilityQuery.data.checks.filter((check) => !check.passed).map((check) => t(check.messageKey))} />}
    </div>
    {opportunity.reasons?.length > 0 && <p className="mt-3 text-sm font-medium text-primary">{opportunity.reasons[0].value ? t(opportunity.reasons[0].messageKey, { value: opportunity.reasons[0].value }) : t(opportunity.reasons[0].messageKey)}</p>}
    <div className="mt-auto flex items-center justify-between gap-3 pt-5">
      <Link to={detailPath} className="inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-sm font-bold text-primary hover:bg-sand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
        {t('opportunities.viewDetails')}<ArrowUpRight className="h-5 w-5" aria-hidden="true" />
      </Link>
      <div className="flex items-center gap-2">{USE_MYPATH ? <SavedOpportunityButton opportunityId={opportunity.id} compact /> : <LegacySaveButton opportunity={opportunity} t={t} />}<a href={shareUrl} target="_blank" rel="noreferrer" aria-label={t('opportunities.share')} className="grid h-12 w-12 place-items-center rounded-xl border border-primary text-primary hover:bg-sand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"><Share2 className="h-5 w-5" aria-hidden="true" /></a></div>
    </div>
  </Card>
}
