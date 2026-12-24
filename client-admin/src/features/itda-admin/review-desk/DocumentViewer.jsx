import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, FileText, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react'
import { Skeleton } from '@yuvatha/ui'
import { fetchItdaDocumentFile } from '../api'

const zoomSteps = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3]

function ToolButton({ label, onClick, disabled, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-surface text-text-primary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </button>
  )
}

export function DocumentViewer({ document, studentName }) {
  const [zoomIndex, setZoomIndex] = useState(2)
  const [rotation, setRotation] = useState(0)
  const [previewUrl, setPreviewUrl] = useState('')
  const file = useQuery({
    queryKey: ['itda-admin', 'document-file', document?._id],
    queryFn: () => fetchItdaDocumentFile(document._id),
    enabled: Boolean(document?._id),
    staleTime: 5 * 60_000,
  })

  useEffect(() => {
    setZoomIndex(2)
    setRotation(0)
  }, [document?._id])

  useEffect(() => {
    if (!file.data) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(file.data)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file.data])

  if (!document) {
    return (
      <div className="grid min-h-80 place-items-center rounded-card border border-dashed border-border bg-surface-muted p-8 text-center text-sm text-text-secondary">
        Select a document from the checklist to preview it.
      </div>
    )
  }

  const zoom = zoomSteps[zoomIndex]
  const type = file.data?.type || ''
  const isImage = type.startsWith('image/')
  const isPdf = type === 'application/pdf'
  const transform = { transform: `rotate(${rotation}deg) scale(${zoom})` }

  return (
    <section aria-label={`${document.type} preview`} className="flex min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Document view">
        <ToolButton
          label="Zoom out"
          disabled={zoomIndex === 0}
          onClick={() => setZoomIndex((index) => Math.max(0, index - 1))}
        >
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        </ToolButton>
        <span
          className="min-w-14 text-center text-sm font-semibold tabular-nums"
          aria-live="polite"
        >
          {Math.round(zoom * 100)}%
        </span>
        <ToolButton
          label="Zoom in"
          disabled={zoomIndex === zoomSteps.length - 1}
          onClick={() => setZoomIndex((index) => Math.min(zoomSteps.length - 1, index + 1))}
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton label="Rotate left" onClick={() => setRotation((value) => (value + 270) % 360)}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </ToolButton>
        <ToolButton label="Rotate right" onClick={() => setRotation((value) => (value + 90) % 360)}>
          <RotateCw className="h-4 w-4" aria-hidden="true" />
        </ToolButton>
        <button
          type="button"
          onClick={() => {
            setZoomIndex(2)
            setRotation(0)
          }}
          className="min-h-10 rounded-lg px-3 text-sm font-semibold text-text-secondary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          Reset view
        </button>
        <span className="sr-only" aria-live="polite">
          {rotation ? `Rotated ${rotation} degrees` : ''}
        </span>
        {previewUrl && (
          <a
            href={previewUrl}
            target="_blank"
            rel="noreferrer"
            className="ml-auto inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-accent underline"
          >
            Open in new tab
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>
      <div
        className="relative h-[min(70vh,44rem)] overflow-auto rounded-card border border-border bg-surface-muted"
        data-testid="document-canvas"
        data-rotation={rotation}
        data-zoom={zoom}
      >
        {file.isLoading ? (
          <div className="p-6">
            <Skeleton lines={6} label="Loading document…" />
          </div>
        ) : file.isError ? (
          <p role="alert" className="m-4 rounded-control bg-danger/10 p-4 text-sm text-danger">
            {file.error?.userMessage || 'This document could not be loaded.'}{' '}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => file.refetch()}
            >
              Try again
            </button>
          </p>
        ) : previewUrl && isImage ? (
          <div className="flex min-h-full min-w-full items-center justify-center p-6">
            <img
              src={previewUrl}
              alt={`${document.type} submitted by ${studentName || 'the applicant'}`}
              className="max-h-[60vh] max-w-full origin-center object-contain transition-transform duration-fast"
              style={transform}
            />
          </div>
        ) : previewUrl && isPdf ? (
          <iframe
            title={`${document.type} document`}
            src={previewUrl}
            className="h-full w-full origin-center bg-white"
            style={transform}
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="grid h-full place-items-center p-8 text-center text-sm text-text-secondary">
            <div>
              <FileText className="mx-auto h-10 w-10" aria-hidden="true" />
              <p className="mt-3">Preview is not available for this file type.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
