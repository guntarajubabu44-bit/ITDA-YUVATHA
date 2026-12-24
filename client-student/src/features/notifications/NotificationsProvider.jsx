import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { REALTIME_EVENTS } from '@yuvatha/shared/realtime'
import { useRealtimeSocket } from '@yuvatha/ui'
import { useAuthStore } from '../../app/store'
import { refreshAccessToken } from '../../services/axios'
import { USE_MOCK_API } from '../../services/runtimeConfig'
import {
  applyStudentNotification,
  applyStudentRealtimeEvent,
  refreshStudentRealtimeQueries,
} from '../realtime/realtimeCache'
import { fetchNotifications } from './api'
import { listenForForegroundPush } from './push'

const socketUrl = import.meta.env.VITE_SOCKET_URL || ''

// The values the classic UI already shows (notifications.connection.*).
const legacyConnectionState = {
  idle: 'demo',
  connecting: 'connecting',
  connected: 'connected',
  reconnecting: 'disconnected',
  offline: 'disconnected',
}

const NotificationsContext = createContext(null)

function mergeNotification(items, notification) {
  return [notification, ...items.filter((item) => item.id !== notification.id)].slice(0, 50)
}

function withNotification(data, notification) {
  if (!data) return data
  const items = data.items || []
  const isNew = !items.some((item) => item.id === notification.id)
  return {
    ...data,
    items: mergeNotification(items, notification),
    ...(Number.isFinite(data.unreadCount) && isNew && !notification.isRead
      ? { unreadCount: data.unreadCount + 1 }
      : {}),
  }
}

function clearLegacyNotificationCache() {
  try {
    const storage = window.localStorage
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index)
      if (key?.startsWith('yuvatha.notifications.')) storage.removeItem(key)
    }
  } catch {
    console.warn('Unable to remove legacy notification data from local storage.')
  }
}

