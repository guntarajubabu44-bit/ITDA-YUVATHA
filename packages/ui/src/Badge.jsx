const variants = {
  neutral: 'bg-surface-muted text-text-secondary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  info: 'bg-info/10 text-info',
}

/** A short, non-interactive label such as "Verified" or "New". */
export function Badge({ variant = 'neutral', className = '', ...props }) {
  return (
    <span
      className={`inline-flex min-h-6 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${variants[variant] || variants.neutral} ${className}`.trim()}
      {...props}
    />
  )
}
