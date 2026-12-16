import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import api from '../../services/axios'
import { renderWithProviders } from '../../test/renderWithProviders'
import ProfilePage from './ProfilePage'

vi.mock('../../services/axios', () => ({
  default: { get: vi.fn(), patch: vi.fn(), post: vi.fn() },
}))

describe('ProfilePage document uploads', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uploads a selected document immediately and lists it in My Documents', async () => {
    const user = userEvent.setup()
    const profile = {
      fullName: 'Test Youth',
      dateOfBirth: '2000-01-01',
      gender: 'female',
      mobile: '9876543210',
      email: 'youth@example.com',
      district: 'Alluri Sitharama Raju',
      itdaId: '',
      itdaSlug: '',
      qualification: 'degree',
      skills: [],
      interests: ['jobs'],
      notificationPreferences: {},
    }
    let documents = []
    api.get.mockImplementation((path) => {
      if (path === '/youth/profile') return Promise.resolve({ data: profile })
      if (path === '/youth/documents') return Promise.resolve({ data: { items: documents } })
      if (path === '/itdas') return Promise.resolve({ data: { items: [] } })
      throw new Error(`Unexpected API request: ${path}`)
    })
    api.post.mockImplementation(async (path, file, options) => {
      expect(path).toBe('/youth/documents')
      expect(options.headers).toMatchObject({
        'X-Document-Type': 'aadhaar',
        'X-File-Name': 'marksheet.pdf',
        'X-File-Type': 'application/pdf',
      })
      const documentItem = {
        id: 'document-1',
        documentType: 'aadhaar',
        originalName: file.name,
        contentType: file.type,
        size: file.size,
        uploadedAt: new Date().toISOString(),
      }
      documents = [documentItem]
      return { data: documentItem }
    })

    renderWithProviders(<ProfilePage />)

    await user.selectOptions(await screen.findByLabelText('Document type'), 'aadhaar')
    await user.upload(
      screen.getByLabelText('Choose a document'),
      new File(['%PDF-1.7 sample'], 'marksheet.pdf', { type: 'application/pdf' }),
    )
    expect(await screen.findByText('Your document was uploaded.')).toBeInTheDocument()
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole('tab', { name: 'My Documents' }))
    expect(await screen.findByText('marksheet.pdf')).toBeInTheDocument()
    expect(screen.getByText(/Aadhaar card \(masked copy recommended\)/)).toBeInTheDocument()
  })
})
