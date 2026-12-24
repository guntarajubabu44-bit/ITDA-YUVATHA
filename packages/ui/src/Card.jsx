/** A raised surface for grouping related content. Renders a div unless `as` is given. */
export function Card({ as: Component = 'div', className = '', ...props }) {
  return (
    <Component
      className={`rounded-card border border-border bg-surface-raised p-5 text-text-primary shadow-card ${className}`.trim()}
      {...props}
    />
  )
}
