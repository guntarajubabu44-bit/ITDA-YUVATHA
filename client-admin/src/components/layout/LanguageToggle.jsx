import { useTranslation } from 'react-i18next'

export default function LanguageToggle() {
  const { i18n, t } = useTranslation()
  const isTelugu = i18n.resolvedLanguage !== 'en'

  return (
    <div
      className="inline-flex min-h-10 items-center rounded-full border border-slate-200 bg-white p-1"
      role="group"
      aria-label={t('nav.language')}
    >
      <button
        type="button"
        onClick={() => i18n.changeLanguage('te')}
        aria-pressed={isTelugu}
        className={`min-h-8 rounded-full px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${isTelugu ? 'bg-forest-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
      >
        తెలుగు
      </button>
      <button
        type="button"
        onClick={() => i18n.changeLanguage('en')}
        aria-pressed={!isTelugu}
        className={`min-h-8 rounded-full px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${!isTelugu ? 'bg-forest-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
      >
        English
      </button>
    </div>
  )
}
