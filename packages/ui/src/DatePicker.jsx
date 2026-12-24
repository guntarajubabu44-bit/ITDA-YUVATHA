import { useId } from 'react'

export function DatePicker({ id, label, hint, error, className = '', ...props }) {
  const generatedId = useId()
  const inputId = id || generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined

  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-semibold text-text-primary" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        type="date"
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        aria-invalid={error ? true : undefined}
        className={`min-h-touch rounded-control border border-border-strong bg-surface px-3 py-2 text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${className}`.trim()}
        {...props}
      />
      {hint && (
        <p className="text-sm text-text-secondary" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="text-sm font-medium text-danger" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
