import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import '../i18n'
import { NotificationsProvider } from '../features/notifications/NotificationsProvider'
import NotificationToast from '../features/notifications/NotificationToast'
import { useAuthStore } from './store'
import { refreshSessionForPath } from '../services/axios'
import { USE_MOCK_API } from '../services/runtimeConfig'

function AuthSessionBootstrap() {
  const clearSession = useAuthStore((state) => state.clearSession)

  useEffect(() => {
    if (USE_MOCK_API) {
      clearSession()
      return undefined
    }

    let active = true
    refreshSessionForPath(window.location.pathname).then(({ user }) => {
      if (active && !user) clearSession()
    }).catch((error) => {
      if (!active) return
      if (error.response?.status !== 401) console.error('Unable to restore the current session.', error)
      clearSession()
    })
    return () => { active = false }
  }, [clearSession])

  return null
}

function UiPreferencesBootstrap() {
  useEffect(() => {
    const theme = window.localStorage.getItem('yuvatha-theme')
    const textSize = window.localStorage.getItem('yuvatha-text-size')
    if (theme === 'dark') document.documentElement.dataset.theme = theme
    if (textSize === 'large' || textSize === 'larger') document.documentElement.dataset.textSize = textSize
  }, [])
  return null
}

export default function AppProviders({ children }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        refetchOnWindowFocus: false,
        staleTime: 30_000,
      },
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthSessionBootstrap />
        <UiPreferencesBootstrap />
        <NotificationsProvider>
          {children}
          <NotificationToast />
        </NotificationsProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
