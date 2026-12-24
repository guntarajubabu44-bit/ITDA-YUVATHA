import { CheckCircle2, CircleAlert } from 'lucide-react'
import { useNextTranslation } from '../i18n'

// Turns one unmet or unknown rule from evaluateSchemeEligibility into a plain sentence.
export function describeMissing(t, item) {
  if (item.met === null) return t(`missing.unknown.${item.key}`)
  const allowed = (item.allowed || []).join(', ')
  if (item.key === 'age') {
    if (item.min != null && item.max != null) return t('missing.age', item)
    if (item.min != null) return t('missing.ageMin', item)
    return t('missing.ageMax', item)
  }
  return t(`missing.${item.key}`, { allowed })
}

export function MatchMeter({ percent, eligible }) {
  const { t } = useNextTranslation()
  const tone = eligible ? 'bg-forest-600' : percent >= 50 ? 'bg-turmeric-500' : 'bg-terracotta-600'
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-2 text-sm font-semibold">
        <span className={eligible ? 'text-forest-800 dark:text-forest-200' : 'text-text-primary'}>
          {eligible
            ? t('landing.finder.results.eligible')
            : t('landing.finder.results.match', { percent })}
        </span>
        {eligible && (
          <span className="text-text-secondary">
            {t('landing.finder.results.match', { percent })}
          </span>
        )}
      </div>
      <div
        aria-label={t('landing.finder.results.match', { percent })}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={percent}
        className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
        role="progressbar"
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export function MissingList({ missing }) {
  const { t } = useNextTranslation()
  if (!missing?.length) {
    return null
  }
  return (
    <div>
      <p className="text-sm font-semibold text-text-primary">
        {t('landing.finder.results.missingTitle')}
      </p>
      <ul className="mt-1 grid gap-1">
        {missing.map((item) => (
          <li className="flex items-start gap-2 text-sm text-text-secondary" key={item.key}>
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-700 dark:text-terracotta-300"
            />
            {describeMissing(t, item)}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function EligibleNote({ children }) {
  return (
    <p className="flex items-start gap-2 text-sm font-medium text-forest-800 dark:text-forest-200">
      <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      {children}
    </p>
  )
}
