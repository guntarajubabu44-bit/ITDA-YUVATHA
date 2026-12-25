import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, Download, MapPin, Share2, Users, Bookmark, BookmarkCheck, Flag } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, EligibilityChip, TrustBadge, ListenButton } from '../../components/ui'
import { useAuthStore } from '../../app/store'
<<<<<<< Updated upstream
import { fetchOpportunity } from './api'
import PostedOpportunityDetail from './PostedOpportunityDetail'
=======
import { fetchOpportunity, fetchOpportunityEligibility, fetchOpportunities, reportOpportunityNotice } from './api'
import OpportunityCard from './OpportunityCard'
import { daysUntilDeadline } from '../../utils/dates'
import SavedOpportunityButton from '../youth/SavedOpportunityButton'
import { USE_MYPATH } from '../../services/runtimeConfig'
>>>>>>> Stashed changes

function formatDate(value, language) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
<<<<<<< Updated upstream
  const locale = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN'
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
=======
  return new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(date)
>>>>>>> Stashed changes
}

function isSafeDocumentUrl(value) {
  try { const url = new URL(value, window.location.origin); return url.protocol === 'https:' || url.origin === window.location.origin } catch { return false }
}

export default function OpportunityDetailPage() {
  const [searchParams] = useSearchParams()
  // Jobs, trainings, exams and events posted by offices have their own student view.
  if (searchParams.get('source') === 'itda') return <PostedOpportunityDetail />
  return <SchemeDetailPage />
}

function SchemeDetailPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const query = useQuery({ queryKey: ['opportunity', id], queryFn: () => fetchOpportunity(id) })
  const eligibility = useQuery({ queryKey: ['opportunity-eligibility', id], queryFn: () => fetchOpportunityEligibility(id), enabled: Boolean(user) })
  const similarQuery = useQuery({
    queryKey: ['opportunity-similar', id, query.data?.type, query.data?.category],
    queryFn: () => fetchOpportunities({ page: 1, limit: 4, type: query.data?.type, category: query.data?.category }),
    enabled: query.isSuccess,
  })
  const [saved, setSaved] = useState(() => { try { return JSON.parse(localStorage.getItem('yuvatha.savedOpportunities') || '[]').includes(id) } catch { return false } })

  useEffect(() => {
    if (!query.isSuccess) return undefined
    const opportunity = query.data
    const previousTitle = document.title
    const title = `${opportunity.title} | ${t('app.name')}`
    document.title = title
    const canonical = document.querySelector('link[rel="canonical"]')
    const previousUrl = canonical?.getAttribute('href')
    canonical?.setAttribute('href', `${window.location.origin}/o/${encodeURIComponent(id)}`)
    return () => { document.title = previousTitle; if (previousUrl) canonical?.setAttribute('href', previousUrl) }
  }, [id, i18n.language, query.data, query.isSuccess, t])

  if (query.isLoading) return <div className="container-page space-y-5 py-10" aria-label={t('styleguide.skeleton')} role="status"><Skeleton className="h-8 w-40" /><Skeleton className="h-12 w-4/5 max-w-2xl" /><Skeleton className="h-64 rounded-3xl" /></div>
  if (query.isError && query.error?.response?.status === 404) return <div className="container-page py-12"><EmptyState title={t('opportunities.emptyTitle')}>{t('data.noData')}</EmptyState></div>
  if (query.isError) return <div className="container-page py-12"><ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState></div>

  const opportunity = query.data
  const applyPath = user ? `/apply/${encodeURIComponent(opportunity.id)}` : '/login'
  const shortUrl = `${window.location.origin}/o/${encodeURIComponent(opportunity.id)}`
  const shareText = `${opportunity.title} | ${t('opportunities.deadline')}: ${formatDate(opportunity.deadline || opportunity.lastDate, i18n.language) || t('data.notAvailable')} | ${shortUrl}`
  const docs = [...(opportunity.documents || []), ...(opportunity.sourceDocument ? [opportunity.sourceDocument] : [])].filter((doc) => doc.url && isSafeDocumentUrl(doc.url))
  const daysLeft = daysUntilDeadline(opportunity.deadline || opportunity.lastDate)
  const toggleSave = () => {
    let ids = []
    try { ids = JSON.parse(localStorage.getItem('yuvatha.savedOpportunities') || '[]') } catch { /* use empty list */ }
    ids = saved ? ids.filter((item) => item !== id) : [...new Set([...ids, id])]
    localStorage.setItem('yuvatha.savedOpportunities', JSON.stringify(ids))
    setSaved(!saved)
  }
  const addCalendar = () => {
    const start = new Date(opportunity.deadline || opportunity.lastDate)
    if (Number.isNaN(start.getTime())) return
    const stamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
    const end = new Date(start); end.setHours(end.getHours() + 1)
    const content = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `UID:${opportunity.id}@yuvatha`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${opportunity.title.replace(/[\r\n]/g, ' ')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    const anchor = document.createElement('a'); anchor.href = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' })); anchor.download = `opportunity-${id}.ics`; anchor.click(); URL.revokeObjectURL(anchor.href)
  }
  const report = async () => {
    const details = window.prompt(t('opportunities.reportPrompt', { defaultValue: 'Briefly describe the issue with this notice' }))
    if (!details?.trim()) return
    await reportOpportunityNotice(id, { reason: 'incorrect_notice', details: details.trim() })
    window.alert(t('opportunities.reportReceived', { defaultValue: 'Thank you. Your report was received.' }))
  }
  const description = opportunity.summary || opportunity.description || ''

  return <article className="container-page max-w-5xl py-8 pb-28 sm:py-12 sm:pb-32">
    <Link to={opportunity.type === 'training' ? '/trainings' : '/opportunities'} className="inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-primary hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('opportunities.allTitle')}</Link>
    <Card className="mt-4 p-5 sm:p-8">
      <div className="flex flex-wrap gap-2"><Badge variant="outline">{t(`opportunities.types.${opportunity.type}`, { defaultValue: t('opportunities.detail') })}</Badge><Badge variant={opportunity.status === 'closed' ? 'danger' : 'success'}>{t(`opportunities.statuses.${opportunity.status}`, { defaultValue: t('opportunities.statuses.open') })}</Badge></div>
      <h1 className="mt-5 max-w-3xl text-3xl font-extrabold leading-tight tracking-normal text-ink sm:text-4xl">{opportunity.title}</h1>
      <p className="mt-3 max-w-3xl text-base leading-7 text-muted">{opportunity.summary}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3"><TrustBadge itda={opportunity.verifiedBy || opportunity.itdaName} issuer={opportunity.verifiedIssuer} /><span className="text-sm text-muted">{t('opportunities.publishedAt', { defaultValue: 'Published' })}: {formatDate(opportunity.publishedAt, i18n.language) || t('data.notAvailable')}</span></div>
      {opportunity.reportWarning && <p role="status" className="mt-4 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm font-medium text-ink">{t('opportunities.reportWarning', { defaultValue: 'This notice has been reported and is being reviewed by the ITDA. Please verify details with the ITDA before acting.' })}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2"><p className="flex min-h-12 items-center gap-3 text-sm text-muted"><MapPin className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /><span>{opportunity.itdaName || t('data.notAvailable')} · {opportunity.locationName || t('data.notAvailable')}</span></p>{(opportunity.deadline || opportunity.lastDate) && <p className="flex min-h-12 items-center gap-3 text-sm text-muted"><CalendarDays className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /><span>{t('opportunities.deadline')}: {formatDate(opportunity.deadline || opportunity.lastDate, i18n.language)}{daysLeft != null ? ` (${daysLeft} ${t('opportunities.daysLeft', { defaultValue: 'days left' })})` : ''}</span></p>}{opportunity.seats != null && <p className="flex min-h-12 items-center gap-3 text-sm text-muted"><Users className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /><span>{t('opportunities.seats')}: {opportunity.seats}</span></p>}</div>
      <div className="mt-6 flex flex-wrap gap-2"><ListenButton text={description} label={t('ui.listen')} />{USE_MYPATH ? <SavedOpportunityButton opportunityId={opportunity.id} /> : <Button variant="outline" onClick={toggleSave} aria-pressed={saved}>{saved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}{saved ? t('opportunities.removeSaved') : t('opportunities.save')}</Button>}<Button variant="outline" onClick={() => navigator.share ? navigator.share({ title: opportunity.title, text: shareText, url: shortUrl }) : window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer')}><Share2 className="h-5 w-5" />{t('opportunities.share')}</Button></div>
    </Card>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
<<<<<<< Updated upstream
        <Card>
          <h2 className="text-xl font-bold text-ink">{t('opportunities.description')}</h2>
          <p className="mt-3 whitespace-pre-line leading-7 text-muted">{opportunity.description || t('data.noData')}</p>
        </Card>
        <div className="space-y-5">
          <Card>
            <h2 className="text-lg font-bold text-ink">{t('opportunities.eligibility')}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="success">{t('opportunities.ageRange', { min: opportunity.ageMin ?? 18, max: opportunity.ageMax ?? 30 })}</Badge>
              <Badge variant="outline">{t(`opportunities.qualifications.${qualificationKey}`, { defaultValue: qualificationKey })}</Badge>
            </div>
            {opportunity.mode && <p className="mt-4 text-sm text-muted">{t('opportunities.mode')}: {t(`opportunities.modes.${opportunity.mode}`, { defaultValue: t('data.notAvailable') })}</p>}
          </Card>
          <Card>
            <h2 className="text-lg font-bold text-ink">{t('opportunities.dates')}</h2>
            <dl className="mt-3 space-y-3 text-sm">
              {opportunity.startDate && <div><dt className="font-semibold text-ink">{t('opportunities.startDate')}</dt><dd className="mt-1 text-muted">{formatDate(opportunity.startDate, i18n.language)}</dd></div>}
              {opportunity.endDate && <div><dt className="font-semibold text-ink">{t('opportunities.endDate')}</dt><dd className="mt-1 text-muted">{formatDate(opportunity.endDate, i18n.language)}</dd></div>}
              {opportunity.deadline && <div><dt className="font-semibold text-ink">{t('opportunities.deadline')}</dt><dd className="mt-1 text-muted">{formatDate(opportunity.deadline, i18n.language)}</dd></div>}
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
                <a href={document.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-forest-700 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
                  <Download className="h-4 w-4" aria-hidden="true" />{document.name}
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">{t('opportunities.noDocuments')}</p>}
      </Card>
    </article>
  )
=======
      <Card><h2 className="text-xl font-bold text-ink">{t('opportunities.description')}</h2><p className="mt-3 whitespace-pre-line leading-7 text-muted">{opportunity.description || t('data.noData')}</p></Card>
      <div className="space-y-5"><Card><h2 className="text-lg font-bold text-ink">{t('opportunities.eligibility')}</h2>{user ? eligibility.isLoading ? <Skeleton className="mt-3 h-16" /> : eligibility.isError ? <ErrorState title={t('errors.genericTitle')} onRetry={() => eligibility.refetch()}>{eligibility.error?.userMessage || t('errors.network')}</ErrorState> : <div className="mt-3 space-y-3"><EligibilityChip variant={eligibility.data.verdict === 'not_eligible' ? 'not-eligible' : eligibility.data.verdict} reasons={eligibility.data.checks.filter((check) => !check.passed).map((check) => t(check.messageKey))} />{eligibility.data.checks.map((check) => <p key={check.key} className="text-sm text-muted">{check.passed ? '✓' : '•'} {t(check.messageKey)}{!check.passed && check.requiredValue ? ` — ${Array.isArray(check.requiredValue) ? check.requiredValue.join(', ') : typeof check.requiredValue === 'object' ? `${check.requiredValue.min}–${check.requiredValue.max}` : check.requiredValue}` : ''}</p>)}</div> : <p className="mt-3 text-sm text-muted">{t('opportunities.loginEligibility', { defaultValue: 'Sign in to check how this matches your profile.' })}</p>}{opportunity.mode && <p className="mt-4 text-sm text-muted">{t('opportunities.mode')}: {t(`opportunities.modes.${opportunity.mode}`, { defaultValue: t('data.notAvailable') })}</p>}</Card>
        <Card><h2 className="text-lg font-bold text-ink">{t('opportunities.dates')}</h2><dl className="mt-3 space-y-3 text-sm">{['startDate', 'endDate', 'deadline', 'lastDate'].filter((key) => opportunity[key]).map((key) => <div key={key}><dt className="font-semibold text-ink">{t(`opportunities.${key === 'lastDate' ? 'deadline' : key}`)}</dt><dd className="mt-1 text-muted">{formatDate(opportunity[key], i18n.language)}</dd></div>)}</dl></Card></div>
    </div>
    {opportunity.partnerListings?.length > 0 && <Card className="mt-6"><h2 className="text-lg font-bold text-ink">{t('opportunities.alsoOn', { defaultValue: 'Also on' })}</h2><ul className="mt-2 flex flex-wrap gap-2">{opportunity.partnerListings.map((partner) => <li key={`${partner.partner}-${partner.url}`}><a href={partner.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold text-primary">{partner.label || partner.partner}</a></li>)}</ul></Card>}
    <Card className="mt-6"><h2 className="text-xl font-bold text-ink">{t('opportunities.documents')}</h2>{docs.length ? <ul className="mt-4 space-y-3">{docs.map((doc) => <li key={doc.url}><a href={doc.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"><Download className="h-4 w-4" aria-hidden="true" />{doc.name || t('opportunities.sourceDocument', { defaultValue: 'Source document' })}</a>{doc.sha256 && <p className="break-all px-2 text-xs text-muted">SHA-256: <code>{doc.sha256}</code></p>}</li>)}</ul> : <p className="mt-2 text-sm text-muted">{t('opportunities.noDocuments')}</p>}<div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" onClick={addCalendar}><CalendarDays className="h-4 w-4" />{t('opportunities.addCalendar', { defaultValue: 'Add to calendar' })}</Button><Button variant="ghost" onClick={report}><Flag className="h-4 w-4" />{t('opportunities.reportNotice', { defaultValue: 'Report this notice' })}</Button></div></Card>
    <section className="mt-8"><h2 className="text-xl font-bold text-ink">{t('opportunities.similar', { defaultValue: 'Similar opportunities' })}</h2>{similarQuery.isLoading ? <div className="mt-4 grid gap-4 md:grid-cols-2"><Skeleton className="h-56" /><Skeleton className="h-56" /></div> : <div className="mt-4 grid gap-4 md:grid-cols-2">{(similarQuery.data?.items || []).filter((item) => item.id !== opportunity.id).slice(0, 2).map((item) => <OpportunityCard key={item.id} opportunity={item} compact />)}</div>}</section>
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface-raised/95 p-3 shadow-lg backdrop-blur sm:bottom-4 sm:left-auto sm:right-6 sm:w-auto sm:rounded-2xl sm:border"><div className="mx-auto flex max-w-5xl items-center gap-2"><Link to={applyPath} state={{ from: location }} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:opacity-90">{user ? t('opportunities.apply') : t('auth.login')}</Link>{USE_MYPATH ? <SavedOpportunityButton opportunityId={opportunity.id} compact /> : <Button variant="outline" size="icon" aria-label={saved ? t('opportunities.removeSaved') : t('opportunities.save')} onClick={toggleSave}>{saved ? <BookmarkCheck /> : <Bookmark />}</Button>}<Button variant="outline" size="icon" aria-label={t('opportunities.share')} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer')}><Share2 /></Button></div></div>
  </article>
>>>>>>> Stashed changes
}
