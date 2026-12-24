import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../../test/renderWithProviders'
import ReviewDeskPage from './ReviewDeskPage'
import * as api from '../api'

vi.mock('../api', () => ({
  fetchItdaApplications: vi.fn(),
  fetchItdaApplication: vi.fn(),
  fetchItdaDocumentFile: vi.fn(),
  verifyItdaDocument: vi.fn(),
  forwardItdaApplication: vi.fn(),
}))

const listItem = (id, overrides = {}) => ({
  id,
  applicationNo: `APP-${id}`,
  status: 'under_itda_review',
  student: { id: `s-${id}`, name: `Student ${id}` },
  scheme: { id: 'scheme', title: 'Skills grant' },
  mandal: 'Paderu',
  village: 'Village',
  documentCount: 1,
  verifiedDocumentCount: 0,
  ...overrides,
})

const detail = (id, verifiedStatus = 'pending') => ({
  _id: id,
  applicationNo: `APP-${id}`,
  status: 'under_itda_review',
  studentId: { fullName: `Student ${id}` },
  schemeId: { title: 'Skills grant', requiredDocuments: ['Fee receipt'] },
  documents: [{ _id: `doc-${id}`, type: 'Fee receipt', verifiedStatus }],
  statusHistory: [],
})

describe('ITDA review desk', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.fetchItdaApplications.mockResolvedValue({
      items: [listItem('1'), listItem('2'), listItem('3', { verifiedDocumentCount: 1 })],
      pagination: { page: 1, total: 3, totalPages: 1 },
    })
    api.fetchItdaApplication.mockImplementation(async (id) =>
      detail(id, id === '3' ? 'verified' : 'pending'),
    )
    api.fetchItdaDocumentFile.mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }))
    api.verifyItdaDocument.mockImplementation(async (id, values) => ({
      id,
      type: 'Fee receipt',
      verifiedStatus: values.status,
    }))
    api.forwardItdaApplication.mockImplementation(async (id) => ({
      id,
      applicationNo: `APP-${id}`,
      status: 'itda_verified',
    }))
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
  })

  async function renderDesk() {
    const user = userEvent.setup()
    renderWithProviders(<ReviewDeskPage />, { route: '/itda-admin/review' })
    await screen.findByRole('heading', { name: 'APP-1', level: 2 })
    return user
  }

  it('moves through the queue with J and K', async () => {
    const user = await renderDesk()
    await user.keyboard('j')
    expect(await screen.findByRole('heading', { name: 'APP-2', level: 2 })).toBeVisible()
    await user.keyboard('k')
    expect(await screen.findByRole('heading', { name: 'APP-1', level: 2 })).toBeVisible()
    await user.keyboard('k')
    expect(await screen.findByRole('heading', { name: 'APP-3', level: 2 })).toBeVisible()
  })

  it('verifies with V and refuses R until there is a remark', async () => {
    const user = await renderDesk()
    await screen.findByRole('button', { name: /Verify document/ })

    await user.keyboard('r')
    expect(await screen.findByText(/Write a remark/)).toBeVisible()
    expect(screen.getByLabelText('Remark')).toHaveFocus()
    expect(api.verifyItdaDocument).not.toHaveBeenCalled()

    // Typing in the remark must not trigger shortcuts.
    await user.type(screen.getByLabelText('Remark'), 'very blurry')
    expect(api.verifyItdaDocument).not.toHaveBeenCalled()

    screen.getByLabelText('Remark').blur()
    await user.keyboard('v')
    await waitFor(() =>
      expect(api.verifyItdaDocument).toHaveBeenCalledWith('doc-1', {
        status: 'verified',
        remark: 'very blurry',
      }),
    )
  })

  it('inserts a remark template', async () => {
    const user = await renderDesk()
    await user.selectOptions(screen.getByLabelText('Insert a template'), 'Document unreadable')
    expect(screen.getByLabelText('Remark')).toHaveValue(
      'The uploaded document is blurred or cut off. Upload a clear photo or scan showing all four corners.',
    )
  })

  it('bulk forwards only fully verified applications', async () => {
    const user = await renderDesk()
    expect(screen.getByRole('checkbox', { name: 'Include APP-1 in bulk forward' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Include APP-3 in bulk forward' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Select all ready (1)' }))
    await user.click(screen.getByRole('button', { name: 'Forward selected (1)' }))

    await waitFor(() =>
      expect(api.forwardItdaApplication).toHaveBeenCalledWith('3', {
        action: 'forward',
        remark: '',
      }),
    )
    expect(api.forwardItdaApplication).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Forwarded 1 application to the State.')).toBeVisible()
  })

  it('shows a per-application forward action in the queue when documents are verified', async () => {
    const user = await renderDesk()
    expect(screen.getByRole('button', { name: 'Forward APP-1 to State' })).toBeDisabled()
    const readyButton = screen.getByRole('button', { name: 'Forward APP-3 to State' })
    expect(readyButton).toBeEnabled()

    await user.click(readyButton)

    await waitFor(() =>
      expect(api.forwardItdaApplication).toHaveBeenCalledWith('3', {
        action: 'forward',
        remark: '',
      }),
    )
  })

  it('forwards the selected application with F once every document is verified', async () => {
    const user = await renderDesk()
    await user.click(screen.getByRole('button', { name: /APP-3.*Student 3/ }))
    const decision = await screen.findByRole('region', { name: 'Decision' })
    await waitFor(() =>
      expect(within(decision).getByRole('button', { name: /Forward to State/ })).toBeEnabled(),
    )

    await user.keyboard('f')
    await waitFor(() =>
      expect(api.forwardItdaApplication).toHaveBeenCalledWith('3', {
        action: 'forward',
        remark: '',
      }),
    )
  })

  it('saves the current filters as a named view', async () => {
    const user = await renderDesk()
    await user.selectOptions(screen.getByLabelText('Mandal'), 'Paderu')
    await user.click(screen.getByRole('button', { name: 'Save these filters as a view' }))
    await user.type(screen.getByLabelText('View name'), 'Paderu queue')
    await user.click(screen.getByRole('button', { name: 'Save view' }))

    const views = screen.getByRole('navigation', { name: 'Saved views' })
    expect(within(views).getByRole('button', { name: 'Paderu queue' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(JSON.parse(window.localStorage.getItem('yuvatha-itda-review-views'))[0]).toMatchObject({
      label: 'Paderu queue',
      mandal: 'Paderu',
    })
  })
})
