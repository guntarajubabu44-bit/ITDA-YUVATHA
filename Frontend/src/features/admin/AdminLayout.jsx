import { useState } from 'react'
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Bell, BriefcaseBusiness, CalendarDays, ClipboardList, Database, FileBarChart, GraduationCap, LayoutDashboard, LogOut, MapPinned, ScrollText, Settings2, ShieldCheck, UsersRound, Activity, CircleUserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { ErrorState } from '../../components/ui'
import { adminItdaScope } from './utils'
import api from '../../services/axios'

const superAdminNavigation = [
  { id: 'super-admin-settings-title', label: 'Overview', icon: LayoutDashboard },
  { id: 'general-settings', label: 'General settings', icon: Settings2 },
  { id: 'user-role-settings', label: 'Users & roles', icon: UsersRound },
  { id: 'dashboard-settings', label: 'Dashboards', icon: LayoutDashboard },
  { id: 'notification-settings', label: 'Notifications', icon: Bell },
  { id: 'security-settings', label: 'Security', icon: ShieldCheck },
  { id: 'backup-settings', label: 'Backup & data', icon: Database },
  { id: 'system-settings', label: 'System', icon: Activity },
]

const stateAdminNavigation = [
  { to: '/admin/dashboard', label: 'General', icon: LayoutDashboard },
  { to: '/admin/reports?groupBy=itda', label: 'ITDA-wise applications', icon: FileBarChart },
  { to: '/admin/reports?groupBy=district', label: 'District-wise applications', icon: MapPinned },
  { to: '/admin/applications', label: 'Application details', icon: ClipboardList },
]

const itdaAdminNavigation = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/youth', label: 'Youth', icon: UsersRound },
  { to: '/admin/locations', label: 'Mandals & Villages', icon: MapPinned },
  { to: '/admin/manage?type=training', label: 'Training', icon: GraduationCap },
  { to: '/admin/manage?type=job', label: 'Jobs', icon: BriefcaseBusiness },
  { to: '/admin/schemes', label: 'Schemes', icon: ScrollText },
  { to: '/admin/applications', label: 'Applications', icon: ClipboardList },
  { to: '/admin/create?type=notification', label: 'Notifications', icon: Bell },
  { to: '/admin/manage?type=job_fair', label: 'Events', icon: CalendarDays },
  { to: '/admin/reports', label: 'Reports', icon: FileBarChart },
  { to: '/admin/settings', label: 'Settings', icon: Settings2 },
  { to: '/admin/profile', label: 'Profile', icon: CircleUserRound },
]

