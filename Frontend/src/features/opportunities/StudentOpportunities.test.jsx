import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import api from '../../services/axios'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import OpportunityListPage from './OpportunityListPage'
import OpportunityDetailPage from './OpportunityDetailPage'
import ApplicationsPage from '../youth/ApplicationsPage'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('../../services/runtimeConfig', () => ({ USE_MOCK_API: false }))

const job = {
  id: 'job1', source: 'itda', title: 'Driver jobs in Paderu', summary: 'Openings', type: 'job', status: 'open',
  deadline: '2026-12-30T00:00:00Z', itdaName: 'Paderu', canApply: true, application: null,
}
const jobDetail = {
  ...job,
  description: 'Full description of the driver jobs.',
  eligibility: { ageMin: 18, ageMax: 30, qualifications: ['degree'], interests: [], gender: '', itdas: [{ id: 'paderu', name: 'Paderu' }], limitedToSelectedAreas: false },
  attachment: { name: 'Driver notice.pdf', size: 2048, contentType: 'application/pdf' },
}

function signInStudent() {
  useAuthStore.setState({ accessToken: 'token', user: { id: 'student-1', role: 'student' }, hydrated: true })
}

describe('student opportunity browsing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ accessToken: null, user: null, hydrated: true })
  })

  it('lists jobs matched to the signed-in student from the real endpoint', async () => {
    signInStudent()
    api.get.mockImplementation((url) => Promise.resolve({
      data: url === '/student/opportunities'
        ? { items: [job], pagination: { page: 1, pageSize: 6, total: 1, totalPages: 1 } }
        : { items: [] },
    }))
    renderWithProviders(<OpportunityListPage type="job" />, { route: '/jobs' })

    const link = await screen.findByRole('link', { name: 'Driver jobs in Paderu' })
    expect(link).toHaveAttribute('href', '/opportunities/job1?source=itda')
    expect(api.get).toHaveBeenCalledWith('/student/opportunities', { params: { type: 'job', page: 1, limit: 6 } })
    expect(screen.getByRole('navigation', { name: 'Opportunity categories' })).toBeInTheDocument()
  })

  it('asks visitors to sign in instead of showing jobs', async () => {
    api.get.mockResolvedValue({ data: { items: [] } })
    renderWithProviders(<OpportunityListPage type="job" />, { route: '/jobs' })

    expect(await screen.findByText('Sign in to see opportunities for you')).toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalledWith('/student/opportunities', expect.anything())
  })

  it('shows requirements and the attachment, applies, and then shows the status', async () => {
    signInStudent()
    const user = userEvent.setup()
    let applied = false
    api.get.mockImplementation((url) => {
      if (url.endsWith('/attachment')) return Promise.resolve({ data: new Blob(['%PDF'], { type: 'application/pdf' }) })
      return Promise.resolve({ data: { opportunity: { ...jobDetail, application: applied ? { id: 'app1', status: 'applied', appliedAt: '2026-12-18T10:00:00Z' } : null } } })
    })
    api.post.mockImplementation(() => {
      applied = true
      return Promise.resolve({ data: { application: { id: 'app1', status: 'applied' } } })
    })
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:notice')
    globalThis.URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    renderWithProviders(
      <Routes><Route path="/opportunities/:id" element={<OpportunityDetailPage />} /></Routes>,
      { route: '/opportunities/job1?source=itda' },
    )

    expect(await screen.findByRole('heading', { name: 'Driver jobs in Paderu' })).toBeInTheDocument()
    expect(screen.getByText('Age 18 to 30')).toBeInTheDocument()
    expect(screen.getByText('ITDA: Paderu')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Download Driver notice\.pdf/ }))
    expect(api.get).toHaveBeenCalledWith('/student/opportunities/job1/attachment', { responseType: 'blob' })
    await vi.waitFor(() => expect(click).toHaveBeenCalled())
    click.mockRestore()

    await user.click(screen.getByRole('button', { name: 'Apply now' }))
    expect(api.post).toHaveBeenCalledWith('/student/opportunities/job1/applications')
    expect(await screen.findByText(/^Your application: /)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apply now' })).not.toBeInTheDocument()
  })

  it('shows the server message when the student has already applied', async () => {
    signInStudent()
    const user = userEvent.setup()
    api.get.mockResolvedValue({ data: { opportunity: jobDetail } })
    const error = Object.assign(new Error('conflict'), { response: { status: 409 }, userMessage: 'You have already applied to this opportunity.' })
    api.post.mockRejectedValue(error)
    renderWithProviders(
      <Routes><Route path="/opportunities/:id" element={<OpportunityDetailPage />} /></Routes>,
      { route: '/opportunities/job1?source=itda' },
    )
    await user.click(await screen.findByRole('button', { name: 'Apply now' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You have already applied to this opportunity.')
  })

  it('treats an opportunity for another area as not available', async () => {
    signInStudent()
    api.get.mockRejectedValue(Object.assign(new Error('missing'), { response: { status: 404 } }))
    renderWithProviders(
      <Routes><Route path="/opportunities/:id" element={<OpportunityDetailPage />} /></Routes>,
      { route: '/opportunities/other?source=itda' },
    )
    expect(await screen.findByText('This opportunity is not available')).toBeInTheDocument()
  })

  it('lists job and training applications on My applications', async () => {
    signInStudent()
    api.get.mockImplementation((url) => Promise.resolve({
      data: url === '/student/opportunity-applications'
        ? { items: [{ id: 'app1', status: 'applied', appliedAt: '2026-12-18T10:00:00Z', opportunity: { id: 'job1', title: 'Driver jobs in Paderu', type: 'job' } }] }
        : { items: [] },
    }))
    renderWithProviders(<ApplicationsPage />, { route: '/applications' })
    expect(await screen.findByRole('link', { name: 'Driver jobs in Paderu' })).toHaveAttribute('href', '/opportunities/job1?source=itda')
  })
})
