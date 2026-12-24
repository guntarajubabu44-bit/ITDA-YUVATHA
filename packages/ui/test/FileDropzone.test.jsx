import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FileDropzone } from '../src/FileDropzone.jsx'

describe('FileDropzone', () => {
  it('reports selected files and clamps progress to a valid range', async () => {
    const user = userEvent.setup()
    const onFilesSelected = vi.fn()
    const file = new File(['document'], 'proof.pdf', { type: 'application/pdf' })
    render(<FileDropzone label="Add document" onFilesSelected={onFilesSelected} progress={140} />)

    await user.upload(screen.getByLabelText('Add document'), file)

    expect(onFilesSelected).toHaveBeenCalledWith([file])
    expect(screen.getByRole('progressbar', { name: 'Upload progress: 100%' })).toHaveValue(100)
    expect(screen.getByText('proof.pdf')).toBeInTheDocument()
  })

  it('offers a retry action when an upload error is present', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(
      <FileDropzone error="Upload failed" label="Add document" onRetry={onRetry} progress={45} />,
    )

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(onRetry).toHaveBeenCalledOnce()
    expect(screen.getByRole('progressbar', { name: 'Upload progress: 45%' })).toHaveValue(45)
  })
})
