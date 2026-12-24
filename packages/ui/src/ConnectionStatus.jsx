const tones = {
  connected: 'bg-success',
  connecting: 'bg-warning',
  reconnecting: 'bg-warning',
  offline: 'bg-danger',
  idle: 'bg-text-secondary',
}

/**
 * Shows whether live updates are flowing. `labels` maps each status to translated text, for
 * example { connected: 'Live', reconnecting: 'Reconnecting…' }. The colour is never the only
 * cue: the label is always shown, and changes are announced politely.
 */
export function ConnectionStatus({ status = 'idle', labels = {}, className = '' }) {
  const label = labels[status] || labels.idle || status
  return (
    <span
      role="status"
      aria-live="polite"
      data-status={status}
      className={`inline-flex min-h-6 items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold text-text-secondary ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${tones[status] || tones.idle} ${status === 'connecting' || status === 'reconnecting' ? 'motion-safe:animate-pulse' : ''}`.trim()}
      />
      {label}
    </span>
  )
}
