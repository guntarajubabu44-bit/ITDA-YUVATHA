import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui'
import NotificationPreferencesPanel from '../notifications/NotificationPreferencesPanel'

export default function SettingsPage() {
  const { t } = useTranslation()

  return (
    <div className="container-page space-y-6 py-8 pb-28 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('portal.nav.settings')}
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t('portal.settingsDescription')}</p>
      </header>

      <NotificationPreferencesPanel />

      <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-bold text-ink">{t('portal.nav.profile')}</h2>
          <p className="mt-1 text-sm text-muted">{t('portal.profileSettingsDescription')}</p>
        </div>
        <Link
          to="/profile"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest-200 bg-white px-4 text-sm font-semibold text-forest-800 hover:border-forest-400 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2"
        >
          {t('portal.profileSettingsAction')}
        </Link>
      </Card>
    </div>
  )
}
