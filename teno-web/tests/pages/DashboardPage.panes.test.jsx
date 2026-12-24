/**
 * pages/DashboardPage.panes.test.jsx
 *
 * Tabs that are off screen take no keyboard focus, and the slider cannot be scrolled sideways.
 */

import React from 'react'
import { readFileSync } from 'fs'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'
import DashboardPage from '../../src/pages/DashboardPage'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/FeatureFlagContext', () => ({ useFeatureFlags: () => ({ isEnabled: () => true }) }))
vi.mock('../../src/components/LinkStorer', () => ({ default: () => <button type="button">link</button> }))
vi.mock('../../src/components/Reminders', () => ({ default: () => <button type="button">reminder</button> }))
vi.mock('../../src/components/PromptsTab', () => ({ default: () => <button type="button">prompt</button> }))
vi.mock('../../src/components/Timer', () => ({ default: () => <button type="button">timer</button> }))
vi.mock('../../src/components/Terminal', () => ({ default: () => null }))

describe('DashboardPage tab panes', () => {
  it('makes every pane but the active one inert', () => {
    const { container } = render(
      <MemoryRouter>
        <DashboardPage user={{ uid: 'u' }} activeTab={1} setActiveTab={vi.fn()} setTerminalVisible={vi.fn()} />
      </MemoryRouter>,
    )

    const panes = [...container.querySelectorAll('.slide-pane')]
    expect(panes.map((pane) => pane.hasAttribute('inert'))).toEqual([true, false, true, true, true])
  })

  it.each(['src/index.css', '../teno-extension/src/index.css'])('clips the slider in %s', (file) => {
    const rule = /\.slider-container\s*\{[^}]*\}/.exec(readFileSync(file, 'utf8'))[0]
    expect(rule).toMatch(/overflow:\s*clip/)
  })
})
