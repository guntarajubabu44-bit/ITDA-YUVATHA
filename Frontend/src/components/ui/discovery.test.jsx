import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import '../../i18n'
import { BottomSheet, EligibilityChip } from './index'

function SheetFixture() {
  const [open, setOpen] = useState(false)
  return <><button type="button" onClick={() => setOpen(true)}>Open filters</button><BottomSheet open={open} onClose={() => setOpen(false)} title="Filters"><button type="button">First filter</button></BottomSheet></>
}

describe('discovery component states', () => {
  it('renders all server eligibility verdict labels with visible state text', () => {
    render(<div><EligibilityChip variant="eligible" /><EligibilityChip variant="partial" /><EligibilityChip variant="not-eligible" /></div>)
    expect(screen.getByText('Eligible')).toBeInTheDocument()
    expect(screen.getByText('Review eligibility')).toBeInTheDocument()
    expect(screen.getByText('Not eligible')).toBeInTheDocument()
  })

  it('supports Escape close and restores focus to the filter opener', () => {
    render(<SheetFixture />)
    const opener = screen.getByRole('button', { name: 'Open filters' })
    opener.focus()
    fireEvent.click(opener)
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Filters' })).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })
})
