import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import '../i18n'
import { useAuthStore } from './store'
import { refreshAdminSession } from '../services/axios'
import { USE_MOCK_API } from '../services/runtimeConfig'
import { AdminRealtimeProvider } from '../features/realtime/AdminRealtimeProvider'

function AuthSessionBootstrap() {
  const clearSession = useAuthStore((state) => state.clearSession)

  useEffect(() => {
    if (USE_MOCK_API) {
      clearSession()
      return undefined
    }

    let active = true
    refreshAdminSession()
      .then(({ user }) => {
        if (active && !user) clearSession()
      })
      .catch((error) => {
        if (!active) return
        if (error.response?.status !== 401)
          console.error('Unable to restore the current session.', error)
        clearSession()
      })
    return () => {
      active = false
    }
  }, [clearSession])

  return null
}

export default function AppProviders({ children }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
            staleTime: 30_000,
          },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthSessionBootstrap />
        <AdminRealtimeProvider>{children}</AdminRealtimeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
