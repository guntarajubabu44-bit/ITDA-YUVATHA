import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BadgeCheck, BookOpenCheck, Compass, HelpCircle, MapPin, Phone, Search } from 'lucide-react'
import { useAuthStore } from '../app/store'
import { Badge, Card, EmptyState, ErrorState, SectionHeader, Skeleton, StatTile, DeadlineRing } from '../components/ui'
import { fetchHomeItdas, fetchHomeStats, fetchLatestOpportunities, fetchPersonalizedHomeFeed } from '../features/home/api'
import { fetchQuizOpportunityCount } from '../features/opportunities/api'
import { fetchApplications, fetchYouthProfile } from '../features/youth/api'
import { fetchNotifications } from '../features/notifications/api'
import { daysUntilDeadline } from '../utils/dates'
import OpportunityCard from '../features/opportunities/OpportunityCard'

const steps = ['discover', 'check', 'apply']
const faqKeys = ['profile', 'opportunities', 'apply']

function StatRow({ query, t, language }) {
  if (query.isLoading) return <div className="grid gap-4 sm:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton className="h-28" key={i} />)}</div>
  if (query.isError) return <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState>
  const values = [
    [t('home.registeredYouth'), query.data?.registeredYouth],
    [t('home.activeTrainings'), query.data?.activeTrainings],
    [t('home.itdasCovered'), query.data?.itdasCovered],
  ]
  return <div className="grid gap-4 sm:grid-cols-3">{values.map(([label, value]) => <StatTile key={label} label={label} value={new Intl.NumberFormat(language === 'te' ? 'te-IN' : 'en-IN').format(value || 0)} />)}</div>
}

function DiscoveryQuiz({ itdas, t, language }) {
  const [answers, setAnswers] = useState({ itda: '', age: '', qualification: '' })
  const complete = Boolean(answers.itda && answers.age && answers.qualification)
  const countQuery = useQuery({
    queryKey: ['home-v2', 'quiz-count', answers],
    queryFn: () => fetchQuizOpportunityCount({ ...answers, age: Number(answers.age) }),
    enabled: complete,
  })
  const update = (key) => (event) => setAnswers((current) => ({ ...current, [key]: event.target.value }))
  return <Card className="border-saffron-200 bg-saffron-50/50 p-5 sm:p-7">
    <div className="flex items-start gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent"><Search aria-hidden="true" /></span><div><h2 className="text-xl font-bold text-ink">{t('homeV2.quizTitle')}</h2><p className="mt-1 text-muted">{t('homeV2.quizPrivacy')}</p></div></div>
    <div className="mt-5 grid gap-4 sm:grid-cols-3">
      <label className="grid gap-1.5 text-sm font-semibold text-ink">{t('opportunities.itda')}<select className="min-h-12 rounded-xl border border-border bg-surface-raised px-3 text-base" value={answers.itda} onChange={update('itda')}><option value="">{t('homeV2.chooseItda')}</option>{itdas.map((itda) => <option key={itda.id} value={itda.id}>{itda.name}</option>)}</select></label>
      <label className="grid gap-1.5 text-sm font-semibold text-ink">{t('homeV2.age')}<select className="min-h-12 rounded-xl border border-border bg-surface-raised px-3 text-base" value={answers.age} onChange={update('age')}><option value="">{t('homeV2.chooseAge')}</option>{Array.from({ length: 13 }, (_, index) => 18 + index).map((age) => <option key={age} value={age}>{age}</option>)}</select></label>
      <label className="grid gap-1.5 text-sm font-semibold text-ink">{t('opportunities.qualification')}<select className="min-h-12 rounded-xl border border-border bg-surface-raised px-3 text-base" value={answers.qualification} onChange={update('qualification')}><option value="">{t('homeV2.chooseQualification')}</option>{['10th', '12th_inter', 'iti', 'diploma', 'graduate', 'post_graduate', 'other'].map((key) => <option key={key} value={key}>{t(`opportunities.qualifications.${key}`)}</option>)}</select></label>
    </div>
    {complete && <p className="mt-5 rounded-xl bg-surface-raised p-4 font-semibold text-ink" aria-live="polite">{countQuery.isLoading ? t('styleguide.loading') : countQuery.isError ? t('errors.network') : t('homeV2.matchCount', { count: new Intl.NumberFormat(language === 'te' ? 'te-IN' : 'en-IN').format(countQuery.data?.count || 0) })}</p>}
  </Card>
}

