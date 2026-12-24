import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui'

export default function PwaInstallPrompt() {
  const { t } = useTranslation()
  const [installEvent, setInstallEvent] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const dismissed = window.sessionStorage.getItem('yuvatha-install-dismissed') === 'true'
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    if (dismissed || standalone) return undefined

    const handleInstallAvailable = (event) => {
      event.preventDefault()
      setInstallEvent(event)
    }
    const handleInstalled = () => setInstallEvent(null)
    window.addEventListener('beforeinstallprompt', handleInstallAvailable)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallAvailable)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  const dismiss = () => {
    window.sessionStorage.setItem('yuvatha-install-dismissed', 'true')
    setInstallEvent(null)
  }

  const install = async () => {
    if (!installEvent) return
    setError(false)
    try {
      await installEvent.prompt()
      await installEvent.userChoice
      setInstallEvent(null)
    } catch {
      setError(true)
    }
  }

  if (!installEvent) return null

  // Chrome fires beforeinstallprompt after the page has painted. A banner inserted above the
  // content pushed the whole page down (CLS 0.33 on first visits), so it floats instead:
  // above the mobile bottom navigation and the assistant button, bottom-left on desktop.
  return (
    <aside
      aria-label={t('pwa.installTitle')}
      className="fixed inset-x-3 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-40 rounded-2xl border border-forest-100 bg-forest-50 shadow-xl lg:bottom-6 lg:left-6 lg:right-auto lg:max-w-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="font-bold text-forest-900">{t('pwa.installTitle')}</p>
          <p className="text-sm text-muted">
            {error ? t('pwa.installFailed') : t('pwa.installDescription')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={install}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t('pwa.installNow')}
          </Button>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t('pwa.dismiss')}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  )
}
