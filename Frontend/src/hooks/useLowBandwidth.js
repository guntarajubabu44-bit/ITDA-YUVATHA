import { useEffect, useState } from 'react'

const storageKey = 'yuvatha-low-bandwidth'

export default function useLowBandwidth() {
  const [enabled, setEnabled] = useState(() => window.localStorage.getItem(storageKey) === 'true')

  useEffect(() => {
    document.documentElement.dataset.lowBandwidth = String(enabled)
    window.localStorage.setItem(storageKey, String(enabled))
  }, [enabled])

  return { enabled, setEnabled }
}
