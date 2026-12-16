import { useEffect, useState } from 'react'

export function defaultReportRange(now = new Date()) {
  const to = now.toISOString().slice(0, 10)
  const fromDate = new Date(`${to}T00:00:00.000Z`)
  fromDate.setUTCFullYear(fromDate.getUTCFullYear() - 1)
  return { from: fromDate.toISOString().slice(0, 10), to }
}

export default function ReportFilters({ value, onApply, disabled = false }) {
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState('')

  useEffect(() => setDraft(value), [value])

  const update = (key, nextValue) => {
    setDraft((current) => ({ ...current, [key]: nextValue }))
    setError('')
  }

  const submit = (event) => {
    event.preventDefault()
    if (draft.from > draft.to) {
      setError('Start date must be on or before end date.')
      return
    }
    onApply(draft)
  }

  const reset = () => {
    const range = defaultReportRange()
    setDraft(range)
    setError('')
    onApply(range)
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end"
    >
      <div className="flex-1">
        <label htmlFor="report-from" className="mb-1.5 block text-sm font-semibold text-slate-800">
          From
        </label>
        <input
          id="report-from"
          type="date"
          required
          value={draft.from}
          onChange={(event) => update('from', event.target.value)}
          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20"
        />
      </div>
      <div className="flex-1">
        <label htmlFor="report-to" className="mb-1.5 block text-sm font-semibold text-slate-800">
          To
        </label>
        <input
          id="report-to"
          type="date"
          required
          value={draft.to}
          onChange={(event) => update('to', event.target.value)}
          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20"
        />
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={disabled}
          className="min-h-11 rounded-xl bg-forest-800 px-4 text-sm font-bold text-white hover:bg-forest-900 disabled:opacity-50"
        >
          Apply
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={reset}
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          Reset
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700 sm:basis-full">
          {error}
        </p>
      )}
    </form>
  )
}
