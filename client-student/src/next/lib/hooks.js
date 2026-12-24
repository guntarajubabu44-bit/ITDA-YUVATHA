import { useEffect, useRef, useState } from 'react'

export function useOnline() {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  )
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

// The browser can fire beforeinstallprompt before React mounts, so capture it as soon as this
// module loads and hand it to the hook later.
let deferredInstallEvent = null
const installListeners = new Set()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredInstallEvent = event
    installListeners.forEach((listener) => listener(event))
  })
  window.addEventListener('appinstalled', () => {
    deferredInstallEvent = null
    installListeners.forEach((listener) => listener(null))
  })
}

export function useInstallPrompt() {
  const [event, setEvent] = useState(deferredInstallEvent)
  useEffect(() => {
    installListeners.add(setEvent)
    return () => installListeners.delete(setEvent)
  }, [])
  const standalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true)
  return {
    canInstall: Boolean(event) && !standalone,
    install: async () => {
      if (!event) return 'unavailable'
      await event.prompt()
      const choice = await event.userChoice.catch(() => ({ outcome: 'dismissed' }))
      deferredInstallEvent = null
      setEvent(null)
      return choice.outcome
    },
  }
}

// Calls save(value) after the value has stopped changing for `delay` ms.
export function useDebouncedEffect(value, save, delay = 600, enabled = true) {
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => {
    if (!enabled) return undefined
    const timer = window.setTimeout(() => saveRef.current(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay, enabled])
}
