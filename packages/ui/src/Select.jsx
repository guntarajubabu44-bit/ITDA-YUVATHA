import { useId } from 'react'

export function Select({
  id,
  label,
  options = [],
  hint,
  error,
  className = '',
  children,
  ...props
}) {
  const generatedId = useId()
  const selectId = id || generatedId
  const hintId = hint ? `${selectId}-hint` : undefined
  const errorId = error ? `${selectId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-semibold text-text-primary" htmlFor={selectId}>
        {label}
      </label>
      <select
        id={selectId}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={`min-h-touch w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${className}`.trim()}
        {...props}
      >
        {children ||
          options.map((option) => (
            <option
              disabled={option.disabled}
              key={option.value}
              lang={option.lang}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
      </select>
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
