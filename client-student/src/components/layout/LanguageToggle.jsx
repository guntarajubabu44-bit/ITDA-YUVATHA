import { useTranslation } from 'react-i18next'

export default function LanguageToggle() {
  const { i18n, t } = useTranslation()
  const isTelugu = i18n.resolvedLanguage !== 'en'

  return (
    <div
      role="group"
      aria-label={t('nav.language')}
      className="inline-flex min-h-11 items-center rounded-full border border-forest-100 bg-white p-1"
    >
      <button
        type="button"
        onClick={() => i18n.changeLanguage('te')}
        aria-pressed={isTelugu}
        className={`min-h-9 rounded-full px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${isTelugu ? 'bg-forest-600 text-white' : 'text-muted hover:bg-forest-50'}`}
      >
        తెలుగు
      </button>
      <button
        type="button"
        onClick={() => i18n.changeLanguage('en')}
        aria-pressed={!isTelugu}
        className={`min-h-9 rounded-full px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${!isTelugu ? 'bg-forest-600 text-white' : 'text-muted hover:bg-forest-50'}`}
      >
        EN
      </button>
    </div>
  )
}
