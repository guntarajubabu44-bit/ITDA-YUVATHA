import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from './store'

export default function ProtectedRoute({ roles }) {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const accessToken = useAuthStore((state) => state.accessToken)
  const location = useLocation()

  if (!user || !accessToken) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (roles && !roles.includes(user.role)) {
    return <main className="container-page py-20 text-center"><h1 className="text-2xl font-bold">{t('errors.accessDenied')}</h1></main>
  }

  return <Outlet />
}
