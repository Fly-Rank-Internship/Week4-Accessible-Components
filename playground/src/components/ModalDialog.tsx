import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/** Returns the elements inside `container` that can take keyboard focus, in DOM order. */
function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
}

export type ModalDialogProps = {
  /** Label of the button that opens the dialog. */
  triggerLabel: string
  /** Dialog heading. It becomes the accessible name of the dialog. */
  title: string
  /** Optional supporting text. It becomes the accessible description. */
  description?: string
  /** Dialog body. */
  children: ReactNode
}

/**
 * Modal dialog built from scratch against the W3C ARIA APG Dialog (Modal) pattern:
 * - role="dialog", aria-modal, aria-labelledby, aria-describedby
 * - focus moves inside on open and is trapped while open (Tab / Shift+Tab)
 * - Escape and the overlay close it, then focus returns to the trigger
 * - the page behind is hidden from assistive tech and does not scroll
 */
export function ModalDialog({ triggerLabel, title, description, children }: ModalDialogProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const overlayPointerDownRef = useRef(false)
  const hasOpenedRef = useRef(false)

  const baseId = useId()
  const titleId = `${baseId}-title`
  const descriptionId = `${baseId}-description`

  const openDialog = useCallback(() => setOpen(true), [])
  const closeDialog = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    if (!dialog) return

    // Hide the app from assistive tech and stop the page behind from scrolling.
    const root = document.getElementById('root')
    const previousAriaHidden = root?.getAttribute('aria-hidden') ?? null
    root?.setAttribute('aria-hidden', 'true')
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // Move focus to the first focusable element inside the dialog.
    const focusable = getFocusableElements(dialog)
    ;(focusable[0] ?? dialog).focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeDialog()
        return
      }
      if (event.key !== 'Tab') return

      const currentDialog = dialogRef.current
      if (!currentDialog) return
      const items = getFocusableElements(currentDialog)
      if (items.length === 0) {
        event.preventDefault()
        currentDialog.focus()
        return
      }

      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement

      if (event.shiftKey) {
        // Wrap backwards from the first element, or pull focus back in if it escaped.
        if (active === first || !currentDialog.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !currentDialog.contains(active)) {
        // Wrap forwards from the last element, or pull focus back in if it escaped.
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (root) {
        if (previousAriaHidden === null) root.removeAttribute('aria-hidden')
        else root.setAttribute('aria-hidden', previousAriaHidden)
      }
    }
  }, [open, closeDialog])

  // Return focus to the trigger after the dialog closes. Skip the first render.
  useEffect(() => {
    if (open) {
      hasOpenedRef.current = true
      return
    }
    if (!hasOpenedRef.current) return
    hasOpenedRef.current = false
    triggerRef.current?.focus()
  }, [open])

  function handleOverlayMouseDown(event: MouseEvent<HTMLDivElement>) {
    // Only a primary-button press that starts and ends on the overlay closes the dialog.
    overlayPointerDownRef.current = event.target === event.currentTarget && event.button === 0
  }

  function handleOverlayClick(event: MouseEvent<HTMLDivElement>) {
    if (overlayPointerDownRef.current && event.target === event.currentTarget) closeDialog()
    overlayPointerDownRef.current = false
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="demo-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openDialog}
      >
        {triggerLabel}
      </button>

      {open &&
        createPortal(
          <div
            className="modal-overlay"
            onMouseDown={handleOverlayMouseDown}
            onClick={handleOverlayClick}
          >
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={description ? descriptionId : undefined}
              tabIndex={-1}
              className="modal"
            >
              <div className="modal__header">
                <h2 id={titleId} className="modal__title">
                  {title}
                </h2>
                <button
                  type="button"
                  className="demo-icon-btn"
                  aria-label="Close dialog"
                  onClick={closeDialog}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>

              {description && (
                <p id={descriptionId} className="modal__description">
                  {description}
                </p>
              )}

              <div className="modal__body">{children}</div>

              <div className="modal__footer">
                <button type="button" className="demo-btn demo-btn--ghost" onClick={closeDialog}>
                  Cancel
                </button>
                <button type="button" className="demo-btn" onClick={closeDialog}>
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
