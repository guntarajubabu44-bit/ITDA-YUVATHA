import { Link } from 'react-router-dom'
import { Leaf } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="border-t border-forest-100 bg-white pb-24 pt-10 lg:pb-10">
      <div className="container-page grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-600 text-saffron-300">
              <Leaf className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-extrabold">{t('app.name')}</span>
          </Link>
          <p className="mt-3 max-w-sm text-sm leading-6 text-muted">{t('layout.footerText')}</p>
        </div>
        <div>
          <h2 className="text-sm font-bold text-ink">{t('layout.quickLinks')}</h2>
          <div className="mt-3 grid gap-1 text-sm">
            <Link
              to="/schemes"
              className="inline-flex min-h-10 items-center text-muted hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('nav.schemes')}
            </Link>
            <Link
              to="/opportunities"
              className="inline-flex min-h-10 items-center text-muted hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('nav.opportunities')}
            </Link>
            <Link
              to="/trainings"
              className="inline-flex min-h-10 items-center text-muted hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('nav.trainings')}
            </Link>
            <Link
              to="/itdas"
              className="inline-flex min-h-10 items-center text-muted hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('nav.itdas')}
            </Link>
          </div>
        </div>
        <div>
          <h2 className="text-sm font-bold text-ink">{t('layout.dept')}</h2>
          <div className="mt-3 grid gap-1 text-sm">
            <Link
              to="/help"
              className="inline-flex min-h-10 items-center text-muted hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('layout.help')}
            </Link>
            <Link
              to="/contact"
              className="inline-flex min-h-10 items-center text-muted hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('layout.contact')}
            </Link>
            <Link
              to="/privacy"
              className="inline-flex min-h-10 items-center text-muted hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            >
              {t('layout.privacy')}
            </Link>
          </div>
        </div>
      </div>
      <div className="container-page mt-8 border-t border-slate-100 pt-5 text-xs text-muted">
        {t('layout.copyright', { year: new Date().getFullYear() })}
      </div>
    </footer>
  )
}