function PersonalizedHome({ user, statsQuery, t, language }) {
  const profileQuery = useQuery({ queryKey: ['home-v2', 'profile', user?.id], queryFn: fetchYouthProfile })
  const feedQuery = useQuery({ queryKey: ['home-v2', 'feed', user?.id], queryFn: () => fetchPersonalizedHomeFeed({ limit: 8 }), enabled: Boolean(user) })
  const applicationsQuery = useQuery({ queryKey: ['home-v2', 'applications', user?.id], queryFn: fetchApplications, enabled: Boolean(user) })
  const notificationsQuery = useQuery({ queryKey: ['home-v2', 'alerts', user?.id], queryFn: () => fetchNotifications({ page: 1, limit: 1 }), enabled: Boolean(user) })
  const profile = profileQuery.data
  const completenessFields = ['fullName', 'dateOfBirth', 'gender', 'itdaId', 'qualification', 'email']
  const completeness = profile ? Math.round(completenessFields.filter((key) => Boolean(profile[key])).length / completenessFields.length * 100) : 0
  const nextAction = !profile?.itdaId ? 'itda' : !profile?.qualification ? 'qualification' : 'interests'
  const feed = feedQuery.data?.items || []
  const closingSoon = feed.filter((item) => { const days = daysUntilDeadline(item.deadline); return days !== null && days >= 0 && days <= 7 }).slice(0, 3)
  const applications = applicationsQuery.data?.items || []
  return <div className="container-page space-y-9 py-8 sm:py-12">
    <header><p className="text-sm font-semibold text-primary">{t('homeV2.forYou')}</p><h1 className="mt-2 text-3xl font-bold leading-snug text-ink sm:text-4xl">{t('homeV2.greeting', { name: profile?.fullName || user?.fullName || '' })}</h1></header>
    <Card className="flex flex-wrap items-center justify-between gap-5 border-forest-200 bg-forest-50/60"><div className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary text-on-primary"><BadgeCheck /></span><div><p className="font-bold text-ink">{t('homeV2.profileComplete', { percent: completeness })}</p><p className="mt-1 text-sm text-muted">{t('homeV2.nextAction', { action: t(`homeV2.actions.${nextAction}`) })}</p></div></div><Link to="/profile" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-on-primary">{t('homeV2.completeProfile')}<ArrowRight className="h-5 w-5" /></Link></Card>
    <section><SectionHeader title={t('homeV2.closingSoon')} /><div className="mt-4 flex gap-3 overflow-x-auto pb-2">{closingSoon.length ? closingSoon.map((item) => <Link key={item.id} to={`/opportunities/${item.id}`} className="flex min-w-[260px] items-center gap-3 rounded-2xl border border-border bg-surface-raised p-4"><DeadlineRing daysLeft={daysUntilDeadline(item.deadline)} totalDays={7} /><span className="min-w-0"><span className="block font-bold text-ink">{item.title}</span><span className="mt-1 block text-sm text-muted">{item.itdaName}</span></span></Link>) : <EmptyState title={t('homeV2.noClosingSoon')}>{t('homeV2.noClosingSoonBody')}</EmptyState>}</div></section>
    <section><SectionHeader title={t('homeV2.feedTitle')} description={t('homeV2.feedDescription')} action={<Link to="/opportunities?sort=relevance" className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary">{t('home.viewAll')}<ArrowRight className="h-5 w-5" /></Link>} />{feedQuery.isLoading ? <div className="mt-4 grid gap-4 md:grid-cols-2">{[1, 2].map((i) => <Skeleton key={i} className="h-60" />)}</div> : feedQuery.isError ? <ErrorState title={t('errors.genericTitle')} onRetry={() => feedQuery.refetch()}>{t('errors.network')}</ErrorState> : <div className="mt-4 grid gap-4 md:grid-cols-2">{feed.map((item) => <div key={item.id}><OpportunityCard opportunity={item} /><div className="mt-2 flex flex-wrap gap-2 px-2">{(item.reasons || []).map((reason, index) => <Badge key={`${item.id}-reason-${index}`} variant="outline">{t(reason.messageKey, { value: reason.value, itda: profile?.itdaName })}</Badge>)}</div></div>)}</div>}</section>
    <section className="grid gap-4 md:grid-cols-2"><Card><SectionHeader title={t('homeV2.applicationStatus')} action={<Link to="/applications" className="font-semibold text-primary">{t('homeV2.viewApplications')}</Link>} /><p className="mt-5 text-3xl font-bold text-ink">{applications.length}</p><p className="text-muted">{t('homeV2.totalApplications')}</p>{applications[0] && <p className="mt-4 rounded-xl bg-sand-100 p-3 text-sm text-ink">{applications[0].title} · {t(`applications.statuses.${applications[0].status}`, { defaultValue: applications[0].status })}</p>}</Card><Card><SectionHeader title={t('homeV2.alerts')} /><Link to="/notifications" className="mt-5 flex min-h-12 items-center justify-between rounded-xl bg-sand-100 px-4 font-semibold text-ink"><span>{t('homeV2.unreadAlerts')}</span><Badge variant="warning">{notificationsQuery.data?.unreadCount || 0}</Badge></Link></Card></section>
    <section><SectionHeader title={t('homeV2.communityStats')} /><div className="mt-4"><StatRow query={statsQuery} t={t} language={language} /></div></section>
  </div>
}

export default function HomeV2() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const statsQuery = useQuery({ queryKey: ['home', 'stats'], queryFn: fetchHomeStats })
  const itdasQuery = useQuery({ queryKey: ['home', 'itdas'], queryFn: fetchHomeItdas })
  const latestQuery = useQuery({ queryKey: ['home-v2', 'verified-opportunities'], queryFn: fetchLatestOpportunities, enabled: !user })
  const verified = useMemo(() => (latestQuery.data?.items || []).filter((item) => item.verifiedBy).slice(0, 4), [latestQuery.data])
  const itdas = itdasQuery.data?.items || []
  if (user) return <PersonalizedHome user={user} statsQuery={statsQuery} t={t} language={i18n.language} />

  return <div className="overflow-hidden">
    <section className="bg-sand-100 py-12 sm:py-16"><div className="container-page"><div className="max-w-3xl"><p className="font-semibold text-primary">{t('app.name')}</p><h1 className="mt-3 text-4xl font-extrabold leading-snug text-ink sm:text-6xl">{t('app.tagline')}</h1><p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{t('homeV2.heroDescription')}</p><div className="mt-7 flex flex-wrap gap-3"><Link to="/register" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 font-bold text-on-primary">{t('nav.register')}<ArrowRight className="h-5 w-5" /></Link><Link to="/opportunities" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-primary bg-surface-raised px-5 font-bold text-primary"><Compass className="h-5 w-5" />{t('homeV2.explore')}</Link></div></div></div></section>
    <section className="container-page py-10"><DiscoveryQuiz itdas={itdas} t={t} language={i18n.language} /></section>
    <section className="container-page py-8"><SectionHeader title={t('homeV2.verifiedLatest')} description={t('homeV2.verifiedDescription')} action={<Link to="/opportunities" className="font-semibold text-primary">{t('home.viewAll')}</Link>} />{latestQuery.isLoading ? <div className="mt-5 grid gap-4 md:grid-cols-2">{[1, 2].map((i) => <Skeleton key={i} className="h-60" />)}</div> : <div className="mt-5 grid gap-4 md:grid-cols-2">{verified.map((item) => <OpportunityCard key={item.id} opportunity={item} />)}{!verified.length && <EmptyState title={t('homeV2.noVerified')}>{t('homeV2.noVerifiedBody')}</EmptyState>}</div>}</section>
    <section className="bg-sand-100/70 py-10"><div className="container-page"><SectionHeader title={t('home.itdaTitle')} action={<Link to="/itdas" className="font-semibold text-primary">{t('home.viewAllItdas')}</Link>} /><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{itdas.slice(0, 8).map((item) => <div key={item.id}><Link to={`/itdas/${item.slug || item.id}`} className="block rounded-2xl focus-visible:ring-2 focus-visible:ring-focus-ring"><Card className="h-full"><MapPin className="h-5 w-5 text-primary" /><p className="mt-3 font-bold text-ink">{item.name}</p></Card></Link>{item.officialPhone && <a href={`tel:${item.officialPhone}`} className="mt-1 inline-flex min-h-12 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary"><Phone className="h-4 w-4" />{item.officialPhone}</a>}</div>)}</div></div></section>
    <section className="container-page py-10"><SectionHeader title={t('homeV2.howItWorks')} /><div className="mt-5 grid gap-4 md:grid-cols-3">{steps.map((key, index) => <Card key={key}><span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-primary">{index === 0 ? <Compass /> : index === 1 ? <HelpCircle /> : <BookOpenCheck />}</span><p className="mt-4 text-sm font-bold text-primary">0{index + 1}</p><h2 className="mt-1 text-xl font-bold text-ink">{t(`homeV2.steps.${key}.title`)}</h2><p className="mt-2 text-muted">{t(`homeV2.steps.${key}.body`)}</p></Card>)}</div></section>
    <section className="bg-sand-100/70 py-10"><div className="container-page"><SectionHeader title={t('home.faqTitle')} /><div className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface-raised px-5">{faqKeys.map((key) => <details key={key} className="py-4"><summary className="min-h-12 cursor-pointer py-2 font-semibold text-ink">{t(`support.questions.${key}`)}</summary><p className="pt-2 text-muted">{t(`support.questions.${key}Answer`)}</p></details>)}</div></div></section>
    <section className="container-page py-10"><Card className="flex flex-wrap items-center justify-between gap-4 bg-primary text-on-primary"><div><h2 className="text-2xl font-bold">{t('homeV2.helpTitle')}</h2><p className="mt-2">{t('homeV2.helpBody')}</p></div><Link to="/help" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-surface-raised px-4 font-bold text-primary"><Phone className="h-5 w-5" />{t('homeV2.getHelp')}</Link></Card></section>
    <section className="container-page pb-12"><StatRow query={statsQuery} t={t} language={i18n.language} /></section>
  </div>
}
