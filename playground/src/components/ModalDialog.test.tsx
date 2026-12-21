import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ModalDialog } from './ModalDialog'
import { renderInRoot } from '@/test/renderInRoot'

function renderDemo() {
  return renderInRoot(
    <>
      <button type="button">Outside button</button>
      <ModalDialog
        triggerLabel="Open shipping details"
        title="Shipping details"
        description="Orders leave the studio within one working day."
      >
        <p>Standard delivery takes 3 to 5 working days.</p>
        <a href="https://example.com/policy">Read the policy</a>
        <button type="button">Save address</button>
      </ModalDialog>
    </>,
  )
}

describe('ModalDialog', () => {
  it('stays closed until the trigger is activated', () => {
    renderDemo()

    const trigger = screen.getByRole('button', { name: 'Open shipping details' })
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.getElementById('root')).not.toHaveAttribute('aria-hidden')
    expect(document.body.style.overflow).toBe('')
  })

  it('opens with Enter, moves focus inside and wires the accessible name and description', async () => {
    const user = userEvent.setup()
    renderDemo()

    const trigger = screen.getByRole('button', { name: 'Open shipping details' })
    trigger.focus()
    await user.keyboard('{Enter}')

    const dialog = screen.getByRole('dialog', { name: 'Shipping details' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('Orders leave the studio within one working day.')
    expect(within(dialog).getByRole('button', { name: 'Close dialog' })).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById('root')).toHaveAttribute('aria-hidden', 'true')
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('opens with Space as well', async () => {
    const user = userEvent.setup()
    renderDemo()

    screen.getByRole('button', { name: 'Open shipping details' }).focus()
    await user.keyboard(' ')

    expect(screen.getByRole('dialog', { name: 'Shipping details' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close dialog' })).toHaveFocus()
  })

  it('traps Tab and Shift+Tab inside the dialog and wraps at both ends', async () => {
    const user = userEvent.setup()
    renderDemo()

    screen.getByRole('button', { name: 'Open shipping details' }).focus()
    await user.keyboard('{Enter}')

    const dialog = screen.getByRole('dialog', { name: 'Shipping details' })
    const close = within(dialog).getByRole('button', { name: 'Close dialog' })
    const link = within(dialog).getByRole('link', { name: 'Read the policy' })
    const save = within(dialog).getByRole('button', { name: 'Save address' })
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    const done = within(dialog).getByRole('button', { name: 'Done' })

    expect(close).toHaveFocus()

    await user.tab()
    expect(link).toHaveFocus()
    await user.tab()
    expect(save).toHaveFocus()
    await user.tab()
    expect(cancel).toHaveFocus()
    await user.tab()
    expect(done).toHaveFocus()

    // Tab on the last control wraps to the first instead of leaving the dialog.
    await user.tab()
    expect(close).toHaveFocus()

    // Shift+Tab on the first control wraps to the last.
    await user.tab({ shift: true })
    expect(done).toHaveFocus()
    await user.tab({ shift: true })
    expect(cancel).toHaveFocus()

    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  })

  it('pulls focus back into the dialog when focus is outside and Tab is pressed', async () => {
    const user = userEvent.setup()
    renderDemo()

    const outside = screen.getByRole('button', { name: 'Outside button' })
    screen.getByRole('button', { name: 'Open shipping details' }).focus()
    await user.keyboard('{Enter}')

    // Simulate focus escaping (for example from a script or a browser quirk).
    outside.focus()
    expect(outside).toHaveFocus()

    await user.tab()
    const dialog = screen.getByRole('dialog', { name: 'Shipping details' })
    expect(within(dialog).getByRole('button', { name: 'Close dialog' })).toHaveFocus()
  })

  it('closes on Escape from a control inside the dialog and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    renderDemo()

    const trigger = screen.getByRole('button', { name: 'Open shipping details' })
    trigger.focus()
    await user.keyboard('{Enter}')

    const dialog = screen.getByRole('dialog', { name: 'Shipping details' })
    await user.tab()
    expect(within(dialog).getByRole('link', { name: 'Read the policy' })).toHaveFocus()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById('root')).not.toHaveAttribute('aria-hidden')
    expect(document.body.style.overflow).toBe('')
  })

  it('returns focus to the trigger when Done is activated from the keyboard', async () => {
    const user = userEvent.setup()
    renderDemo()

    const trigger = screen.getByRole('button', { name: 'Open shipping details' })
    trigger.focus()
    await user.keyboard('{Enter}')

    const dialog = screen.getByRole('dialog', { name: 'Shipping details' })
    for (let i = 0; i < 4; i += 1) await user.tab()
    expect(within(dialog).getByRole('button', { name: 'Done' })).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes on a primary click on the overlay, but not on a click inside or a right click', async () => {
    const user = userEvent.setup()
    renderDemo()

    const trigger = screen.getByRole('button', { name: 'Open shipping details' })
    await user.click(trigger)

    const dialog = screen.getByRole('dialog', { name: 'Shipping details' })
    const overlay = dialog.parentElement as HTMLElement

    // A click inside the dialog keeps it open.
    await user.click(within(dialog).getByRole('heading', { name: 'Shipping details' }))
    expect(screen.getByRole('dialog', { name: 'Shipping details' })).toBeInTheDocument()

    // A right click on the overlay keeps it open.
    await user.pointer({ keys: '[MouseRight]', target: overlay })
    expect(screen.getByRole('dialog', { name: 'Shipping details' })).toBeInTheDocument()

    // A primary click on the overlay closes it and returns focus to the trigger.
    await user.click(overlay)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
})
