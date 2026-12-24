import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import api from '../../services/axios'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import ItdaReviewPanel from './ItdaReviewPanel'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), patch: vi.fn() } }))
vi.mock('../../services/runtimeConfig', () => ({ USE_MOCK_API: false }))

const summary = { id: 'a1', applicationNo: 'YUV-2026-000001', youthName: 'Ravi', opportunityTitle: 'Skill grant', decisionDueAt: new Date(Date.now() + 3 * 3_600_000).toISOString() }

function detail(documentStatus) {
  return {
    application: {
      _id: 'a1', applicationNo: 'YUV-2026-000001', status: 'under_itda_review', createdAt: '2026-12-18T05:00:00Z',
      schemeId: { title: 'Skill grant' },
      studentId: { fullName: 'Ravi', mobile: '9876543210', gender: 'male' },
      documents: [{ _id: 'd1', type: 'Aadhaar card', verifiedStatus: documentStatus }],
      statusHistory: [{ status: 'submitted', at: '2026-12-18T05:00:00Z', by: { fullName: 'Ravi', role: 'student' } }],
    },
  }
}

describe('ItdaReviewPanel', () => {
  let documentStatus
  beforeEach(() => {
    vi.clearAllMocks()
    documentStatus = 'pending'
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:document')
    globalThis.URL.revokeObjectURL = vi.fn()
    useAuthStore.setState({ accessToken: 'token', user: { id: 'itda-1', role: 'itda_admin', itdaId: 'paderu' }, hydrated: true })
    api.get.mockImplementation((url) => Promise.resolve({
      data: url.endsWith('/file') ? new Blob(['x'], { type: 'image/png' }) : detail(documentStatus),
    }))
  })

  it('verifies a document, then forwards the application', async () => {
    const user = userEvent.setup()
    api.patch.mockImplementation((url) => {
      if (url.includes('/verify')) {
        documentStatus = 'verified'
        return Promise.resolve({ data: { document: { id: 'd1', verifiedStatus: 'verified' } } })
      }
      return Promise.resolve({ data: { updated: 1, failed: [], notified: true } })
    })
    renderWithProviders(<ItdaReviewPanel application={summary} onClose={() => {}} />)

    expect(await screen.findByRole('img', { name: 'Aadhaar card' })).toBeInTheDocument()
    expect(screen.getByText('Verify every document before forwarding.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save decision' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Verify document' }))
    expect(api.patch).toHaveBeenCalledWith('/itda/documents/d1/verify', { status: 'verified' })
    expect(await screen.findByText('Document verified.')).toBeInTheDocument()

    const save = screen.getByRole('button', { name: 'Save decision' })
    await vi.waitFor(() => expect(save).toBeEnabled())
    await user.click(save)
    expect(api.patch).toHaveBeenCalledWith(
      '/admin/applications/bulk-status',
      { applicationIds: ['a1'], status: 'itda_verified', remarks: '' },
      { params: { itdaId: 'paderu' } },
    )
    expect(await screen.findByText('Saved: Forward to State. The student has been notified.')).toBeInTheDocument()
  })

  it('rejects a document with a preset reason', async () => {
    const user = userEvent.setup()
    api.patch.mockResolvedValue({ data: { document: { id: 'd1', verifiedStatus: 'rejected' } } })
    renderWithProviders(<ItdaReviewPanel application={summary} onClose={() => {}} />)

    await user.click(await screen.findByRole('button', { name: 'Reject document' }))
    await user.selectOptions(screen.getByLabelText('Reason'), 'expired')
    await user.click(screen.getByRole('button', { name: 'Reject this document' }))
    expect(api.patch).toHaveBeenCalledWith('/itda/documents/d1/verify', { status: 'rejected', remark: 'Document has expired' })
  })

  it('closes with Escape', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderWithProviders(<ItdaReviewPanel application={summary} onClose={onClose} />)
    await screen.findByRole('heading', { name: 'Your decision' })
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})
