import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from './store'
import { Skeleton } from '../components/ui'

export default function ProtectedRoute({ roles }) {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const accessToken = useAuthStore((state) => state.accessToken)
  const hydrated = useAuthStore((state) => state.hydrated)
  const location = useLocation()

  if (!hydrated) {
    return (
      <main
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.skeleton')}
      >
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-64 rounded-2xl" />
      </main>
    )
  }

  if (!user || !accessToken) {
    const loginPath = location.pathname.startsWith('/super-admin')
      ? '/super-admin/login'
      : location.pathname.startsWith('/admin') ||
          location.pathname.startsWith('/state-admin') ||
          location.pathname.startsWith('/itda-admin')
        ? '/admin/login'
        : location.pathname.startsWith('/student')
          ? '/student/login'
          : '/login'
    return <Navigate to={loginPath} replace state={{ from: location }} />
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <main className="container-page py-20 text-center">
        <h1 className="text-2xl font-bold">{t('errors.accessDenied')}</h1>
      </main>
    )
  }

  return <Outlet />
}
