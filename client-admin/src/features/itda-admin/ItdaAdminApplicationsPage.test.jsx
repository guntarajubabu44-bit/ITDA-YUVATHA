import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/renderWithProviders'
import ItdaAdminApplicationsPage from './ItdaAdminApplicationsPage'
import * as api from './api'

vi.mock('./api', () => ({
  fetchItdaApplications: vi.fn(),
  forwardItdaApplication: vi.fn(),
}))

const item = (id, overrides = {}) => ({
  id,
  applicationNo: `APP-${id}`,
  status: 'under_itda_review',
  submittedAt: '2026-10-01T10:00:00.000Z',
  student: { name: `Student ${id}`, mobile: '9876543210' },
  scheme: { title: 'Youth support scheme' },
  mandal: 'Paderu',
  village: 'Village One',
  documentCount: 1,
  verifiedDocumentCount: 1,
  ...overrides,
})

describe('ITDA applications list', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetchItdaApplications.mockResolvedValue({
      items: [
        item('ready'),
        item('pending', { documentCount: 2, verifiedDocumentCount: 1 }),
      ],
      pagination: { page: 1, total: 2, totalPages: 1 },
      groups: { mandals: [], villages: [] },
    })
    api.forwardItdaApplication.mockResolvedValue({
      applicationNo: 'APP-ready',
      status: 'itda_verified',
    })
  })

  it('shows forwarding on every actionable application and explains why incomplete files cannot be forwarded', async () => {
    renderWithProviders(<ItdaAdminApplicationsPage />)

    const buttons = await screen.findAllByRole('button', { name: 'Forward to State' })
    expect(buttons[0]).toBeEnabled()
    expect(buttons[1]).toBeDisabled()
    expect(screen.getByText('Verify all documents before forwarding.')).toBeVisible()
  })

  it('forwards a ready application from its list row', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ItdaAdminApplicationsPage />)

    const buttons = await screen.findAllByRole('button', { name: 'Forward to State' })
    await user.click(buttons[0])

    await waitFor(() =>
      expect(api.forwardItdaApplication).toHaveBeenCalledWith('ready', {
        action: 'forward',
        remark: '',
      }),
    )
    expect(
      await screen.findByText('Application APP-ready forwarded to the State.'),
    ).toBeVisible()
  })
})
