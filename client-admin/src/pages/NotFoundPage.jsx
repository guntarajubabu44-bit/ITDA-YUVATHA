import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui'

export default function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <main className="container-page flex min-h-[65vh] flex-col items-center justify-center py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-forest-100 text-forest-700">
        <Compass className="h-8 w-8" aria-hidden="true" />
      </span>
      <p className="mt-5 text-sm font-bold uppercase tracking-widest text-saffron-700">404</p>
      <h1 className="mt-2 text-3xl font-extrabold text-ink">{t('errors.notFoundTitle')}</h1>
      <p className="mt-3 max-w-md leading-7 text-muted">{t('errors.notFoundBody')}</p>
      <Link to="/" className="mt-6">
        <Button>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('errors.goHome')}
        </Button>
      </Link>
    </main>
  )
}
