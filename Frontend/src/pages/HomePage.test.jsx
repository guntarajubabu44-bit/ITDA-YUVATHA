import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/renderWithProviders'
import HomePage from './HomePage'

vi.mock('../features/home/api', () => ({
  fetchHomeItdas: vi.fn().mockResolvedValue({ items: [] }),
  fetchHomeStats: vi.fn().mockResolvedValue({
    registeredYouth: 0,
    activeTrainings: 0,
    itdasCovered: 0,
  }),
  fetchLatestOpportunities: vi.fn().mockResolvedValue({ items: [] }),
}))

describe('HomePage', () => {
  it('does not expose a public administrator login link', () => {
    renderWithProviders(<HomePage />)

    expect(document.querySelector('a[href="/admin/login"]')).not.toBeInTheDocument()
    expect(document.querySelector('a[href="/super-admin/login"]')).not.toBeInTheDocument()
  })
})
