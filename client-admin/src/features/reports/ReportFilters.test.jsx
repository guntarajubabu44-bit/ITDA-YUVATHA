import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ReportFilters from './ReportFilters'

describe('ReportFilters', () => {
  it('applies the selected date range', () => {
    const onApply = vi.fn()
    render(<ReportFilters value={{ from: '2026-01-01', to: '2026-12-01' }} onApply={onApply} />)

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-02-01' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

    expect(onApply).toHaveBeenCalledWith({ from: '2026-02-01', to: '2026-12-01' })
  })

  it('does not apply an inverted date range', () => {
    const onApply = vi.fn()
    render(<ReportFilters value={{ from: '2026-06-01', to: '2026-06-30' }} onApply={onApply} />)

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-07-01' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

    expect(onApply).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Start date must be on or before end date.')
  })
})
