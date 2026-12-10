import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, Leaf, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card } from '../components/ui'

export default function AuthPage() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const isRegister = pathname === '/register'
  return (
    <main className="container-page flex min-h-[65vh] items-center justify-center py-12">
      <Card className="w-full max-w-lg p-7 sm:p-10">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700"><Leaf className="h-6 w-6" aria-hidden="true" /></span>
        <h1 className="mt-5 text-2xl font-extrabold text-ink">{t(isRegister ? 'auth.registerTitle' : 'auth.loginTitle')}</h1>
        <p className="mt-3 leading-7 text-muted">{t('auth.comingSoon')}</p>
        <div className="mt-6 flex items-start gap-3 rounded-2xl bg-forest-50 p-4 text-sm leading-6 text-forest-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-forest-700" aria-hidden="true" />
          <span>{t('auth.restrictedBody')}</span>
        </div>
        <Link to="/" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('auth.backHome')}
        </Link>
      </Card>
    </main>
  )
}
