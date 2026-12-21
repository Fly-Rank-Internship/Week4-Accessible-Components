import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Disclosure } from './Disclosure'

function renderDisclosure() {
  return render(
    <>
      <button type="button">Before</button>
      <Disclosure title="Keyboard notes">
        <p>Panel copy</p>
        <a href="https://example.com/pattern">Panel link</a>
      </Disclosure>
      <button type="button">After</button>
    </>,
  )
}

describe('Disclosure', () => {
  it('starts collapsed and wires aria-expanded, aria-controls and the labelled region', () => {
    renderDisclosure()

    const button = screen.getByRole('button', { name: 'Keyboard notes' })
    expect(button).toHaveAttribute('aria-expanded', 'false')

    const controls = button.getAttribute('aria-controls')
    expect(controls).toBeTruthy()

    const panel = document.getElementById(controls as string)
    expect(panel).not.toBeNull()
    expect(panel).toHaveAttribute('role', 'region')
    expect(panel).toHaveAttribute('aria-labelledby', button.id)
    expect(panel).toHaveAttribute('hidden')
    expect(panel).not.toBeVisible()

    // The collapsed panel is not in the accessibility tree.
    expect(screen.queryByRole('region', { name: 'Keyboard notes' })).not.toBeInTheDocument()
  })

  it('opens with Enter and closes with Space, keeping focus on the button', async () => {
    const user = userEvent.setup()
    renderDisclosure()

    const button = screen.getByRole('button', { name: 'Keyboard notes' })
    button.focus()

    await user.keyboard('{Enter}')
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveFocus()

    const panel = screen.getByRole('region', { name: 'Keyboard notes' })
    expect(panel).toBeVisible()
    expect(panel).toHaveTextContent('Panel copy')

    await user.keyboard(' ')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
    expect(screen.queryByRole('region', { name: 'Keyboard notes' })).not.toBeInTheDocument()
  })

  it('skips the panel content while collapsed and reaches it once open', async () => {
    const user = userEvent.setup()
    renderDisclosure()

    const button = screen.getByRole('button', { name: 'Keyboard notes' })
    screen.getByRole('button', { name: 'Before' }).focus()

    await user.tab()
    expect(button).toHaveFocus()

    // Collapsed: the link inside the panel is skipped.
    await user.tab()
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()

    // Open the disclosure, then Tab moves into the panel.
    await user.tab({ shift: true })
    expect(button).toHaveFocus()
    await user.keyboard('{Enter}')

    await user.tab()
    expect(screen.getByRole('link', { name: 'Panel link' })).toHaveFocus()

    await user.tab()
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
  })

  it('starts open when defaultOpen is set', () => {
    render(
      <Disclosure title="Open by default" defaultOpen>
        <p>Visible copy</p>
      </Disclosure>,
    )

    const button = screen.getByRole('button', { name: 'Open by default' })
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('region', { name: 'Open by default' })).toHaveTextContent('Visible copy')
  })

  it('keeps independent state when two disclosures are on the same page', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Disclosure title="First">
          <p>First panel</p>
        </Disclosure>
        <Disclosure title="Second">
          <p>Second panel</p>
        </Disclosure>
      </>,
    )

    const first = screen.getByRole('button', { name: 'First' })
    const second = screen.getByRole('button', { name: 'Second' })
    expect(first.id).not.toBe(second.id)
    expect(first.getAttribute('aria-controls')).not.toBe(second.getAttribute('aria-controls'))

    first.focus()
    await user.keyboard('{Enter}')

    expect(first).toHaveAttribute('aria-expanded', 'true')
    expect(second).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('region', { name: 'First' })).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Second' })).not.toBeInTheDocument()
  })
})
