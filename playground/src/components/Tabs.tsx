import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

export type TabItem = {
  /** Stable id used to build the tab and panel element ids. */
  id: string
  /** Text shown on the tab button. */
  label: string
  /** Content shown in the panel when this tab is selected. */
  panel: ReactNode
}

export type TabsProps = {
  /** Accessible name for the tab list. */
  label: string
  /** Tabs to render, in order. */
  items: readonly TabItem[]
  /** id of the tab that is selected on first render. Defaults to the first tab. */
  defaultTabId?: string
}

/**
 * Horizontal tabs built from scratch against the W3C ARIA APG Tabs pattern:
 * - role="tablist", role="tab", role="tabpanel" with aria-controls / aria-labelledby ids
 * - roving tabindex: only the selected tab is in the Tab order
 * - Left/Right arrows move and select (automatic activation) and wrap at both ends
 * - Home and End jump to the first and last tab
 */
export function Tabs({ label, items, defaultTabId }: TabsProps) {
  const [selectedId, setSelectedId] = useState(() => defaultTabId ?? items[0]?.id ?? '')
  const baseId = useId()
  const tabRefs = useRef(new Map<string, HTMLButtonElement>())

  const selectedItem = items.find((item) => item.id === selectedId) ?? items[0]

  const tabId = (id: string) => `${baseId}-tab-${id}`
  const panelId = (id: string) => `${baseId}-panel-${id}`

  function focusAndSelect(id: string) {
    setSelectedId(id)
    tabRefs.current.get(id)?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = items.length
    if (count === 0) return

    let nextIndex: number
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + 1) % count
        break
      case 'ArrowLeft':
        nextIndex = (index - 1 + count) % count
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = count - 1
        break
      default:
        return
    }

    event.preventDefault()
    focusAndSelect(items[nextIndex].id)
  }

  return (
    <div className="hand-tabs">
      <div role="tablist" aria-label={label} aria-orientation="horizontal" className="hand-tabs__list">
        {items.map((item, index) => {
          const isSelected = item.id === selectedItem?.id
          return (
            <button
              key={item.id}
              ref={(node) => {
                if (node) tabRefs.current.set(item.id, node)
                else tabRefs.current.delete(item.id)
              }}
              id={tabId(item.id)}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId(item.id)}
              tabIndex={isSelected ? 0 : -1}
              className={isSelected ? 'hand-tabs__tab hand-tabs__tab--selected' : 'hand-tabs__tab'}
              onClick={() => setSelectedId(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={panelId(item.id)}
          aria-labelledby={tabId(item.id)}
          tabIndex={0}
          hidden={item.id !== selectedItem?.id}
          className="hand-tabs__panel"
        >
          {item.panel}
        </div>
      ))}
    </div>
  )
}
