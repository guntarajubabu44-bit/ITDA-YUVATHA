import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from './store'
import api from '../services/axios'

export default function useLogout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const clearSession = useAuthStore((state) => state.clearSession)
  const [error, setError] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const logout = async () => {
    setError('')
    setIsLoggingOut(true)
    try {
      await api.post('/auth/logout')
    } catch (requestError) {
      console.error('Unable to revoke the current session on the server.', requestError)
      const message = requestError.userMessage || t('errors.network')
      setError(message)
      window.dispatchEvent(new CustomEvent('yuvatha:logout-error', { detail: message }))
    } finally {
      clearSession()
      queryClient.clear()
      navigate('/', { replace: true })
      setIsLoggingOut(false)
    }
  }

  return { logout, error, isLoggingOut }
}
