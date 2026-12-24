import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Table } from '../src/Table.jsx'

const columns = [{ key: 'name', header: 'Student', sortable: true }]
const rows = Array.from({ length: 10 }, (_, index) => ({
  id: `row-${index}`,
  name: `Student ${index}`,
}))

describe('Table', () => {
  it('virtualizes rows while exposing the complete row count', () => {
    const { container } = render(
      <Table
        columns={columns}
        height={96}
        label="Student applications"
        overscan={0}
        rowHeight={24}
        rows={rows}
        virtualized
      />,
    )

    expect(screen.getByRole('table', { name: 'Student applications' })).toHaveAttribute(
      'aria-rowcount',
      '11',
    )
    expect(screen.getByText('Student 0')).toBeInTheDocument()
    expect(screen.queryByText('Student 9')).not.toBeInTheDocument()

    fireEvent.scroll(container.firstChild, { target: { scrollTop: 120 } })

    expect(screen.getByText('Student 5')).toBeInTheDocument()
    expect(screen.queryByText('Student 0')).not.toBeInTheDocument()
  })

  it('sorts rows in reverse order when activating a sortable header again', () => {
    render(
      <Table
        columns={columns}
        label="Student applications"
        rows={[
          { id: 'one', name: 'Asha' },
          { id: 'two', name: 'Balu' },
        ]}
      />,
    )
    const header = screen.getByRole('button', { name: 'Student' })

    fireEvent.click(header)
    fireEvent.click(header)

    const dataRows = screen.getAllByRole('row').slice(1)
    expect(within(dataRows[0]).getByText('Balu')).toBeInTheDocument()
  })
})
