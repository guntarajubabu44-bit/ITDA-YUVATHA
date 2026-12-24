import { cloneElement, isValidElement, useEffect, useId, useState } from 'react'

/**
 * Short supplementary text for a focusable trigger. It opens on hover and keyboard focus,
 * stays open while hovered, and Escape dismisses it (WCAG 1.4.13).
 */
export function Tooltip({ content, children, side = 'top' }) {
  const generatedId = useId()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const open = (hovered || focused) && !dismissed

  useEffect(() => {
    if (!open) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') setDismissed(true)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  if (!isValidElement(children)) {
    throw new TypeError('Tooltip requires one focusable React element as its child.')
  }

  const describedBy = [children.props['aria-describedby'], generatedId].filter(Boolean).join(' ')
  const trigger = cloneElement(children, {
    'aria-describedby': describedBy,
    onFocus: (event) => {
      children.props.onFocus?.(event)
      setDismissed(false)
      setFocused(true)
    },
    onBlur: (event) => {
      children.props.onBlur?.(event)
      setFocused(false)
    },
  })

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => {
        setDismissed(false)
        setHovered(true)
      }}
      onMouseLeave={() => setHovered(false)}
    >
      {trigger}
      <span
        className={`absolute left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink-900 px-3 py-2 text-sm text-white shadow-soft transition-opacity duration-fast dark:bg-ink-50 dark:text-ink-900 ${side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2'} ${open ? 'visible opacity-100' : 'invisible opacity-0'}`}
        data-state={open ? 'open' : 'closed'}
        id={generatedId}
        role="tooltip"
      >
        {content}
      </span>
    </span>
  )
}
