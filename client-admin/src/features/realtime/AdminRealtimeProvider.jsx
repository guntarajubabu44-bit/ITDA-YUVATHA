import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { REALTIME_EVENTS } from '@yuvatha/shared/realtime'
import { Toast, useRealtimeSocket } from '@yuvatha/ui'
import { useAuthStore } from '../../app/store'
import { refreshAdminSession } from '../../services/axios'

const socketUrl = import.meta.env.VITE_SOCKET_URL || ''
const workspaces = new Set(['itda-admin', 'state-admin', 'super-admin', 'admin'])
// Queries that show application counts, lists or details. File previews are left alone.
const liveData =
  /application|overview|summary|report|beneficiar|analytics|dashboard|youth|audit|scheme/

export function isLiveAdminQuery(queryKey) {
  return (
    Array.isArray(queryKey) &&
    workspaces.has(queryKey[0]) &&
    !String(queryKey[1] || '').includes('file') &&
    liveData.test(String(queryKey[1] || ''))
  )
}

export function adminToastFor(event, payload, t) {
  if (event === REALTIME_EVENTS.applicationCreated) {
    return {
      title: t('realtime.applicationCreated', { applicationNo: payload.applicationNo || '' }),
    }
  }
  if (event === REALTIME_EVENTS.studentRegistered) {
    return { title: t('realtime.studentRegistered') }
  }
  if (event === REALTIME_EVENTS.reportReady) {
    return {
      title: t('realtime.reportReady', { format: String(payload.format || '').toUpperCase() }),
    }
  }
  if (event === REALTIME_EVENTS.notificationCreated && payload?.title) {
    return { title: payload.title, body: payload.body || payload.message || '' }
  }
  return null
}

const RealtimeContext = createContext({ status: 'idle' })

export function AdminRealtimeProvider({ children }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const accessToken = useAuthStore((state) => state.accessToken)
  const [toast, setToast] = useState(null)

  const refreshLiveData = useCallback(
    () => queryClient.invalidateQueries({ predicate: (query) => isLiveAdminQuery(query.queryKey) }),
    [queryClient],
  )

  const { status } = useRealtimeSocket({
    url: socketUrl,
    enabled: Boolean(user && accessToken && socketUrl),
    sessionKey: user?.id,
    getToken: () => useAuthStore.getState().accessToken,
    onEvent: (event, payload) => {
      if (event !== REALTIME_EVENTS.reportReady && event !== REALTIME_EVENTS.notificationCreated) {
        refreshLiveData()
      }
      const next = adminToastFor(event, payload || {}, t)
      if (next) setToast({ ...next, id: Date.now() })
    },
    onReconnect: refreshLiveData,
    onAuthError: () =>
      refreshAdminSession().catch((error) => {
        if (error.response?.status === 401) useAuthStore.getState().clearSession()
      }),
  })

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 6000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const value = useMemo(() => ({ status: socketUrl && user ? status : 'idle' }), [status, user])

  return (
    <RealtimeContext.Provider value={value}>
      {children}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] items-start gap-2 rounded-xl bg-white">
          <Toast className="flex-1" title={toast.title}>
            {toast.body}
          </Toast>
          <button
            type="button"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            aria-label={t('ui.dismiss')}
            onClick={() => setToast(null)}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </RealtimeContext.Provider>
  )
}

export function useAdminRealtime() {
  return useContext(RealtimeContext)
}
