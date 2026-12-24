import { StatusPill } from './StatusPill.jsx'
import { Table } from './Table.jsx'

const statuses = [
  ['Pending', 'pending'],
  ['Approved', 'approved'],
  ['Rejected', 'rejected'],
]
const names = [
  'Asha',
  'Balu',
  'Chinna',
  'Devi',
  'Eshwar',
  'Gowri',
  'Jaya',
  'Kiran',
  'Lakshmi',
  'Murali',
]
const itdas = ['Paderu', 'Rampachodavaram', 'Seethampeta', 'Parvathipuram', 'K.R. Puram']

function makeRows(count) {
  return Array.from({ length: count }, (_, index) => {
    const [status, variant] = statuses[index % statuses.length]
    return {
      id: `row-${index + 1}`,
      applicationNo: `YUV-2026-${String(index + 1).padStart(6, '0')}`,
      student: `${names[index % names.length]} ${index + 1}`,
      itda: itdas[index % itdas.length],
      status,
      variant,
    }
  })
}

const columns = [
  { key: 'applicationNo', header: 'Application ID', sortable: true },
  { key: 'student', header: 'Student name', sortable: true },
  { key: 'itda', header: 'ITDA', sortable: true },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => <StatusPill label={row.status} variant={row.variant} />,
  },
]

export default {
  title: 'Data/Table',
  component: Table,
  args: { columns, label: 'Forwarded applications', rows: makeRows(6) },
  parameters: {
    docs: {
      description: {
        component:
          'Sortable columns are header buttons (Enter or Space toggles ascending and descending) and report `aria-sort`. With `maxHeight` or `virtualized` the body scrolls under a sticky header and the scroll area is focusable, so arrow keys scroll it. `virtualized` renders only the rows in view; row count and indexes stay correct for screen readers.',
      },
    },
  },
}

export const Sortable = {}
export const StickyHeader = { args: { rows: makeRows(30), maxHeight: 320 } }
export const Virtualized = {
  args: { rows: makeRows(5000), virtualized: true, height: 400, label: 'All applications (5,000)' },
}
export const Empty = { args: { rows: [], emptyLabel: 'No applications match these filters.' } }
