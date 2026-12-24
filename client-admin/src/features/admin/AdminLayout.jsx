import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { ErrorState } from '../../components/ui'
import AdminSignOutButton from '../../components/layout/AdminSignOutButton'
import api from '../../services/axios'
import { adminItdaScope } from './utils'

export default function AdminLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const [signOutError, setSignOutError] = useState('')
  const scopeMissing = user?.role === 'itda_admin' && !adminItdaScope(user)

  const signOut = async () => {
    setSignOutError('')
    try {
      await api.post('/admin-auth/logout')
      clearSession()
      navigate('/admin/login', { replace: true })
    } catch (error) {
      setSignOutError(error.userMessage || error.message || t('errors.network'))
    }
  }

  if (scopeMissing) {
    return (
      <main className="container-page py-10">
        <ErrorState title={t('admin.errors.scopeTitle')}>{t('admin.errors.scopeBody')}</ErrorState>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {signOutError && (
        <p
          role="alert"
          className="mx-auto mt-4 max-w-[1600px] px-4 text-sm text-red-700 sm:px-6 lg:px-8"
        >
          {signOutError}
        </p>
      )}
      <main className="mx-auto min-w-0 max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-4 flex justify-end">
          <AdminSignOutButton onClick={signOut} />
        </div>
        <Outlet />
      </main>
    </div>
  )
}
