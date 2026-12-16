import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/renderWithProviders'
import { checkEligibility } from './api'
import EligibilityChecker from './EligibilityChecker'

vi.mock('./api', () => ({
  checkEligibility: vi.fn(),
}))

describe('EligibilityChecker', () => {
  beforeEach(() => {
    vi.mocked(checkEligibility).mockResolvedValue({
      eligible: false,
      message: 'This profile does not meet the age requirement.',
      reasons: [{ key: 'age', min: 18, max: 30 }],
      isDemo: true,
    })
  })

  it('submits a question and displays the returned eligibility reasons', async () => {
    const user = userEvent.setup()
    renderWithProviders(<EligibilityChecker />)

    await user.type(
      screen.getByRole('textbox', { name: 'Ask an eligibility question' }),
      'Can I apply at age 17?',
    )
    await user.click(screen.getByRole('button', { name: 'Check eligibility' }))

    expect(await screen.findByText('Not eligible')).toBeInTheDocument()
    expect(screen.getByText('Applicants must be between 18 and 30 years old.')).toBeInTheDocument()
    expect(checkEligibility.mock.calls[0][0]).toEqual({ question: 'Can I apply at age 17?' })
  })
})
