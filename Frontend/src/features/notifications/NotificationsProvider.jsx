import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { USE_MOCK_API } from '../../services/runtimeConfig'
import { fetchNotifications } from './api'
import { listenForForegroundPush } from './push'
import { handleItdaApplicationChanged } from './applicationUpdates'

const NotificationsContext = createContext(null)

function mergeNotification(items, notification) {
  return [notification, ...items.filter((item) => item.id !== notification.id)].slice(0, 50)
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
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const accessToken = useAuthStore((state) => state.accessToken)
  const queryClient = useQueryClient()
  const previewKey = useMemo(() => ['notifications', 'preview', user?.id], [user?.id])
  const feedKey = useMemo(() => ['notifications', 'feed', user?.id], [user?.id])
  const [connectionState, setConnectionState] = useState('signedOut')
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

  useEffect(() => {
    if (!user) {
      setConnectionState('signedOut')
      setToastNotification(null)
      return undefined
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL
    if (USE_MOCK_API || !socketUrl) {
      setConnectionState('demo')
      return undefined
    }

    setConnectionState('connecting')
    let socket
    let active = true
    let stopForegroundPush = () => {}
    let foregroundGeneration = 0
    const addNotification = (payload) => {
      const notification = payload?.notification || payload
      if (!notification?.id) return
      queryClient.setQueryData(previewKey, (data) => {
        if (!data) return data
        const isNew = !notification.isRead && !(data.items || []).some((item) => item.id === notification.id)
        return {
          ...data,
          items: mergeNotification(data.items || [], notification),
          ...(isNew && Number.isFinite(data.unreadCount) ? { unreadCount: data.unreadCount + 1 } : {}),
        }
      })
      queryClient.setQueryData(feedKey, (data) => {
        if (!data) return data
        return { ...data, items: mergeNotification(data.items || [], notification) }
      })
      setToastNotification(notification)
      if (soundEnabled && document.documentElement.dataset.lowBandwidth !== 'true' && typeof window.AudioContext === 'function') {
        const audio = new window.AudioContext()
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        oscillator.frequency.value = 660
        gain.gain.value = 0.06
        oscillator.connect(gain)
        gain.connect(audio.destination)
        oscillator.start()
        oscillator.stop(audio.currentTime + 0.12)
        oscillator.onended = () => { void audio.close() }
      }
    }

    import('socket.io-client').then(({ io }) => {
      if (!active) return
      socket = io(socketUrl, {
        auth: { token: accessToken },
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 30_000,
        reconnectionAttempts: Infinity,
      })
      socket.on('connect', () => {
        setConnectionState('connected')
<<<<<<< Updated upstream
=======
        fetchNotifications({ page: 1, limit: 50 }).then((fresh) => {
          if (!active) return
          queryClient.setQueryData(previewKey, fresh)
          queryClient.setQueryData(feedKey, fresh)
        }).catch(() => {
          if (active) queryClient.invalidateQueries({ queryKey: ['notifications'] })
        })
>>>>>>> Stashed changes
      })
      socket.on('disconnect', () => setConnectionState('disconnected'))
      socket.on('connect_error', () => setConnectionState('disconnected'))
      socket.on('notification:new', addNotification)
<<<<<<< Updated upstream
      socket.on('application:changed', (payload) => {
        handleItdaApplicationChanged({
          user,
          payload,
          queryClient,
          setToastNotification,
          t,
        })
      })
      socket.on('admin:accounts:changed', () => {
        if (user.role === 'super_admin') {
          queryClient.invalidateQueries({ queryKey: ['super', 'admins'] })
          queryClient.invalidateQueries({ queryKey: ['super-admin', 'accounts'] })
        }
        if (user.role === 'state_admin') {
          queryClient.invalidateQueries({ queryKey: ['state', 'itda-admins'] })
        }
=======
      socket.on('notification:read-sync', (change) => {
        const sync = (data) => {
          if (!data) return data
          const ids = new Set(change.ids || [])
          return {
            ...data,
            items: (data.items || []).map((item) => change.all || ids.has(item.id) || item.id === change.id
              ? { ...item, isRead: change.isRead, readAt: change.readAt }
              : item),
            unreadCount: change.all && change.isRead ? 0 : data.unreadCount,
          }
        }
        queryClient.setQueryData(previewKey, sync)
        queryClient.setQueryData(feedKey, sync)
>>>>>>> Stashed changes
      })
    }).catch((error) => {
      if (!active) return
      console.warn('Unable to load real-time notifications.', error)
      setConnectionState('disconnected')
    })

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
      addNotification(notification || {
        id: data.id || payload.messageId,
        title: payload.notification?.title || data.title,
        body: payload.notification?.body || data.body,
        type: data.type || 'alert',
        createdAt: data.createdAt || new Date().toISOString(),
        opportunityId: data.opportunityId || null,
        isRead: false,
      })
    }
    const startForegroundPush = () => {
      const generation = ++foregroundGeneration
      return listenForForegroundPush(handleForegroundPush).then((unsubscribe) => {
        if (active && generation === foregroundGeneration) {
          stopForegroundPush()
          stopForegroundPush = unsubscribe
        } else {
          unsubscribe()
        }
      }).catch((error) => {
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
      socket?.disconnect()
    }
  }, [accessToken, feedKey, previewKey, queryClient, soundEnabled, t, user])

  const value = useMemo(() => ({
    notifications: previewQuery.data?.items || [],
    unreadCount: Number.isFinite(previewQuery.data?.unreadCount)
      ? previewQuery.data.unreadCount
      : (previewQuery.data?.items || []).filter((item) => !item.isRead).length,
    previewLoading: previewQuery.isLoading,
    previewError: previewQuery.error,
    connectionState,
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
  }), [connectionState, previewQuery.data, previewQuery.error, previewQuery.isLoading, soundEnabled, toastNotification])

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications() {
  const context = useContext(NotificationsContext)
  if (!context) throw new Error('useNotifications must be used within NotificationsProvider.')
  return context
}
