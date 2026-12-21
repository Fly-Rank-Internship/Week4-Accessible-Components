import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'

/**
 * Renders into a real #root element so the modal's `aria-hidden` and portal
 * behaviour matches the app. Tests clean up #root in the global afterEach.
 */
export function renderInRoot(ui: ReactElement): RenderResult {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  return render(ui, { container: root })
}
