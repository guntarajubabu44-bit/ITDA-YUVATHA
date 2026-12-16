import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../services/axios'
import { fetchDashboardApplications, submitApplication } from './api'

vi.mock('../../services/axios', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))

describe('live student API adapters', () => {
  beforeEach(() => vi.clearAllMocks())

  it('loads the signed-in student applications and maps workflow states for the dashboard', async () => {
    api.get.mockResolvedValue({
      data: {
        items: [{
          id: 'application-1',
          applicationNo: 'YUV-2025-000001',
          status: 'under_itda_review',
          scheme: { title: 'Education support' },
        }],
      },
    })

    const result = await fetchDashboardApplications()

    expect(api.get).toHaveBeenCalledWith('/student/applications')
    expect(result.items[0]).toMatchObject({
      id: 'application-1',
      title: 'Education support',
      status: 'under_review',
    })
  })

  it('submits only the required document types to the live scheme application route', async () => {
    const file = new File(['document'], 'income.pdf', { type: 'application/pdf' })
    api.post.mockResolvedValue({ data: { application: { id: 'application-2', status: 'submitted' } } })

    const result = await submitApplication({
      opportunityId: 'scheme-1',
      documents: [{ type: 'Income certificate', file }],
    })
    const [, body] = api.post.mock.calls[0]

    expect(api.post.mock.calls[0][0]).toBe('/student/schemes/scheme-1/applications')
    expect(body.get('documentTypes')).toBe(JSON.stringify(['Income certificate']))
    expect(body.getAll('documents')).toEqual([file])
    expect(result).toEqual({ id: 'application-2', status: 'submitted' })
  })
})
