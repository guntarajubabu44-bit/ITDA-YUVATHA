import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ClipboardList, LayoutDashboard, MapPinned, Menu, X } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../app/store'
import AdminSignOutButton from '../../components/layout/AdminSignOutButton'
import LanguageToggle from '../../components/layout/LanguageToggle'
import api from '../../services/axios'

const navigation = [
  { to: '/state-admin/dashboard', label: 'stateAdmin.general', icon: LayoutDashboard },
  {
    to: '/state-admin/itda-applications',
    label: 'stateAdmin.itdaApplications',
    icon: ClipboardList,
  },
  {
    to: '/state-admin/district-applications',
    label: 'stateAdmin.districtApplications',
    icon: MapPinned,
  },
]

export default function StateAdminLayout() {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const clearSession = useAuthStore((state) => state.clearSession)
  const navigate = useNavigate()

  const signOut = async () => {
    setSignOutError('')
    try {
      await api.post('/admin-auth/logout')
      clearSession()
      navigate('/admin/login', { replace: true })
    } catch (error) {
      setSignOutError(error.userMessage || t('errors.network'))
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between bg-forest-900 px-4 text-white shadow-md sm:px-6 lg:hidden">
        <div>
          <p className="font-bold">{t('stateAdmin.brand')}</p>
          <p className="text-xs text-white/70">{t('stateAdmin.subtitle')}</p>
        </div>
        <LanguageToggle />
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-xl hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label={menuOpen ? t('nav.closeMenu') : t('nav.menu')}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>
      <div className="mx-auto flex min-h-screen max-w-[1800px]">
        <aside
          className={`fixed inset-y-16 left-0 z-20 w-72 transform overflow-y-auto bg-forest-900 px-4 py-6 text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-8 hidden px-3 lg:block">
            <p className="text-lg font-extrabold tracking-wide">YUVATHA AP</p>
            <p className="mt-1 text-sm text-white/65">{t('stateAdmin.title')}</p>
          </div>
          <nav aria-label={t('stateAdmin.navigation')} className="space-y-1">
            {navigation.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    isActive ? 'bg-white text-forest-900' : 'text-white/80 hover:bg-white/10'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {t(label)}
              </NavLink>
            ))}
          </nav>
          <div className="mt-8 border-t border-white/15 pt-5">
            <AdminSignOutButton onClick={signOut} tone="dark" />
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {signOutError && (
            <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
              {signOutError}
            </p>
          )}
          <Outlet />
        </main>
      </div>
      {menuOpen && (
        <button
          type="button"
          aria-label={t('nav.closeMenu')}
          className="fixed inset-16 z-10 bg-slate-950/30 lg:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}
    </div>
  )
}
