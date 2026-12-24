import { patterns } from './patterns.js'

/**
 * Page title band with an optional decorative line-art pattern along its edge.
 * One of the two places the pattern set is used (the other is EmptyState).
 */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  pattern = 'pathway',
  headingLevel = 1,
  className = '',
}) {
  const Heading = `h${Math.min(6, Math.max(1, headingLevel))}`

  return (
    <header
      className={`relative isolate overflow-hidden rounded-panel border border-border bg-surface-muted px-6 py-8 ${className}`.trim()}
    >
      {pattern && (
        <img
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-1/2 max-w-md object-cover object-right"
          src={patterns[pattern] || patterns.pathway}
          style={{ opacity: 'var(--pathway-pattern-opacity, 1)' }}
        />
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          {eyebrow && <p className="text-sm font-semibold text-accent">{eyebrow}</p>}
          <Heading className="font-heading text-3xl font-bold text-text-primary">{title}</Heading>
          {description && <p className="mt-2 text-text-secondary">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  )
}
