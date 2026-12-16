import { Gauge } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import useLowBandwidth from '../../hooks/useLowBandwidth'

export default function LowBandwidthToggle({ menu = false }) {
  const { t } = useTranslation()
  const { enabled, setEnabled } = useLowBandwidth()
  const label = enabled ? t('performance.disableLowBandwidth') : t('performance.enableLowBandwidth')

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={enabled}
      title={label}
      onClick={() => setEnabled((value) => !value)}
      className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${menu ? 'w-full justify-start' : ''}`}
    >
      <Gauge className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className={menu ? '' : 'sr-only xl:not-sr-only'}>{t('performance.lowBandwidth')}</span>
    </button>
  )
}
