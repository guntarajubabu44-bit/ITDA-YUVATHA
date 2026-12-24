import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Dialog } from './Dialog.jsx'

export function CommandPalette({ commands = [], label = 'Command palette', defaultOpen = false }) {
  const generatedId = useId()
  const searchRef = useRef(null)
  const triggerRef = useRef(null)
  const [open, setOpen] = useState(defaultOpen)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const filteredCommands = useMemo(
    () =>
      commands.filter((command) =>
        `${command.label} ${command.keywords || ''}`
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase()),
      ),
    [commands, query],
  )

  useEffect(() => {
    function handleGlobalKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
    }

    document.addEventListener('keydown', handleGlobalKeyDown)
    return () => document.removeEventListener('keydown', handleGlobalKeyDown)
  }, [])

  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])

  function close() {
    setOpen(false)
    setQuery('')
    triggerRef.current?.focus()
  }

  function handleSearchKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown' && filteredCommands.length) {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % filteredCommands.length)
    } else if (event.key === 'ArrowUp' && filteredCommands.length) {
      event.preventDefault()
      setActiveIndex((index) => (index - 1 + filteredCommands.length) % filteredCommands.length)
    } else if (event.key === 'Enter' && filteredCommands[activeIndex]) {
      event.preventDefault()
      filteredCommands[activeIndex].onSelect?.()
      close()
    }
  }

  return (
    <div>
      <button
        className="min-h-touch rounded-xl border border-border bg-surface px-4 py-2 text-sm text-text-secondary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        onClick={() => setOpen(true)}
        ref={triggerRef}
        type="button"
      >
        Search commands <kbd className="ml-2 rounded bg-surface-muted px-1.5 py-0.5">Ctrl K</kbd>
      </button>
      <Dialog
        initialFocusRef={searchRef}
        onClose={close}
        open={open}
        overlayClassName="!items-start !pt-[15vh]"
        panelClassName="!max-w-xl"
        title={label}
      >
        <label className="sr-only" htmlFor={`${generatedId}-search`}>
          Search commands
        </label>
        <input
          aria-activedescendant={
            filteredCommands[activeIndex] ? `${generatedId}-option-${activeIndex}` : undefined
          }
          aria-autocomplete="list"
          aria-controls={`${generatedId}-listbox`}
          aria-expanded="true"
          className="min-h-touch w-full rounded-control border border-border-strong bg-surface px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          id={`${generatedId}-search`}
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveIndex(0)
          }}
          onKeyDown={handleSearchKeyDown}
          placeholder="Search commands"
          ref={searchRef}
          role="combobox"
          value={query}
        />
        {filteredCommands.length ? (
          <div
            className="mt-2 grid gap-1"
            id={`${generatedId}-listbox`}
            role="listbox"
            aria-label={label}
          >
            {filteredCommands.map((command, index) => (
              <button
                aria-selected={index === activeIndex}
                className="min-h-touch rounded-lg px-3 py-2 text-left aria-selected:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                id={`${generatedId}-option-${index}`}
                key={command.id || command.label}
                onClick={() => {
                  command.onSelect?.()
                  close()
                }}
                role="option"
                tabIndex={-1}
                type="button"
              >
                {command.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="py-4 text-sm text-text-secondary" role="status">
            No commands found.
          </p>
        )}
        <button
          className="mt-3 min-h-touch rounded-lg px-3 py-2 text-sm underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          onClick={close}
          type="button"
        >
          Close
        </button>
      </Dialog>
    </div>
  )
}
