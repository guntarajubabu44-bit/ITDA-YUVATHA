import { Link } from 'react-router-dom'
import { Button, StatusPill } from '@yuvatha/ui'
import { useNextTranslation } from '../i18n'
import { pillVariant, statusTone } from '../lib/progress'

const linkStyles = {
  primary: 'bg-forest-700 text-white hover:bg-forest-800 focus-visible:ring-offset-2',
  secondary: 'border border-border bg-surface text-text-primary hover:bg-surface-muted',
}

export function LinkButton({ to, variant = 'primary', className = '', children, ...props }) {
  return (
    <Link
      className={`inline-flex min-h-touch items-center justify-center gap-2 rounded-xl px-4 py-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${linkStyles[variant]} ${className}`.trim()}
      to={to}
      {...props}
    >
      {children}
    </Link>
  )
}

export function PageHeader({ title, intro, children }) {
  return (
    <div className="mb-6 grid gap-2">
      {children}
      <h1 className="font-heading text-2xl font-extrabold text-text-primary sm:text-3xl">
        {title}
      </h1>
      {intro && <p className="text-text-secondary">{intro}</p>}
    </div>
  )
}

// An error box with a retry button. See errorMessage for which text is shown.
export function QueryError({ error, onRetry }) {
  const { t } = useNextTranslation()
  return (
    <div
      className="grid justify-items-start gap-3 rounded-2xl border border-danger/40 bg-danger/5 p-4"
      role="alert"
    >
      <p className="text-text-primary">{errorMessage(error, t)}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="secondary">
          {t('common.retry')}
        </Button>
      )}
    </div>
  )
}

export function StatusBadge({ status }) {
  const { t } = useNextTranslation()
  const known = t(`status.${status}.label`, { defaultValue: '' })
  return (
    <StatusPill
      label={known || t('status.unknown.label')}
      status={status}
      variant={pillVariant[statusTone(status)]}
    />
  )
}

// Rule: show the server's message for 4xx responses; use the generic message for network
// errors and 5xx. A 401 keeps the session-expired message set by the axios interceptor.
export function errorMessage(error, t) {
  const status = error?.response?.status
  const serverMessage = error?.response?.data?.message
  if (status === 401 && error.userMessage) return error.userMessage
  if (status >= 400 && status < 500 && typeof serverMessage === 'string' && serverMessage.trim()) {
    return serverMessage
  }
  return t('common.errorGeneric')
}
