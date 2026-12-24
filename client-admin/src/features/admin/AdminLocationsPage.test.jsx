import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import api from '../../services/axios'
import { useAuthStore } from '../../app/store'
import { renderWithProviders } from '../../test/renderWithProviders'
import AdminLocationsPage from './AdminLocationsPage'

vi.mock('../../services/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('../../services/runtimeConfig', () => ({ USE_MOCK_API: false }))

describe('AdminLocationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      accessToken: 'admin-token',
      user: { id: 'admin-1', role: 'state_admin' },
      hydrated: true,
    })
  })

  it('uploads the selected CSV for the selected ITDA and location level', async () => {
    const user = userEvent.setup()
    api.get.mockResolvedValue({ data: { items: [{ id: 'nellore', name: 'Nellore' }] } })
    api.post.mockResolvedValue({
      data: { type: 'mandals', total: 2, created: 2, updated: 0 },
    })

    renderWithProviders(<AdminLocationsPage />)

    await user.selectOptions(await screen.findByLabelText('ITDA'), 'nellore')
    const csv = new File(['lgdCode,name,revenueDivision'], 'mandals.csv', { type: 'text/csv' })
    await user.upload(screen.getByLabelText('CSV file'), csv)
    await user.click(screen.getByRole('button', { name: 'Validate and import CSV' }))

    expect(
      await screen.findByText('Processed 2 Mandals. Created: 2; updated: 0.'),
    ).toBeInTheDocument()
    const [url, formData, config] = api.post.mock.calls[0]
    expect(url).toBe('/admin/locations/import')
    expect(formData.get('file')).toBe(csv)
    expect(formData.get('type')).toBe('mandals')
    expect(config.params).toEqual({ itdaId: 'nellore' })
  })
})
