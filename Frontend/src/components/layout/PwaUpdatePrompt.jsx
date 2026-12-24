import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui'

export default function PwaUpdatePrompt() {
  const { t } = useTranslation()
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (registration) window.setInterval(() => registration.update(), 60 * 60 * 1000)
    },
  })
  if (!needRefresh) return null
  return <aside role="status" className="border-b border-warning/40 bg-warning/10">
    <div className="container-page flex flex-wrap items-center justify-between gap-3 py-3">
      <p className="text-sm font-semibold text-ink">{t('pwa.updateAvailable', { defaultValue: 'A new version is ready.' })}</p>
      <Button size="sm" onClick={() => updateServiceWorker(true)}><RefreshCw className="h-4 w-4" aria-hidden="true" />{t('pwa.updateNow', { defaultValue: 'Update now' })}</Button>
    </div>
  </aside>
}
