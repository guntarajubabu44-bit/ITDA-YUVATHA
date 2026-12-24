import { useEffect, useId, useState } from 'react'

export function Combobox({
  id,
  label,
  options = [],
  value = '',
  onChange,
  placeholder = 'Choose an option',
  emptyLabel = 'No options found.',
  disabled = false,
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const listboxId = `${inputId}-listbox`
  const [query, setQuery] = useState('')
  const [selectedValue, setSelectedValue] = useState(value)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [open, setOpen] = useState(false)
  const selectedLabel = options.find((option) => option.value === selectedValue)?.label || ''
  // Until the user types, show every option, even when the field holds the chosen label.
  const showAll = !query || query === selectedLabel
  const filteredOptions = showAll
    ? options
    : options.filter((option) =>
        option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
      )

  useEffect(() => {
    setSelectedValue(value)
    setQuery(options.find((option) => option.value === value)?.label || '')
  }, [options, value])

  function choose(option) {
    setSelectedValue(option.value)
    setQuery(option.label)
    setOpen(false)
    onChange?.(option.value)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => (index < 0 ? 0 : Math.min(index + 1, filteredOptions.length - 1)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => (index < 0 ? filteredOptions.length - 1 : Math.max(index - 1, 0)))
    } else if (event.key === 'Enter' && open && filteredOptions[Math.max(activeIndex, 0)]) {
      event.preventDefault()
      choose(filteredOptions[Math.max(activeIndex, 0)])
    } else if (event.key === 'Escape' && open) {
      // Close only the list; a surrounding Dialog must not also close.
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      setActiveIndex(-1)
      setQuery(options.find((option) => option.value === selectedValue)?.label || '')
    }
  }

  return (
    <div className="relative grid gap-1.5">
      <label
        className="text-sm font-semibold text-text-primary"
        htmlFor={inputId}
        id={`${inputId}-label`}
      >
        {label}
      </label>
      <input
        id={inputId}
        role="combobox"
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-activedescendant={
          open && filteredOptions[activeIndex] ? `${listboxId}-${activeIndex}` : undefined
        }
        autoComplete="off"
        disabled={disabled}
        className="min-h-touch w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        onChange={(event) => {
          setQuery(event.target.value)
          setActiveIndex(-1)
          setOpen(true)
        }}
        onBlur={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        value={query}
      />
      {open && filteredOptions.length > 0 && (
        <ul
          aria-labelledby={`${inputId}-label`}
          className="absolute top-full z-20 mt-1 max-h-60 w-full overflow-auto rounded-control border border-border bg-surface-raised p-1 shadow-soft"
          id={listboxId}
          role="listbox"
        >
          {filteredOptions.map((option, index) => (
            // Keyboard users choose options from the input (aria-activedescendant), as the
            // ARIA combobox pattern specifies; the click handler is for pointer users.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <li
              aria-selected={option.value === selectedValue}
              className={`flex min-h-touch cursor-pointer items-center rounded-lg px-3 py-2 text-text-primary aria-selected:font-semibold ${index === activeIndex ? 'bg-surface-muted ring-2 ring-inset ring-focus' : ''}`}
              data-active={index === activeIndex || undefined}
              id={`${listboxId}-${index}`}
              key={option.value}
              onClick={() => choose(option)}
              onMouseDown={(event) => event.preventDefault()}
              role="option"
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
      {open && filteredOptions.length === 0 && (
        <p className="text-sm text-text-secondary" role="status">
          {emptyLabel}
        </p>
      )}
    </div>
  )
}
