/**
 * pages/DashboardPage.terminal.test.jsx
 *
 * `cd` in the terminal opens the tab the dashboard actually shows under that name.
 */

import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'
import DashboardPage from '../../src/pages/DashboardPage'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/FeatureFlagContext', () => ({ useFeatureFlags: () => ({ isEnabled: (key) => key !== 'cart' }) }))
vi.mock('../../src/components/LinkStorer', () => ({ default: () => null }))
vi.mock('../../src/components/Reminders', () => ({ default: () => null }))
vi.mock('../../src/components/PromptsTab', () => ({ default: () => null }))
vi.mock('../../src/components/Timer', () => ({ default: () => null }))

describe('DashboardPage terminal', () => {
  it('opens the timer tab with a tab before it switched off', async () => {
    const setActiveTab = vi.fn()
    render(
      <MemoryRouter>
        <DashboardPage user={{ uid: 'u' }} activeTab={0} setActiveTab={setActiveTab} terminalVisible setTerminalVisible={vi.fn()} />
      </MemoryRouter>,
    )

    // The dashboard takes focus shortly after it mounts, so the command is set in one step
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'cd timer' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    // links, reminders, prompts, timer
    await waitFor(() => expect(setActiveTab).toHaveBeenCalledWith(3))
  })
})
