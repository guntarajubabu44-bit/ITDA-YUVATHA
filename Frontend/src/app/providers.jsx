import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import '../i18n'
import { NotificationsProvider } from '../features/notifications/NotificationsProvider'
import NotificationToast from '../features/notifications/NotificationToast'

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
        <NotificationsProvider>
          {children}
          <NotificationToast />
        </NotificationsProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
