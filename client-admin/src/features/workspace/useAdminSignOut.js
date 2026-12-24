import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../app/store'
import api from '../../services/axios'

export function loginPathFor(role) {
  return role === 'super_admin' ? '/super-admin/login' : '/admin/login'
}

// Signs the administrator out on the server and returns to the right sign-in page. After an
// inactivity timeout the server may already have ended the session, so a failed logout call
// still clears the local session instead of leaving the person on a dead screen.
export function useAdminSignOut(role) {
  const navigate = useNavigate()
  const clearSession = useAuthStore((state) => state.clearSession)
  const [error, setError] = useState('')

  const signOut = useCallback(
    async ({ reason } = {}) => {
      setError('')
      try {
        await api.post('/admin-auth/logout')
      } catch (logoutError) {
        if (reason !== 'timeout') {
          setError(
            logoutError.userMessage || logoutError.message || 'Unable to sign out. Try again.',
          )
          return
        }
      }
      clearSession()
      navigate(loginPathFor(role), { replace: true, state: reason ? { reason } : undefined })
    },
    [clearSession, navigate, role],
  )

  return { signOut, error }
}
