/**
 * Placeholder lines while content loads. The bars are hidden from assistive technology;
 * `label` is announced once instead ("Loading…" by default).
 */
export function Skeleton({ lines = 1, label = 'Loading…', className = '' }) {
  return (
    <div className={`grid gap-3 ${className}`.trim()} role="status">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, index) => (
        <span
          aria-hidden="true"
          className={`block h-4 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none dark:bg-slate-700 ${index === lines - 1 ? 'w-2/3' : 'w-full'}`}
          key={index}
        />
      ))}
    </div>
  )
}
