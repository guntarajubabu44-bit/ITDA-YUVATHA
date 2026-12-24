import { useMemo, useState } from 'react'

function compareValues(left, right) {
  if (typeof left === 'number' && typeof right === 'number') return left - right
  return String(left ?? '').localeCompare(String(right ?? ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  })
}

/**
 * Data table with sortable columns and a sticky header.
 * - `sortable: true` on a column makes its header a button; `aria-sort` reports the order.
 * - `maxHeight` scrolls the body under the sticky header.
 * - `virtualized` renders only the rows in view (fixed `rowHeight`), for long lists.
 */
export function Table({
  columns,
  rows,
  label,
  maxHeight,
  emptyLabel = 'No rows to show.',
  virtualized = false,
  height = 360,
  rowHeight = 48,
  overscan = 4,
}) {
  const [sort, setSort] = useState({ key: '', direction: 'ascending' })
  const [scrollTop, setScrollTop] = useState(0)
  const sortedRows = useMemo(() => {
    if (!sort.key) return rows
    const column = columns.find((item) => item.key === sort.key)
    if (!column) return rows
    return [...rows].sort((a, b) => {
      const result = compareValues(a[sort.key], b[sort.key])
      return sort.direction === 'ascending' ? result : -result
    })
  }, [columns, rows, sort])
  const visibleCount = Math.ceil(height / rowHeight)
  const startIndex = virtualized ? Math.max(0, Math.floor(scrollTop / rowHeight) - overscan) : 0
  const endIndex = virtualized
    ? Math.min(sortedRows.length, startIndex + visibleCount + overscan * 2)
    : sortedRows.length
  const visibleRows = sortedRows.slice(startIndex, endIndex)
  const topSpace = virtualized ? startIndex * rowHeight : 0
  const bottomSpace = virtualized ? (sortedRows.length - endIndex) * rowHeight : 0

  function toggleSort(column) {
    if (!column.sortable) return
    setSort((current) => ({
      key: column.key,
      direction:
        current.key === column.key && current.direction === 'ascending'
          ? 'descending'
          : 'ascending',
    }))
  }

  function renderSpacer(pixels) {
    return pixels > 0 ? (
      <tr aria-hidden="true">
        <td colSpan={columns.length} style={{ height: pixels, padding: 0 }} />
      </tr>
    ) : null
  }

  // A scrolling region must be reachable by keyboard so its rows can be scrolled with arrow
  // keys (WCAG 2.1.1); it is named after the table.
  const scrollable = virtualized || Boolean(maxHeight)

  return (
    <div
      aria-label={scrollable ? label : undefined}
      className="overflow-auto rounded-card border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      role={scrollable ? 'region' : undefined}
      style={virtualized ? { height } : maxHeight ? { maxHeight } : undefined}
      tabIndex={scrollable ? 0 : undefined}
    >
      <table
        aria-label={label}
        aria-rowcount={sortedRows.length + 1}
        className="w-full border-separate border-spacing-0 text-left text-sm"
      >
        <thead className="sticky top-0 z-10 bg-surface-muted text-text-primary">
          <tr aria-rowindex={1}>
            {columns.map((column) => (
              <th
                aria-sort={
                  sort.key === column.key ? sort.direction : column.sortable ? 'none' : undefined
                }
                className="border-b border-border px-4 py-3 font-semibold"
                key={column.key}
                scope="col"
              >
                {column.sortable ? (
                  <button
                    className="min-h-touch text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    onClick={() => toggleSort(column)}
                    type="button"
                  >
                    {column.header}
                    <span aria-hidden="true">
                      {sort.key === column.key
                        ? sort.direction === 'ascending'
                          ? ' ▲'
                          : ' ▼'
                        : ''}
                    </span>
                  </button>
                ) : (
                  column.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {renderSpacer(topSpace)}
          {visibleRows.map((row, index) => (
            <tr
              aria-rowindex={startIndex + index + 2}
              className="border-b border-border last:border-0"
              key={row.id || row.key || startIndex + index}
              style={virtualized ? { height: rowHeight } : undefined}
            >
              {columns.map((column) => (
                <td className="border-b border-border px-4 py-3 text-text-primary" key={column.key}>
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
          {renderSpacer(bottomSpace)}
          {sortedRows.length === 0 && (
            <tr>
              <td className="px-4 py-6 text-center text-text-secondary" colSpan={columns.length}>
                {emptyLabel}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
