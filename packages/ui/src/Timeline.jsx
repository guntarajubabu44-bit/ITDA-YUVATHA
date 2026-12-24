export function Timeline({ items = [], label = 'Activity history' }) {
  return (
    <ol aria-label={label} className="grid gap-0">
      {items.map((item, index) => (
        <li
          className="relative grid grid-cols-[1.25rem_1fr] gap-3 pb-6 last:pb-0"
          key={item.id || index}
        >
          <span
            aria-hidden="true"
            className="relative mt-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-forest-600 bg-surface"
          >
            {index === 0 && <span className="h-1.5 w-1.5 rounded-full bg-forest-600" />}
            {index < items.length - 1 && (
              <span className="absolute left-1/2 top-3 h-full w-px -translate-x-1/2 bg-border" />
            )}
          </span>
          <div className="min-w-0">
            <h3 className="font-semibold text-text-primary">{item.title}</h3>
            {item.description && (
              <p className="mt-1 text-sm text-text-secondary">{item.description}</p>
            )}
            {item.date && (
              <time className="mt-1 block text-xs text-text-secondary" dateTime={item.date}>
                {item.dateLabel || item.date}
              </time>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
