import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import LanguageToggle from './LanguageToggle'

export default function AdminSignOutButton({ onClick, tone = 'light' }) {
  const { t } = useTranslation()
  const colors =
    tone === 'dark'
      ? 'text-white hover:bg-white/10 focus-visible:ring-white'
      : 'text-forest-900 hover:bg-forest-50 focus-visible:ring-forest-700'

  return (
    <div className="flex items-center justify-end gap-2">
      <LanguageToggle />
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 ${colors}`}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {t('nav.signOut')}
      </button>
    </div>
  )
}
