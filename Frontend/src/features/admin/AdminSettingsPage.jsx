import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Card } from '../../components/ui'
import { adminItdaLabel } from './utils'

export default function AdminSettingsPage() {
  const { i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const itdaName = adminItdaLabel(user, i18n.language)

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">YUVATHA AP · ITDA Administration</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Settings</h1>
        <p className="mt-2 text-muted">Manage your dashboard language and review your assigned ITDA.</p>
      </header>
      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-ink">Dashboard language</h2>
        <div className="flex flex-wrap gap-2">
          {[
            { value: 'te', label: 'తెలుగు' },
            { value: 'en', label: 'English' },
          ].map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={i18n.language === value}
              onClick={() => i18n.changeLanguage(value)}
              className={`min-h-11 rounded-xl px-4 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 ${i18n.language === value ? 'bg-forest-800 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">The selected language is saved in this browser.</p>
      </Card>
      <Card>
        <h2 className="text-lg font-bold text-ink">ITDA assignment</h2>
        <p className="mt-3 text-sm text-muted">Your dashboard data and administration access are scoped to:</p>
        <p className="mt-2 text-base font-semibold text-forest-900">{itdaName || 'ITDA assignment unavailable'}</p>
      </Card>
    </div>
  )
}
