import { LoaderCircle, X } from 'lucide-react'

export function PageHeading({ eyebrow = 'Super Admin', title, description, action }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest-700">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
          {title}
        </h1>
        {description && <p className="mt-2 max-w-3xl text-sm text-slate-600">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function Panel({ title, action, children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-base font-bold text-slate-900">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function LoadingState({ label = 'Loading data…' }) {
  return (
    <div
      className="flex min-h-40 items-center justify-center gap-3 text-sm text-slate-600"
      role="status"
    >
      <LoaderCircle className="h-5 w-5 animate-spin text-forest-700" aria-hidden="true" />
      {label}
    </div>
  )
}

export function EmptyState({ children = 'No records found.' }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-600">
      {children}
    </p>
  )
}

export function ErrorNotice({ error, onRetry }) {
  if (!error) return null
  return (
    <div
      role="alert"
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800"
    >
      <span>{error.userMessage || error.message || 'Unable to load data.'}</span>
      {onRetry && (
        <button type="button" className="font-bold underline" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}

export function Modal({ title, description, onClose, children, wide = false }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="super-modal-title"
        className={`max-h-[95vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl ${
          wide ? 'max-w-3xl' : 'max-w-xl'
        }`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="super-modal-title" className="text-xl font-bold text-slate-950">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
          </div>
          <button
            type="button"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

export const inputClass =
  'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20'

export const labelClass = 'mb-1.5 block text-sm font-semibold text-slate-800'

export function FormField({ label, error, children }) {
  return (
    <div>
      {label ? (
        <label className={labelClass}>
          {label}
          {children}
        </label>
      ) : (
        children
      )}
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}

export function Table({ headers, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[650px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            {headers.map((header) => (
              <th key={header} className="px-3 py-3 font-bold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}

export function TableCell({ children, className = '' }) {
  return <td className={`px-3 py-3 align-middle ${className}`}>{children}</td>
}
