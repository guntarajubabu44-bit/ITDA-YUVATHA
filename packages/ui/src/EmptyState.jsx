import { patterns } from './patterns.js'

/**
 * Shown when a list or page has nothing to display yet. The line-art pattern is
 * decorative and hidden from assistive technology.
 */
export function EmptyState({
  heading,
  description,
  action,
  pattern = 'pathway',
  headingLevel = 2,
  className = '',
}) {
  const Heading = `h${Math.min(6, Math.max(1, headingLevel))}`

  return (
    <section
      className={`relative isolate overflow-hidden rounded-panel border border-border bg-surface-muted px-6 py-10 text-center ${className}`.trim()}
    >
      <img
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 w-full object-cover"
        src={patterns[pattern] || patterns.pathway}
        style={{ opacity: 'var(--pathway-pattern-opacity, 1)' }}
      />
      <div className="mx-auto mt-12 max-w-xl">
        <Heading className="font-heading text-2xl font-bold text-text-primary">{heading}</Heading>
        {description && <p className="mt-2 text-text-secondary">{description}</p>}
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </section>
  )
}