export function NotificationsProvider({ children }) {
  const user = useAuthStore((state) => state.user)
  const accessToken = useAuthStore((state) => state.accessToken)
  const queryClient = useQueryClient()
  const previewKey = useMemo(() => ['notifications', 'preview', user?.id], [user?.id])
  const feedKey = useMemo(() => ['notifications', 'feed', user?.id], [user?.id])
  const [toastNotification, setToastNotification] = useState(null)
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return window.localStorage.getItem('yuvatha.notificationSound') === 'true'
    } catch (error) {
      console.warn('Unable to read notification sound preference.', error)
      return false
    }
  })

  useEffect(() => {
    clearLegacyNotificationCache()
  }, [])

  const previewQuery = useQuery({
    queryKey: previewKey,
    queryFn: async () => {
      return fetchNotifications({ page: 1, limit: 50 })
    },
    enabled: Boolean(user),
    staleTime: 30_000,
    refetchInterval: USE_MOCK_API ? 5_000 : false,
    refetchIntervalInBackground: false,
  })

  const soundRef = useRef(soundEnabled)
  soundRef.current = soundEnabled

  const addNotification = useCallback(
    (payload) => {
      const notification = payload?.notification || payload
      if (!notification?.id) return
      applyStudentNotification(queryClient, notification)
      queryClient.setQueryData(previewKey, (data) => withNotification(data, notification))
      queryClient.setQueryData(feedKey, (data) => withNotification(data, notification))
      queryClient.invalidateQueries({ queryKey: ['notifications', 'next-list'] })
      setToastNotification(notification)
      if (soundRef.current && typeof window.AudioContext === 'function') {
        const audio = new window.AudioContext()
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        oscillator.frequency.value = 660
        gain.gain.value = 0.06
        oscillator.connect(gain)
        gain.connect(audio.destination)
        oscillator.start()
        oscillator.stop(audio.currentTime + 0.12)
        oscillator.onended = () => {
          void audio.close()
        }
      }
    },
    [feedKey, previewKey, queryClient],
  )

  const realtimeEnabled = Boolean(user && accessToken && socketUrl && !USE_MOCK_API)
  const { status: realtimeStatus } = useRealtimeSocket({
    url: socketUrl,
    enabled: realtimeEnabled,
    sessionKey: user?.id,
    getToken: () => useAuthStore.getState().accessToken,
    onEvent: (event, payload) => {
      if (event === REALTIME_EVENTS.notificationCreated) addNotification(payload)
      else applyStudentRealtimeEvent(queryClient, event, payload)
    },
    onReconnect: () => refreshStudentRealtimeQueries(queryClient),
    onAuthError: () =>
      refreshAccessToken().catch((error) => {
        if (error.response?.status === 401) useAuthStore.getState().clearSession()
      }),
  })
  const connectionState = !user
    ? 'signedOut'
    : realtimeEnabled
      ? legacyConnectionState[realtimeStatus]
      : 'demo'

  useEffect(() => {
    if (!user) {
      setToastNotification(null)
      return undefined
    }
    // As before: foreground push runs only where live updates are configured.
    if (USE_MOCK_API || !socketUrl) return undefined
    let active = true
    let stopForegroundPush = () => {}
    let foregroundGeneration = 0
    const handleForegroundPush = (payload) => {
      const data = payload.data || {}
      let notification = data.notification
      if (typeof notification === 'string') {
        try {
          notification = JSON.parse(notification)
        } catch (error) {
          console.warn('Received an invalid foreground push notification.', error)
          return
        }
      }
      addNotification(
        notification || {
          id: data.id || payload.messageId,
          title: payload.notification?.title || data.title,
          body: payload.notification?.body || data.body,
          type: data.type || 'alert',
          createdAt: data.createdAt || new Date().toISOString(),
          opportunityId: data.opportunityId || null,
          isRead: false,
        },
      )
    }
    const startForegroundPush = () => {
      const generation = ++foregroundGeneration
      return listenForForegroundPush(handleForegroundPush)
        .then((unsubscribe) => {
          if (active && generation === foregroundGeneration) {
            stopForegroundPush()
            stopForegroundPush = unsubscribe
          } else {
            unsubscribe()
          }
        })
        .catch((error) => {
          console.warn('Unable to start foreground push notifications.', error)
        })
    }
    const stopPushListener = () => {
      foregroundGeneration += 1
      stopForegroundPush()
      stopForegroundPush = () => {}
    }
    startForegroundPush()
    window.addEventListener('yuvatha:push-enabled', startForegroundPush)
    window.addEventListener('yuvatha:push-disabled', stopPushListener)

    return () => {
      active = false
      window.removeEventListener('yuvatha:push-enabled', startForegroundPush)
      window.removeEventListener('yuvatha:push-disabled', stopPushListener)
      stopPushListener()
    }
  }, [addNotification, user])

  const value = useMemo(
    () => ({
      notifications: previewQuery.data?.items || [],
      unreadCount: Number.isFinite(previewQuery.data?.unreadCount)
        ? previewQuery.data.unreadCount
        : (previewQuery.data?.items || []).filter((item) => !item.isRead).length,
      previewLoading: previewQuery.isLoading,
      previewError: previewQuery.error,
      connectionState,
      realtimeStatus: realtimeEnabled ? realtimeStatus : 'idle',
      toastNotification,
      dismissToast: () => setToastNotification(null),
      soundEnabled,
      setSoundEnabled: (enabled) => {
        setSoundEnabled(enabled)
        try {
          window.localStorage.setItem('yuvatha.notificationSound', String(enabled))
        } catch (error) {
          console.warn('Unable to save notification sound preference.', error)
        }
      },
    }),
    [
      connectionState,
      realtimeEnabled,
      realtimeStatus,
      previewQuery.data,
      previewQuery.error,
      previewQuery.isLoading,
      soundEnabled,
      toastNotification,
    ],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications() {
  const context = useContext(NotificationsContext)
  if (context) return context
  return {
    notifications: [],
    unreadCount: 0,
    previewLoading: false,
    previewError: null,
    connectionState: 'signedOut',
    realtimeStatus: 'idle',
    toastNotification: null,
    dismissToast: () => {},
    soundEnabled: false,
    setSoundEnabled: () => {},
  }
}
