const variants = {
  pending: { tone: 'border-warning/40 bg-warning/10 text-warning', icon: '◷' },
  approved: { tone: 'border-success/40 bg-success/10 text-success', icon: '✓' },
  rejected: { tone: 'border-danger/40 bg-danger/10 text-danger', icon: '✕' },
  neutral: { tone: 'border-border bg-surface-muted text-text-secondary', icon: '•' },
}

/**
 * Application status shown as text plus a shape, so meaning never relies on colour alone.
 * It is not a live region: announce status changes with a Toast instead, so long lists
 * of pills do not all speak at once.
 */
export function StatusPill({ status, label, variant = 'neutral', className = '' }) {
  const { tone, icon } = variants[variant] || variants.neutral

  return (
    <span
      className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tone} ${className}`.trim()}
    >
      <span aria-hidden="true">{icon}</span>
      {label || status}
    </span>
  )
}
