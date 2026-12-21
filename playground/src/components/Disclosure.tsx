import { useId, useState, type ReactNode } from 'react'

export type DisclosureProps = {
  /** Text of the disclosure button. */
  title: string
  /** Content shown when the disclosure is open. */
  children: ReactNode
  /** Start open. Defaults to false (collapsed). */
  defaultOpen?: boolean
}

/**
 * Disclosure built against the W3C ARIA APG Disclosure pattern:
 * - a native button inside a heading, so Enter and Space toggle it
 * - aria-expanded and aria-controls on the button
 * - the panel is a region labelled by the button and uses `hidden` when collapsed
 */
export function Disclosure({ title, children, defaultOpen = false }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen)
  const baseId = useId()
  const buttonId = `${baseId}-button`
  const panelId = `${baseId}-panel`

  return (
    <div className="disclosure">
      <h3 className="disclosure__heading">
        <button
          type="button"
          id={buttonId}
          className="disclosure__button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          <span>{title}</span>
          <span className="disclosure__icon" aria-hidden="true">
            {open ? '−' : '+'}
          </span>
        </button>
      </h3>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        hidden={!open}
        className="disclosure__panel"
      >
        {children}
      </div>
    </div>
  )
}
