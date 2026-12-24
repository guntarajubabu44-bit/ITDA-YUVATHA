import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Bell,
  BriefcaseBusiness,
  CircleUserRound,
  ClipboardList,
  Database,
  FileBarChart,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UsersRound,
  X,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { ErrorState } from '../../components/ui'
import { adminItdaScope } from './utils'
import api from '../../services/axios'

const superAdminNavigation = [
  { to: '/super-admin/dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
  { to: '/super-admin/admins', labelKey: 'superAdmins', icon: ShieldCheck },
  { to: '/super-admin/register/state-admin', labelKey: 'stateAdminRegistration', icon: UsersRound },
  { to: '/super-admin/register/itda-admin', labelKey: 'itdaAdminRegistration', icon: MapPinned },
  { to: '/super-admin/manage-admins', labelKey: 'adminManagement', icon: ClipboardList },
  { to: '/super-admin/youth', labelKey: 'userManagement', icon: UsersRound },
  { to: '/super-admin/manage?type=job', labelKey: 'opportunities', icon: BriefcaseBusiness },
  { to: '/super-admin/applications', labelKey: 'applications', icon: ClipboardList },
  { to: '/super-admin/application-review', labelKey: 'applicationReview', icon: FileCheck2 },
  { to: '/super-admin/itda-directory', labelKey: 'itdaDirectory', icon: Database },
  { to: '/super-admin/notifications', labelKey: 'notifications', icon: Bell },
  { to: '/super-admin/reports', labelKey: 'reports', icon: FileBarChart },
  { to: '/super-admin/dashboard#general-settings', labelKey: 'settings', icon: PanelLeftOpen },
  { to: '/super-admin/profile', labelKey: 'profile', icon: CircleUserRound },
]

const stateAdminNavigation = [
  { to: '/admin/dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
  { to: '/admin/youth', labelKey: 'userManagement', icon: UsersRound },
  { to: '/admin/itda-admins', labelKey: 'itdaAdmins', icon: UsersRound },
  { to: '/admin/applications', labelKey: 'applications', icon: ClipboardList },
  { to: '/admin/opportunities', labelKey: 'opportunities', icon: BriefcaseBusiness },
  { to: '/admin/itda-directory', labelKey: 'itdaDirectory', icon: Database },
  { to: '/admin/notifications', labelKey: 'notifications', icon: Bell },
  { to: '/admin/reports', labelKey: 'reports', icon: FileBarChart },
  { to: '/admin/settings', labelKey: 'settings', icon: PanelLeftOpen },
  { to: '/admin/profile', labelKey: 'profile', icon: CircleUserRound },
]

const itdaAdminNavigation = [
  { to: '/admin/dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
  { to: '/admin/youth', labelKey: 'userManagement', icon: UsersRound },
  { to: '/admin/applications', labelKey: 'applications', icon: ClipboardList },
  { to: '/admin/manage?type=job', labelKey: 'opportunities', icon: BriefcaseBusiness },
  { to: '/admin/itda-directory', labelKey: 'itdaDirectory', icon: Database },
  { to: '/admin/notifications', labelKey: 'notifications', icon: Bell },
  { to: '/admin/reports', labelKey: 'reports', icon: FileBarChart },
  { to: '/admin/settings', labelKey: 'settings', icon: PanelLeftOpen },
  { to: '/admin/profile', labelKey: 'profile', icon: CircleUserRound },
]

function isActiveLink(pathname, to) {
  const [path] = to.split(/[?#]/)
  return pathname === path || pathname.startsWith(`${path}/`)
}

export default function AdminLayout() {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
<<<<<<< Updated upstream
  const clearSession = useAuthStore((state) => state.clearSession)
  const [signOutError, setSignOutError] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const isSuperAdmin = user?.role === 'super_admin'
  const isSuperAdminPage = pathname.startsWith('/super-admin')
  const isStateAdmin = user?.role === 'state_admin'
=======
  const isStateAdmin = ['state_admin', 'super_admin'].includes(user?.role)
  const visibleNavigation = navigation.filter((item) => !item.stateOnly || isStateAdmin)
>>>>>>> Stashed changes
  const scopeMissing = user?.role === 'itda_admin' && !adminItdaScope(user)
  const itdaName =
    user?.itdaName ||
    (typeof user?.itda?.name === 'string'
      ? user.itda.name
      : user?.itda?.name?.[i18n.language]) ||
    adminItdaScope(user)
  const navigation = isSuperAdminPage
    ? superAdminNavigation
    : isStateAdmin
      ? stateAdminNavigation
      : itdaAdminNavigation

  const signOut = async () => {
    setSignOutError('')
    try {
      await api.post('/admin-auth/logout')
    } catch (error) {
      setSignOutError(error.userMessage || error.message || t('errors.network'))
    } finally {
      clearSession()
      navigate(isSuperAdmin ? '/super-admin/login' : '/admin/login', { replace: true })
    }
  }

  if (scopeMissing) {
    return <main className="container-page py-10"><ErrorState title={t('admin.errors.scopeTitle')}>{t('admin.errors.scopeBody')}</ErrorState></main>
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-white">
      <div className={`flex min-h-[72px] items-center justify-between border-b border-slate-100 px-4 ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold tracking-wide text-forest-900">{t('admin.brand')}</p>
            <p className="mt-1 truncate text-xs text-slate-500">
              {t(`admin.roles.${user?.role || 'itda_admin'}`)}
              {user?.role === 'itda_admin' && itdaName ? ` · ${itdaName}` : ''}
            </p>
          </div>
        )}
        <button
          type="button"
          className="hidden min-h-10 min-w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 lg:flex"
          aria-label={t(collapsed ? 'admin.sidebar.expand' : 'admin.sidebar.collapse')}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? <PanelLeftOpen className="h-5 w-5" aria-hidden="true" /> : <PanelLeftClose className="h-5 w-5" aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="grid min-h-10 min-w-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 lg:hidden"
          aria-label={t('admin.sidebar.close')}
          onClick={() => setMobileOpen(false)}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label={t('admin.navigation')} className="flex-1 space-y-1 overflow-y-auto p-3">
        {navigation.map(({ to, label, labelKey, icon: Icon }) => {
          const active = isActiveLink(pathname, to)
          const itemLabel = label || t(`admin.sidebar.${labelKey}`)
          return (
            <Link
              key={to}
              to={to}
              title={collapsed ? itemLabel : undefined}
              aria-current={active ? 'page' : undefined}
              onClick={() => setMobileOpen(false)}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${collapsed ? 'lg:justify-center lg:px-0' : ''} ${active ? 'bg-forest-50 text-forest-900' : 'text-slate-700 hover:bg-forest-50 hover:text-forest-800'}`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className={collapsed ? 'lg:hidden' : ''}>{itemLabel}</span>
            </Link>
          )
        })}
      </nav>

      <div className="space-y-1 border-t border-slate-100 p-3">
        <Link
          to="/"
          title={collapsed ? t('admin.backToPortal') : undefined}
          onClick={() => setMobileOpen(false)}
          className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className={collapsed ? 'lg:hidden' : ''}>{t('admin.backToPortal')}</span>
        </Link>
        <button
          type="button"
          onClick={signOut}
          title={collapsed ? t('admin.sidebar.logout') : undefined}
          className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className={collapsed ? 'lg:hidden' : ''}>{t('admin.sidebar.logout')}</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="fixed inset-x-0 top-0 z-30 flex min-h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <p className="text-sm font-extrabold text-forest-900">{t('admin.brand')}</p>
        <button
          type="button"
          className="grid min-h-10 min-w-10 place-items-center rounded-lg text-forest-900 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          aria-label={t('admin.sidebar.open')}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <aside className={`fixed inset-y-0 left-0 z-40 hidden border-r border-slate-200 bg-white transition-[width] duration-200 lg:block ${collapsed ? 'w-[4.5rem]' : 'w-64'}`}>
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-slate-950/40" aria-label={t('admin.sidebar.close')} onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}

      <main className={`min-h-screen min-w-0 pt-14 transition-[margin] duration-200 lg:pt-0 ${collapsed ? 'lg:ml-[4.5rem]' : 'lg:ml-64'}`}>
        <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {signOutError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{signOutError}</p>}
          <Outlet />
        </div>
      </main>
    </div>
  )
}
