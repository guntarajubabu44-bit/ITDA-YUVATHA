import { NavLink, Outlet, Link } from 'react-router-dom'
import {
  ArrowLeft,
  ClipboardList,
  FileBarChart,
  FilePlus2,
  History,
  LayoutDashboard,
  Map,
  Users,
  UsersRound,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { ErrorState } from '../../components/ui'
import { adminItdaScope } from './utils'

const navigation = [
  { key: 'overview', path: '/admin/dashboard', icon: LayoutDashboard },
  { key: 'youth', path: '/admin/youth', icon: UsersRound },
  { key: 'create', path: '/admin/create', icon: FilePlus2 },
  { key: 'manage', path: '/admin/manage', icon: ClipboardList },
  { key: 'applications', path: '/admin/applications', icon: Users },
  { key: 'reports', path: '/admin/reports', icon: FileBarChart },
  { key: 'masters', path: '/admin/masters', icon: Map, stateOnly: true },
  { key: 'users', path: '/admin/users', icon: Users, stateOnly: true },
  { key: 'audit', path: '/admin/audit', icon: History },
]

export default function AdminLayout() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const isStateAdmin = user?.role === 'state_admin'
  const visibleNavigation = navigation.filter((item) => !item.stateOnly || isStateAdmin)
  const scopeMissing = user?.role === 'itda_admin' && !adminItdaScope(user)
  const itdaName = user?.itdaName || (typeof user?.itda?.name === 'string' ? user.itda.name : user?.itda?.name?.[i18n.language]) || adminItdaScope(user)
  const linkClass = ({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron-300 ${isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`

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

      <div className="mx-auto flex max-w-[1600px]">
        <aside className="admin-sidebar sticky top-0 hidden h-[calc(100vh-72px)] w-64 shrink-0 flex-col bg-forest-800 p-4 lg:flex">
          <nav aria-label={t('admin.navigation')} className="space-y-1">
            {visibleNavigation.map(({ key, path, icon: Icon }) => (
              <NavLink key={key} to={path} className={linkClass}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{t(`admin.navigationItems.${key}`)}
              </NavLink>
            ))}
          </nav>
          <p className="mt-auto rounded-2xl bg-white/10 p-3 text-xs leading-5 text-white/75">{t('admin.privacyNotice')}</p>
        </aside>

        <div className="min-w-0 flex-1">
          <nav aria-label={t('admin.navigation')} className="admin-mobile-nav flex gap-1 overflow-x-auto bg-forest-800 px-3 py-2 lg:hidden">
            {visibleNavigation.map(({ key, path }) => (
              <NavLink key={key} to={path} className={({ isActive }) => `min-h-11 shrink-0 rounded-xl px-3 py-2 text-xs font-semibold ${isActive ? 'bg-white text-forest-900' : 'text-white/80 hover:bg-white/10'}`}>
                {t(`admin.navigationItems.${key}`)}
              </NavLink>
            ))}
          </nav>
          <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
