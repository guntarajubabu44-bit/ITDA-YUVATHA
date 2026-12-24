import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderWithProviders'
import SchemeEditor, { validBannerFile } from './SchemeEditor'

describe('SchemeEditor', () => {
  it('accepts a PNG selected by filename when the browser reports no MIME type', () => {
    expect(validBannerFile({ name: 'Yuvatha AP Tribal Youth Opportunities.png', type: '' })).toBe(true)
    expect(validBannerFile({ name: 'banner.pdf', type: 'application/pdf' })).toBe(false)
  })

  it('saves the new scheme metadata with a draft payload for an ITDA admin', () => {
    const onSave = vi.fn()
    renderWithProviders(
      <SchemeEditor
        scope="itda"
        mandals={[{ id: 'm1', name: 'Mandal One' }]}
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    )

    fireEvent.change(screen.getByLabelText('Scheme name'), { target: { value: 'Youth training' } })
    fireEvent.change(screen.getByLabelText('Department'), { target: { value: 'Tribal Welfare' } })
    fireEvent.change(screen.getByLabelText('Scheme category'), { target: { value: 'training' } })
    fireEvent.change(screen.getByLabelText('Application start date'), {
      target: { value: '2027-01-01' },
    })
    fireEvent.change(screen.getByLabelText('Application last date'), {
      target: { value: '2027-06-30' },
    })
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Skills support for local youth.' },
    })
    fireEvent.change(screen.getByLabelText('Benefits'), {
      target: { value: 'Training fees and transport.' },
    })
    fireEvent.change(screen.getByLabelText('Available seats (optional)'), {
      target: { value: '40' },
    })
    fireEvent.change(screen.getByLabelText('Target mandal (optional)'), {
      target: { value: 'm1' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }))

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'training',
        schemeType: 'itda',
        targetMandalId: 'm1',
        availableSeats: 40,
        status: 'draft',
      }),
      null,
    )
  })
})
