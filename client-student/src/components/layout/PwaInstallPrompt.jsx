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

  return (
    <aside aria-label={t('pwa.installTitle')} className="border-b border-forest-100 bg-forest-50">
      <div className="container-page flex flex-wrap items-center justify-between gap-3 py-3">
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
