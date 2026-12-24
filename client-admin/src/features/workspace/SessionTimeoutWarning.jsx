import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Dialog } from '@yuvatha/ui'

const activityEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart']
const activityKey = 'yuvatha-admin-last-activity'
const minute = 60_000

// The server ends an administrator session after ADMIN_SESSION_TIMEOUT_MINUTES (30 by default)
// without an authenticated request. The client mirrors that clock from the person's own input,
// warns before it runs out and signs out cleanly instead of failing the next request.
export function sessionTimeoutMs() {
  const minutes = Number(import.meta.env.VITE_ADMIN_SESSION_TIMEOUT_MINUTES || 30)
  return (Number.isFinite(minutes) && minutes > 0 ? minutes : 30) * minute
}

function formatRemaining(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function SessionTimeoutWarning({
  timeoutMs = sessionTimeoutMs(),
  warningMs = Math.min(2 * minute, timeoutMs / 2),
  onStay,
  onExpire,
}) {
  const { t } = useTranslation()
  const stayRef = useRef(null)
  const lastActivity = useRef(Date.now())
  const warningOpen = useRef(false)
  const expired = useRef(false)
  const callbacks = useRef({ onStay, onExpire })
  callbacks.current = { onStay, onExpire }
  const [remaining, setRemaining] = useState(timeoutMs)
  const [staying, setStaying] = useState(false)
  const open = remaining <= warningMs

  useEffect(() => {
    warningOpen.current = open
  }, [open])

  useEffect(() => {
    let lastShared = 0
    function markActive() {
      // Once the warning is showing, only the explicit "Stay signed in" choice extends the session.
      if (warningOpen.current) return
      const now = Date.now()
      lastActivity.current = now
      if (now - lastShared > 5000) {
        lastShared = now
        try {
          window.localStorage.setItem(activityKey, String(now))
        } catch {
          // Other tabs simply won't hear about this activity.
        }
      }
    }
    function syncFromOtherTab(event) {
      if (event.key !== activityKey || !event.newValue) return
      const value = Number(event.newValue)
      if (Number.isFinite(value) && value > lastActivity.current) lastActivity.current = value
    }
    activityEvents.forEach((name) =>
      window.addEventListener(name, markActive, { passive: true, capture: true }),
    )
    window.addEventListener('storage', syncFromOtherTab)
    return () => {
      activityEvents.forEach((name) =>
        window.removeEventListener(name, markActive, { capture: true }),
      )
      window.removeEventListener('storage', syncFromOtherTab)
    }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const left = timeoutMs - (Date.now() - lastActivity.current)
      setRemaining(left)
      if (left <= 0 && !expired.current) {
        expired.current = true
        callbacks.current.onExpire?.()
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [timeoutMs])

  async function stay() {
    setStaying(true)
    try {
      await callbacks.current.onStay?.()
      lastActivity.current = Date.now()
      setRemaining(timeoutMs)
    } catch {
      expired.current = true
      callbacks.current.onExpire?.()
    } finally {
      setStaying(false)
    }
  }

  return (
    <Dialog
      initialFocusRef={stayRef}
      onClose={stay}
      open={open && remaining > 0}
      title={t('workspace.sessionTitle')}
      closeLabel={t('workspace.sessionStay')}
    >
      <p className="text-sm text-text-secondary">
        {t('workspace.sessionBody', { time: formatRemaining(remaining) })}
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => callbacks.current.onExpire?.()}>
          {t('workspace.sessionSignOut')}
        </Button>
        {/* A native button so the dialog can focus it first: the shared Button does not forward refs. */}
        <button
          ref={stayRef}
          className="min-h-touch rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60"
          disabled={staying}
          onClick={stay}
          type="button"
        >
          {t('workspace.sessionStay')}
        </button>
      </div>
    </Dialog>
  )
}
