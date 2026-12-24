import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/renderWithProviders'
import ItdaAdminSchemesPage from './ItdaAdminSchemesPage'
import { fetchItdaMandals, fetchManagedItdaSchemes, submitManagedItdaScheme } from './api'

vi.mock('./api', () => ({
  createManagedItdaScheme: vi.fn(),
  deleteManagedItdaScheme: vi.fn(),
  fetchItdaMandals: vi.fn(),
  fetchManagedItdaSchemes: vi.fn(),
  publishManagedItdaScheme: vi.fn(),
  submitManagedItdaScheme: vi.fn(),
  updateManagedItdaScheme: vi.fn(),
  uploadManagedItdaSchemeBanner: vi.fn(),
}))

describe('ITDA scheme submission', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchItdaMandals.mockResolvedValue([])
    fetchManagedItdaSchemes.mockResolvedValue([
      {
        _id: 'scheme-v2',
        title: 'skill develop',
        version: 2,
        status: 'draft',
        category: 'training',
        availableSeats: 500,
      },
    ])
    submitManagedItdaScheme.mockResolvedValue({ status: 'pending_approval' })
  })

  it('submits the selected draft to the State approval queue', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ItdaAdminSchemesPage />)

    await user.click(await screen.findByRole('button', {
      name: 'Submit skill develop version 2 for approval',
    }))

    await waitFor(() => expect(submitManagedItdaScheme.mock.calls[0]?.[0]).toBe('scheme-v2'))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Scheme submitted to the State approval queue.',
    )
  })
})
