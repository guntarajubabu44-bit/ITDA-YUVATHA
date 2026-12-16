import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../app/store'
import AdminSignOutButton from '../../components/layout/AdminSignOutButton'
import api from '../../services/axios'

export default function SuperAdminLayout() {
  const [signOutError, setSignOutError] = useState('')
  const clearSession = useAuthStore((state) => state.clearSession)
  const navigate = useNavigate()

  const signOut = async () => {
    setSignOutError('')
    try {
      await api.post('/admin-auth/logout')
      clearSession()
      navigate('/super-admin/login', { replace: true })
    } catch (error) {
      setSignOutError(error.userMessage || error.message || 'Unable to sign out. Try again.')
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <main className="mx-auto min-h-screen max-w-[1800px] p-4 sm:p-6 lg:p-8">
        <div className="mb-4 flex justify-end">
          <AdminSignOutButton onClick={signOut} />
        </div>
        {signOutError && (
          <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
            {signOutError}
          </p>
        )}
        <Outlet />
      </main>
    </div>
  )
}
