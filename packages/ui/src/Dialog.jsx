import { useEffect, useId, useRef } from 'react'

const noop = () => {}

export function Dialog({
  open,
  title,
  onClose = noop,
  children,
  closeLabel = 'Close dialog',
  panelClassName = '',
  overlayClassName = '',
  initialFocusRef,
}) {
  const generatedId = useId()
  const dialogRef = useRef(null)
  const overlayRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return undefined

    const previousFocus = document.activeElement
    const panel = dialogRef.current
    const focusable =
      initialFocusRef?.current ||
      panel?.querySelector(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
    const initialFocus = focusable || panel
    initialFocus?.focus()

    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [initialFocusRef, open])

  useEffect(() => {
    if (!open) return undefined

    function handleMouseDown(event) {
      if (event.target === overlayRef.current) closeRef.current()
    }

    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [open])

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeRef.current()
      return
    }
    if (event.key !== 'Tab') return

    const panel = dialogRef.current
    const focusable = Array.from(
      panel?.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) || [],
    )
    if (!focusable.length) {
      event.preventDefault()
      panel?.focus()
      return
    }

    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  if (!open) return null

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 ${overlayClassName}`.trim()}
      ref={overlayRef}
    >
      {/* The dialog element itself handles Escape and traps Tab, as the ARIA dialog pattern
          requires. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <section
        aria-labelledby={title ? `${generatedId}-title` : undefined}
        aria-modal="true"
        className={`max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-surface p-6 text-text-primary shadow-overlay ${panelClassName}`.trim()}
        onKeyDown={handleKeyDown}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          {title && (
            <h2 className="font-heading text-xl font-bold" id={`${generatedId}-title`}>
              {title}
            </h2>
          )}
          <button
            aria-label={closeLabel}
            className="min-h-touch min-w-touch rounded-lg px-3 text-xl text-text-primary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            onClick={() => closeRef.current()}
            type="button"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
