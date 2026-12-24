const variants = {
  success: 'border-success bg-success/10',
  warning: 'border-warning bg-warning/10',
  error: 'border-danger bg-danger/10',
  info: 'border-info bg-info/10',
}

/**
 * A short message about the result of an action. Errors use role="alert" (announced
 * immediately); other variants use role="status". Pass `onDismiss` to show a close button.
 * Toasts do not disappear on their own, so people have time to read them.
 */
export function Toast({
  title,
  children,
  variant = 'info',
  onDismiss,
  dismissLabel = 'Dismiss notification',
  className = '',
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-control border-l-4 bg-surface-raised p-4 text-text-primary shadow-soft ${variants[variant] || variants.info} ${className}`.trim()}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="mt-1 text-sm">{children}</div>}
      </div>
      {onDismiss && (
        <button
          aria-label={dismissLabel}
          className="-m-2 min-h-touch min-w-touch rounded-lg text-xl text-text-secondary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          onClick={onDismiss}
          type="button"
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  )
}