export default function AdminLayout() {
  const { t, i18n } = useTranslation()
  const { pathname, search: currentSearch } = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const [signOutError, setSignOutError] = useState('')
  const isSuperAdminPage = pathname.startsWith('/super-admin')
  const isStateAdmin = user?.role === 'state_admin'
  const isStateAdminWorkspace = isStateAdmin && !isSuperAdminPage
  const isItdaAdminWorkspace = user?.role === 'itda_admin' && !isSuperAdminPage
  const scopeMissing = user?.role === 'itda_admin' && !adminItdaScope(user)
  const itdaName = user?.itdaName || (typeof user?.itda?.name === 'string' ? user.itda.name : user?.itda?.name?.[i18n.language]) || adminItdaScope(user)

  const signOut = async () => {
    setSignOutError('')
    try {
      await api.post('/admin-auth/logout')
    } catch (error) {
      setSignOutError(error.userMessage || error.message || t('errors.network'))
    } finally {
      clearSession()
      navigate('/admin/login', { replace: true })
    }
  }

  if (scopeMissing) {
    return <main className="container-page py-10"><ErrorState title={t('admin.errors.scopeTitle')}>{t('admin.errors.scopeBody')}</ErrorState></main>
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="admin-shell-header flex min-h-[72px] items-center justify-between gap-4 bg-forest-900 px-4 text-white sm:px-6">
        <div>
          <p className="text-sm font-extrabold tracking-wide">{t('admin.brand')}</p>
          <p className="text-xs text-white/70">{t(isStateAdmin ? 'admin.roles.state_admin' : 'admin.roles.itda_admin')}</p>
        </div>
        <div className="flex items-center gap-3">
          {!isStateAdmin && <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-semibold sm:inline">{itdaName}</span>}
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('admin.backToPortal')}
          </Link>
        </div>
      </header>

      {isStateAdminWorkspace && <nav aria-label="State Admin navigation" className="flex gap-1 overflow-x-auto border-b border-forest-100 bg-white px-3 py-2 lg:hidden">
        {stateAdminNavigation.map(({ to, label, icon: Icon }) => {
          const [path, search = ''] = to.split('?')
          const active = pathname === path && (!search || currentSearch.slice(1) === search)
          return <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${active ? 'bg-forest-50 text-forest-900' : 'text-forest-800 hover:bg-forest-50'}`}><Icon className="h-4 w-4" aria-hidden="true" />{label}</Link>
        })}
      </nav>}

      {isItdaAdminWorkspace && <nav aria-label="ITDA Admin navigation" className="flex gap-1 overflow-x-auto border-b border-forest-100 bg-white px-3 py-2 lg:hidden">
        {itdaAdminNavigation.map(({ to, label, icon: Icon }) => {
          const [path, query = ''] = to.split('?')
          const active = pathname === path && (!query || currentSearch.slice(1) === query)
          return <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${active ? 'bg-forest-50 text-forest-900' : 'text-forest-800 hover:bg-forest-50'}`}><Icon className="h-4 w-4" aria-hidden="true" />{label}</Link>
        })}
        <button type="button" onClick={signOut} className="flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"><LogOut className="h-4 w-4" aria-hidden="true" />Logout</button>
      </nav>}

      {isSuperAdminPage && <nav aria-label="Super Admin sections" className="flex gap-1 overflow-x-auto border-b border-forest-100 bg-white px-3 py-2 lg:hidden">
        {superAdminNavigation.map(({ id, label }) => <a key={id} href={`/super-admin/dashboard#${id}`} className="min-h-10 shrink-0 rounded-lg px-3 py-2 text-xs font-semibold text-forest-800 hover:bg-forest-50">{label}</a>)}
      </nav>}
      <div className="mx-auto flex min-h-[calc(100vh-72px)] max-w-[1600px]">
        {isSuperAdminPage && <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white lg:block">
          <nav aria-label="Super Admin sections" className="sticky top-0 space-y-1 p-4">
            <p className="mb-3 px-3 text-xs font-bold uppercase tracking-wider text-slate-500">Super Admin</p>
            {superAdminNavigation.map(({ id, label, icon: Icon }) => <a key={id} href={`/super-admin/dashboard#${id}`} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-forest-50 hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"><Icon className="h-4 w-4" aria-hidden="true" />{label}</a>)}
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Link to="/admin/dashboard" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-forest-50 hover:text-forest-800"><FileBarChart className="h-4 w-4" aria-hidden="true" />Admin workspace</Link>
            </div>
          </nav>
        </aside>}
        {isStateAdminWorkspace && <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
          <nav aria-label="State Admin navigation" className="sticky top-0 space-y-1 p-4">
            <p className="mb-3 px-3 text-xs font-bold uppercase tracking-wider text-slate-500">General</p>
            {stateAdminNavigation.map(({ to, label, icon: Icon }) => {
              const [path, search = ''] = to.split('?')
              const active = pathname === path && (!search || currentSearch.slice(1) === search)
              return <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${active ? 'bg-forest-50 text-forest-900' : 'text-slate-700 hover:bg-forest-50 hover:text-forest-800'}`}><Icon className="h-4 w-4" aria-hidden="true" />{label}</Link>
            })}
          </nav>
        </aside>}
        {isItdaAdminWorkspace && <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
          <nav aria-label="ITDA Admin navigation" className="sticky top-0 max-h-screen space-y-1 overflow-y-auto p-4">
            <p className="mb-3 px-3 text-xs font-bold uppercase tracking-wider text-slate-500">ITDA Admin</p>
            {itdaAdminNavigation.map(({ to, label, icon: Icon }) => {
              const [path, query = ''] = to.split('?')
              const active = pathname === path && (!query || currentSearch.slice(1) === query)
              return <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={`flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${active ? 'bg-forest-50 text-forest-900' : 'text-slate-700 hover:bg-forest-50 hover:text-forest-800'}`}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</Link>
            })}
            <button type="button" onClick={signOut} className="mt-2 flex min-h-10 w-full items-center gap-3 rounded-xl border-t border-slate-100 px-3 pt-2 text-left text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"><LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />Logout</button>
          </nav>
        </aside>}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {signOutError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{signOutError}</p>}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
