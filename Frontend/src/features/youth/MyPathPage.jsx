import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ArrowRight, Bookmark, BriefcaseBusiness, CalendarClock, CircleCheck, Compass, GraduationCap, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { fetchApplications, fetchReminderPreferences, fetchSavedOpportunities, fetchYouthDashboard, requestCounsellorCallback, updateReminderPreferences } from './api'

const stages = [
  { id: 'discovered', title: 'Discovered', icon: Compass, action: 'Explore opportunities', href: '/opportunities' },
  { id: 'saved', title: 'Saved', icon: Bookmark, action: 'Review saved opportunities', href: '/saved' },
  { id: 'applied', title: 'Applied', icon: BriefcaseBusiness, action: 'Track your applications', href: '/applications' },
  { id: 'progress', title: 'In training / shortlisted', icon: GraduationCap, action: 'Check your latest updates', href: '/applications' },
  { id: 'placed', title: 'Placed / selected', icon: CircleCheck, action: 'See your milestones', href: '/applications' },
]

export default function MyPathPage() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const dashboard = useQuery({ queryKey: ['youth', 'dashboard'], queryFn: fetchYouthDashboard })
  const saved = useQuery({ queryKey: ['youth', 'saved'], queryFn: fetchSavedOpportunities })
  const applications = useQuery({ queryKey: ['youth', 'applications'], queryFn: fetchApplications })
  const reminders = useQuery({ queryKey: ['youth', 'reminders'], queryFn: fetchReminderPreferences })
  const updateReminders = useMutation({ mutationFn: updateReminderPreferences, onSuccess: (data) => client.setQueryData(['youth', 'reminders'], data) })
  const [callbackWindow, setCallbackWindow] = useState('morning')
  const callback = useMutation({ mutationFn: () => requestCounsellorCallback({ preferredTimeWindow: callbackWindow }) })
  const loading = dashboard.isLoading || saved.isLoading || applications.isLoading || reminders.isLoading
  const failed = dashboard.isError || saved.isError || applications.isError
  if (loading) return <div className="container-page space-y-5 py-10" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-2/3"/><div className="grid gap-4 md:grid-cols-3">{[1,2,3].map((key) => <Skeleton key={key} className="h-48 rounded-3xl"/>)}</div></div>
  if (failed) return <div className="container-page py-10"><ErrorState title={t('errors.genericTitle')} onRetry={() => { dashboard.refetch(); saved.refetch(); applications.refetch() }}>{dashboard.error?.userMessage || saved.error?.userMessage || applications.error?.userMessage || t('errors.network')}</ErrorState></div>

  const recs = dashboard.data.recommendedOpportunities || []
  const savedItems = saved.data.items || []
  const apps = applications.data.items || []
  const counts = {
    discovered: recs.length,
    saved: savedItems.length,
    applied: apps.filter((item) => ['applied', 'under_review'].includes(item.status)).length,
    progress: apps.filter((item) => ['shortlisted', 'in_training'].includes(item.status)).length,
    placed: apps.filter((item) => ['selected', 'placed'].includes(item.status)).length,
  }
  const content = {
    discovered: recs.slice(0, 2).map((item) => ({ id: item.id, title: item.title, href: `/opportunities/${item.id}` })),
    saved: savedItems.slice(0, 2).map((item) => ({ id: item.id, title: item.title, href: `/opportunities/${item.id}` })),
    applied: apps.filter((item) => ['applied', 'under_review'].includes(item.status)).slice(0, 2).map((item) => ({ id: item.id, title: item.title, href: `/applications/${item.id}`, status: item.status })),
    progress: apps.filter((item) => ['shortlisted', 'in_training'].includes(item.status)).slice(0, 2).map((item) => ({ id: item.id, title: item.title, href: `/applications/${item.id}`, status: item.status })),
    placed: apps.filter((item) => ['selected', 'placed'].includes(item.status)).slice(0, 2).map((item) => ({ id: item.id, title: item.title, href: `/applications/${item.id}`, status: item.status })),
  }

  return <div className="container-page space-y-7 py-8 sm:py-12">
    <header><p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">YUVATHA</p><h1 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">My Path</h1><p className="mt-2 max-w-2xl leading-7 text-muted">Keep your opportunities, applications, and milestones together.</p></header>
    <nav aria-label="My Path stages" className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0">
      {stages.map((stage) => { const Icon = stage.icon; return <Card key={stage.id} className="w-[82vw] shrink-0 snap-start p-4 sm:w-72 md:w-auto"><div className="flex items-center justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-700"><Icon className="h-5 w-5"/></span><span className="text-2xl font-extrabold text-forest-700">{counts[stage.id]}</span></div><h2 className="mt-4 min-h-12 font-bold text-ink">{stage.title}</h2>{content[stage.id].length ? <ul className="mt-2 space-y-2">{content[stage.id].map((item) => <li key={item.id}><Link to={item.href} className="line-clamp-2 text-sm font-semibold text-forest-800 hover:underline">{item.title}</Link>{item.status && <Badge className="mt-1">{t(`youth.statuses.${item.status}`, { defaultValue: item.status })}</Badge>}</li>)}</ul> : <p className="mt-2 text-sm text-muted">Nothing here yet.</p>}<Link to={stage.href} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-forest-800">{stage.action}<ArrowRight className="h-4 w-4"/></Link></Card> })}
    </nav>
    {apps.length === 0 && savedItems.length === 0 && recs.length === 0 && <EmptyState title="Your path starts here">Browse opportunities and save the ones you want to come back to.</EmptyState>}
    <section className="grid gap-4 md:grid-cols-2"><Card><h2 className="text-lg font-bold text-ink">Profile completeness</h2><p className="mt-2 text-sm text-muted">{dashboard.data.profileCompleteness}% complete · Add your qualification to get more relevant matches.</p><Link className="mt-3 inline-flex min-h-11 items-center gap-2 font-bold text-forest-800" to="/profile">Improve my profile<ArrowRight className="h-4 w-4"/></Link><Link className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-forest-800" to="/my-cv">Build my digital CV<ArrowRight className="h-4 w-4"/></Link></Card><Card><div className="flex items-center gap-2"><CalendarClock className="h-5 w-5 text-forest-700"/><h2 className="text-lg font-bold text-ink">Upcoming deadlines</h2></div>{dashboard.data.upcomingDeadlines.length ? <ul className="mt-3 space-y-2">{dashboard.data.upcomingDeadlines.map((item) => <li key={item.id}><Link to={`/opportunities/${item.id}`} className="font-semibold text-forest-800 hover:underline">{item.title}</Link></li>)}</ul> : <p className="mt-2 text-sm text-muted">No upcoming deadlines.</p>}</Card></section>
    <Card><h2 className="text-lg font-bold">Deadline reminders</h2><p className="mt-1 text-sm text-muted">Choose which automatic reminders you want to receive.</p>{reminders.data && <div className="mt-3 flex flex-wrap gap-4"><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={reminders.data.threeDay} disabled={updateReminders.isPending} onChange={(event) => updateReminders.mutate({ threeDay: event.target.checked })}/>3 days before</label><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={reminders.data.oneDay} disabled={updateReminders.isPending} onChange={(event) => updateReminders.mutate({ oneDay: event.target.checked })}/>1 day before</label></div>}{reminders.isError && <p role="alert" className="mt-2 text-sm text-red-700">{reminders.error?.userMessage || t('errors.network')}</p>}</Card>    <Card><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="flex items-center gap-2 text-lg font-bold"><Phone className="h-5 w-5 text-forest-700"/>Talk to someone</h2><p className="mt-1 text-sm text-muted">Request an ITDA counsellor to call you about opportunities and services.</p><Link to="/help" className="mt-2 inline-flex min-h-11 items-center font-bold text-forest-800">View helpline details<ArrowRight className="ml-2 h-4 w-4"/></Link></div><div className="flex flex-wrap items-center gap-2"><label className="sr-only" htmlFor="callback-window">Preferred time</label><select id="callback-window" value={callbackWindow} onChange={(event) => setCallbackWindow(event.target.value)} className="min-h-11 rounded-xl border border-slate-300 px-3"><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option></select><Button onClick={() => callback.mutate()} loading={callback.isPending}>Request call-back</Button></div></div>{callback.isSuccess && <p role="status" className="mt-3 text-sm text-forest-800">Your request was sent to your ITDA support team.</p>}{callback.isError && <p role="alert" className="mt-3 text-sm text-red-700">{callback.error?.userMessage || t('errors.network')}</p>}</Card>  </div>
}






