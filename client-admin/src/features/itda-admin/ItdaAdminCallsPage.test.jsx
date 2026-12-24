import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/renderWithProviders'
import ItdaAdminCallsPage from './ItdaAdminCallsPage'
import { fetchItdaCallAvailability, fetchItdaCallLogs, setItdaCallAvailability } from './api'

vi.mock('./api', () => ({
  fetchItdaCallAvailability: vi.fn(),
  fetchItdaCallLogs: vi.fn(),
  setItdaCallAvailability: vi.fn(),
}))

describe('ITDA call routing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchItdaCallAvailability.mockResolvedValue({
      available: false,
      staff: [{ id: 'admin-1', name: 'Admin One', available: false, onCall: false }],
    })
    fetchItdaCallLogs.mockResolvedValue({
      items: [
        {
          id: 'call-1',
          direction: 'inbound',
          status: 'no-answer',
          route: 'backup',
          caller: '******3210',
          destination: '******5555',
          staffName: '',
          createdAt: '2026-12-24T12:00:00.000Z',
        },
      ],
    })
    setItdaCallAvailability.mockResolvedValue({ available: true })
  })

  it('lets an ITDA admin opt in to routed calls and shows call routing results', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ItdaAdminCallsPage />)

    await user.click(await screen.findByRole('button', { name: 'Set available' }))

    await waitFor(() => expect(setItdaCallAvailability.mock.calls[0]?.[0]).toBe(true))
    expect(await screen.findByText('No answer')).toBeVisible()
    expect(screen.getByText('Backup number')).toBeVisible()
    expect(screen.getByText('******3210')).toBeVisible()
  })
})
