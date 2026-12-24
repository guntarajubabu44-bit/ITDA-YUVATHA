import { useEffect, useRef, useState } from 'react'
import { REALTIME_EVENTS, reconnectDelay } from '@yuvatha/shared/realtime'

const knownEvents = new Set(Object.values(REALTIME_EVENTS))

function browserOnline() {
  return typeof navigator === 'undefined' || navigator.onLine !== false
}

/**
 * One Socket.IO connection for the signed-in user, shared by every real-time feature of an app.
 *
 * sessionKey (for example the user id) reconnects when the signed-in account changes.
 *
 * status: 'idle' (no URL or signed out), 'connecting', 'connected', 'reconnecting', 'offline'.
 *
 * - getToken() is read on every (re)connect, so a refreshed access token is always used.
 * - Socket.IO retries dropped connections itself with jittered backoff (1 s up to 30 s). When the
 *   server refuses or ends the session (expired token), it does not retry, so this hook does,
 *   with the same backoff, after calling onAuthError() so the app can refresh its token.
 * - onReconnect() runs after a reconnect: events sent while offline were missed, so refetch.
 * - onEvent(name, payload) receives only the events in REALTIME_EVENTS.
 */
export function useRealtimeSocket({
  url,
  enabled = true,
  sessionKey,
  getToken,
  onEvent,
  onReconnect,
  onAuthError,
  loadClient = () => import('socket.io-client'),
}) {
  const [status, setStatus] = useState('idle')
  const handlers = useRef({ getToken, onEvent, onReconnect, onAuthError, loadClient })
  handlers.current = { getToken, onEvent, onReconnect, onAuthError, loadClient }

  useEffect(() => {
    if (!enabled || !url) {
      setStatus('idle')
      return undefined
    }
    let socket
    let active = true
    let attempt = 0
    let retryTimer
    let hasConnected = false

    const retryLater = () => {
      if (!active || retryTimer) return
      setStatus(browserOnline() ? 'reconnecting' : 'offline')
      retryTimer = window.setTimeout(async () => {
        retryTimer = undefined
        if (!active) return
        try {
          await handlers.current.onAuthError?.()
        } catch {
          // The token refresh failed; the next attempt is refused and retried again.
        }
        if (active && socket && !socket.connected) socket.connect()
      }, reconnectDelay(attempt))
      attempt += 1
    }

    const handleOnline = () => {
      if (!socket || socket.connected) return
      window.clearTimeout(retryTimer)
      retryTimer = undefined
      setStatus('reconnecting')
      socket.connect()
    }
    const handleOffline = () => {
      if (!socket?.connected) setStatus('offline')
    }

    setStatus(browserOnline() ? 'connecting' : 'offline')
    handlers.current
      .loadClient()
      .then(({ io }) => {
        if (!active) return
        socket = io(url, {
          auth: (callback) => callback({ token: handlers.current.getToken?.() || '' }),
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 30_000,
          randomizationFactor: 0.5,
        })
        socket.on('connect', () => {
          attempt = 0
          setStatus('connected')
          if (hasConnected) handlers.current.onReconnect?.()
          hasConnected = true
        })
        socket.on('disconnect', (reason) => {
          if (!active || reason === 'io client disconnect') return
          // The server ended the session (for example the token expired): reconnect ourselves.
          if (reason === 'io server disconnect') retryLater()
          else setStatus(browserOnline() ? 'reconnecting' : 'offline')
        })
        socket.on('connect_error', () => {
          // socket.active is false when the server refused the token: Socket.IO will not retry.
          if (!socket.active) retryLater()
          else setStatus(browserOnline() ? 'reconnecting' : 'offline')
        })
        socket.onAny((event, payload) => {
          if (knownEvents.has(event)) handlers.current.onEvent?.(event, payload)
        })
      })
      .catch(() => {
        if (active) setStatus('offline')
      })

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      active = false
      window.clearTimeout(retryTimer)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      socket?.disconnect()
    }
  }, [enabled, sessionKey, url])

  return { status }
}
