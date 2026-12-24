/**
 * Progress through a multi-step form. Completed and current steps are buttons so people
 * can go back; later steps stay disabled until reached.
 */
export function Stepper({
  steps,
  currentStep = 0,
  onStepChange,
  label = 'Progress',
  completedLabel = 'completed',
}) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap gap-3">
        {steps.map((step, index) => {
          const current = index === currentStep
          const completed = index < currentStep
          const tone = current
            ? 'bg-accent text-on-accent'
            : completed
              ? 'border border-success/40 bg-success/10 text-success'
              : 'border border-border bg-surface-muted text-text-secondary'
          return (
            <li key={step.id || step.label}>
              <button
                aria-current={current ? 'step' : undefined}
                className={`flex min-h-touch items-center gap-2 rounded-control px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed ${tone}`}
                disabled={index > currentStep}
                onClick={() => onStepChange?.(index)}
                type="button"
              >
                <span aria-hidden="true">{completed ? '✓' : index + 1}</span>
                {step.label}
                {completed && <span className="sr-only">({completedLabel})</span>}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
