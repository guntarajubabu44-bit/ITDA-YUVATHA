import { useEffect, useState } from 'react'
import { FileDropzone } from './FileDropzone.jsx'

function SimulatedUpload() {
  const [progress, setProgress] = useState()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (attempt === 0) return undefined
    setError('')
    setProgress(0)
    const timer = setInterval(() => {
      setProgress((value) => {
        const next = (value ?? 0) + 15
        if (attempt === 1 && next >= 60) {
          clearInterval(timer)
          setError('The connection was interrupted. Your file was not saved.')
          return 60
        }
        if (next >= 100) clearInterval(timer)
        return Math.min(next, 100)
      })
    }, 300)
    return () => clearInterval(timer)
  }, [attempt])

  return (
    <FileDropzone
      accept="application/pdf,image/jpeg"
      capture="environment"
      error={error}
      hint="PDF or JPEG, up to 2 MB. The first upload fails on purpose: use Retry."
      label="Upload caste certificate"
      onFilesSelected={() => setAttempt(1)}
      onRetry={() => setAttempt((value) => value + 1)}
      progress={progress}
    />
  )
}

export default {
  title: 'Forms/FileDropzone',
  component: FileDropzone,
  args: {
    label: 'Upload income certificate',
    accept: 'application/pdf,image/jpeg',
    hint: 'PDF or JPEG, up to 2 MB.',
  },
  parameters: {
    docs: {
      description: {
        component:
          'File selection by button, drag and drop, or camera. With `capture`, a separate “Take photo” button opens the phone camera while “Choose files” still opens the file picker. `progress` shows a labelled progress bar; `error` with `onRetry` offers a Retry button.',
      },
    },
  },
}

export const Default = {}
export const WithCamera = { args: { capture: 'environment' } }
export const Uploading = { args: { progress: 45 } }
export const FailedWithRetry = {
  args: { progress: 60, error: 'The connection was interrupted.', onRetry: () => {} },
}
export const Disabled = { args: { disabled: true } }
export const SimulatedFlow = { render: () => <SimulatedUpload /> }
