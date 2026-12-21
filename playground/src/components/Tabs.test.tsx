import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Tabs, type TabItem } from './Tabs'

const items: readonly TabItem[] = [
  { id: 'standard', label: 'Standard', panel: <p>Standard panel copy</p> },
  { id: 'express', label: 'Express', panel: <p>Express panel copy</p> },
  { id: 'pickup', label: 'Pickup', panel: <p>Pickup panel copy</p> },
]

function renderTabs() {
  return render(
    <>
      <button type="button">Before tabs</button>
      <Tabs label="Delivery options" items={items} />
      <button type="button">After tabs</button>
    </>,
  )
}

describe('Tabs', () => {
  it('renders a labelled tab list, tabs and panels with connected ids', () => {
    renderTabs()

    const tablist = screen.getByRole('tablist', { name: 'Delivery options' })
    expect(tablist).toHaveAttribute('aria-orientation', 'horizontal')

    const tabs = within(tablist).getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Standard', 'Express', 'Pickup'])
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false'])

    tabs.forEach((tab) => {
      const controls = tab.getAttribute('aria-controls')
      expect(controls).toBeTruthy()
      const panel = document.getElementById(controls as string)
      expect(panel).not.toBeNull()
      expect(panel).toHaveAttribute('role', 'tabpanel')
      expect(panel).toHaveAttribute('aria-labelledby', tab.id)
    })

    const panelIds = tabs.map((tab) => tab.getAttribute('aria-controls'))
    const allIds = [...tabs.map((tab) => tab.id), ...(panelIds as string[])]
    expect(new Set(allIds).size).toBe(allIds.length)

    const activePanel = screen.getByRole('tabpanel', { name: 'Standard' })
    expect(activePanel).toHaveAttribute('tabindex', '0')
    expect(activePanel).toHaveTextContent('Standard panel copy')
  })

  it('uses a roving tabindex so the tab list is a single Tab stop', async () => {
    const user = userEvent.setup()
    renderTabs()

    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])

    screen.getByRole('button', { name: 'Before tabs' }).focus()

    await user.tab()
    expect(tabs[0]).toHaveFocus()

    // Tab leaves the tab list and lands on the panel, skipping the other tabs.
    await user.tab()
    expect(screen.getByRole('tabpanel', { name: 'Standard' })).toHaveFocus()

    await user.tab()
    expect(screen.getByRole('button', { name: 'After tabs' })).toHaveFocus()

    // Shift+Tab walks back through the panel to the selected tab only.
    await user.tab({ shift: true })
    expect(screen.getByRole('tabpanel', { name: 'Standard' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(tabs[0]).toHaveFocus()
  })

  it('moves and selects with ArrowRight and ArrowLeft, wrapping at both ends', async () => {
    const user = userEvent.setup()
    renderTabs()

    const tabs = screen.getAllByRole('tab')
    tabs[0].focus()

    await user.keyboard('{ArrowRight}')
    expect(tabs[1]).toHaveFocus()
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[0]).toHaveAttribute('aria-selected', 'false')
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, 0, -1])
    expect(screen.getByRole('tabpanel', { name: 'Express' })).toBeVisible()
    expect(screen.getByRole('tabpanel', { name: 'Express' })).toHaveTextContent('Express panel copy')

    // The panel that was left behind is hidden and out of the accessibility tree.
    const firstPanel = document.getElementById(tabs[0].getAttribute('aria-controls') as string)
    expect(firstPanel).toHaveAttribute('hidden')
    expect(firstPanel).not.toBeVisible()
    expect(screen.queryByRole('tabpanel', { name: 'Standard' })).not.toBeInTheDocument()

    await user.keyboard('{ArrowRight}')
    expect(tabs[2]).toHaveFocus()
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true')

    // ArrowRight on the last tab wraps to the first.
    await user.keyboard('{ArrowRight}')
    expect(tabs[0]).toHaveFocus()
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')

    // ArrowLeft on the first tab wraps to the last.
    await user.keyboard('{ArrowLeft}')
    expect(tabs[2]).toHaveFocus()
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: 'Pickup' })).toBeVisible()
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, -1, 0])
  })

  it('jumps to the first and last tab with Home and End', async () => {
    const user = userEvent.setup()
    renderTabs()

    const tabs = screen.getAllByRole('tab')
    tabs[0].focus()

    await user.keyboard('{End}')
    expect(tabs[2]).toHaveFocus()
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: 'Pickup' })).toBeVisible()

    await user.keyboard('{Home}')
    expect(tabs[0]).toHaveFocus()
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: 'Standard' })).toBeVisible()
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
  })

  it('ignores keys that the horizontal tab pattern does not use', async () => {
    const user = userEvent.setup()
    renderTabs()

    const tabs = screen.getAllByRole('tab')
    tabs[0].focus()

    await user.keyboard('{ArrowDown}')
    await user.keyboard('{ArrowUp}')
    await user.keyboard('x')

    expect(tabs[0]).toHaveFocus()
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false'])
  })
})
