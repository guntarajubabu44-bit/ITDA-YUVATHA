import { useId, useRef, useState } from 'react'

/**
 * File picker with drag and drop, optional camera capture, upload progress and retry.
 *
 * - "Choose files" opens the normal file picker, so stored files can always be used.
 * - When `capture` is set ("environment" or "user"), a separate "Take photo" button opens
 *   the camera on phones. It is separate because `capture` on the main input would hide
 *   the file picker on mobile.
 * - `progress` (0–100) shows a labelled progress bar; `error` with `onRetry` shows a retry
 *   button.
 */
export function FileDropzone({
  id,
  label = 'Choose files or drop them here',
  accept,
  multiple = false,
  capture,
  progress,
  error,
  onFilesSelected,
  onRetry,
  disabled = false,
  hint = 'Files are validated when submitted.',
  retryLabel = 'Retry',
  cameraLabel = 'Take photo',
  selectedFilesLabel = 'Selected files',
  dropActiveLabel = 'Release to add files',
  progressLabel = (value) => `Upload progress: ${value}%`,
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const inputRef = useRef(null)
  const cameraRef = useRef(null)
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const clampedProgress =
    typeof progress === 'number' ? Math.round(Math.max(0, Math.min(100, progress))) : null

  function selectFiles(fileList) {
    const selected = Array.from(fileList || [])
    if (!selected.length) return
    const next = multiple ? selected : selected.slice(0, 1)
    setFiles(next)
    onFilesSelected?.(next)
  }

  const dropHandlers = disabled
    ? {}
    : {
        onDragEnter: (event) => {
          event.preventDefault()
          setDragging(true)
        },
        onDragOver: (event) => event.preventDefault(),
        onDragLeave: (event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false)
        },
        onDrop: (event) => {
          event.preventDefault()
          setDragging(false)
          selectFiles(event.dataTransfer.files)
        },
      }

  return (
    <div className="grid gap-3">
      <div
        className={`rounded-card border-2 border-dashed p-5 text-center transition-colors duration-fast ${dragging ? 'border-accent bg-accent/10' : 'border-border-strong bg-surface-muted'} ${disabled ? 'cursor-not-allowed border-border' : ''}`}
        data-dragging={dragging || undefined}
        {...dropHandlers}
      >
        <input
          accept={accept}
          aria-describedby={hintId}
          aria-label={label}
          className="sr-only"
          disabled={disabled}
          id={inputId}
          multiple={multiple}
          onChange={(event) => {
            selectFiles(event.target.files)
            event.target.value = ''
          }}
          ref={inputRef}
          tabIndex={-1}
          type="file"
        />
        {capture && (
          <input
            accept={accept?.includes('image') ? accept : 'image/*'}
            aria-label={cameraLabel}
            capture={capture}
            className="sr-only"
            disabled={disabled}
            onChange={(event) => {
              selectFiles(event.target.files)
              event.target.value = ''
            }}
            ref={cameraRef}
            tabIndex={-1}
            type="file"
          />
        )}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            aria-describedby={hintId}
            className="inline-flex min-h-touch items-center justify-center rounded-control px-4 py-2 font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            type="button"
          >
            {dragging ? dropActiveLabel : label}
          </button>
          {capture && (
            <button
              className="inline-flex min-h-touch items-center justify-center gap-2 rounded-control border border-border-strong bg-surface px-4 py-2 font-semibold text-text-primary hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
              disabled={disabled}
              onClick={() => cameraRef.current?.click()}
              type="button"
            >
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.75"
                viewBox="0 0 24 24"
              >
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              {cameraLabel}
            </button>
          )}
        </div>
        {hint && (
          <p className="mt-1 text-sm text-text-secondary" id={hintId}>
            {hint}
          </p>
        )}
      </div>
      {files.length > 0 && (
        <ul aria-label={selectedFilesLabel} className="grid gap-1 text-sm text-text-primary">
          {files.map((file, index) => (
            <li className="truncate" key={`${file.name}-${index}`}>
              {file.name}
            </li>
          ))}
        </ul>
      )}
      {clampedProgress !== null && (
        <div className="grid gap-1">
          <label className="text-sm text-text-secondary" htmlFor={`${inputId}-progress`}>
            {progressLabel(clampedProgress)}
          </label>
          <progress
            className="h-2 w-full overflow-hidden rounded-full accent-forest-600"
            id={`${inputId}-progress`}
            max="100"
            value={clampedProgress}
          />
        </div>
      )}
      {error && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-danger/40 bg-danger/10 px-3 py-2"
          role="alert"
        >
          <p className="text-sm font-medium text-danger">{error}</p>
          {onRetry && (
            <button
              className="min-h-touch rounded-lg px-3 py-2 font-semibold text-text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              onClick={onRetry}
              type="button"
            >
              {retryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
