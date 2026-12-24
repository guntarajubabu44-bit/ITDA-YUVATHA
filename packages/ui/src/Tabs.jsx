import { useId, useState } from 'react'

export function Tabs({ label, items, defaultValue }) {
  const generatedId = useId()
  const [activeId, setActiveId] = useState(defaultValue || items[0]?.id)
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeId),
  )

  function moveFocus(event, index) {
    let nextIndex = index
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % items.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = items.length - 1
    else return

    event.preventDefault()
    setActiveId(items[nextIndex].id)
    document.getElementById(`${generatedId}-tab-${items[nextIndex].id}`)?.focus()
  }

  const activeItem = items[activeIndex]
  if (!activeItem) return null

  return (
    <div>
      <div aria-label={label} className="flex gap-2 border-b border-border" role="tablist">
        {items.map((item, index) => (
          <button
            aria-controls={`${generatedId}-panel-${item.id}`}
            aria-selected={item.id === activeId}
            className="min-h-touch border-b-2 border-transparent px-3 py-2 font-semibold text-text-secondary aria-selected:border-accent aria-selected:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            id={`${generatedId}-tab-${item.id}`}
            key={item.id}
            onClick={() => setActiveId(item.id)}
            onKeyDown={(event) => moveFocus(event, index)}
            role="tab"
            tabIndex={item.id === activeId ? 0 : -1}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        aria-labelledby={`${generatedId}-tab-${activeItem.id}`}
        className="py-4 text-text-primary"
        id={`${generatedId}-panel-${activeItem.id}`}
        role="tabpanel"
        tabIndex={0}
      >
        {activeItem.content}
      </div>
    </div>
  )
}
