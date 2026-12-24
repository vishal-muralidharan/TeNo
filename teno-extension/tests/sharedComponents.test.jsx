// The extension renders the web app's Timer and Terminal. Both use hooks, so they
// fail here if a second copy of React is loaded.
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import DashboardPage from '../src/pages/DashboardPage.jsx'

vi.mock('../src/components/LinkStorer', () => ({ default: () => null }))
vi.mock('../src/components/Reminders', () => ({ default: () => null }))
vi.mock('../src/components/Prompts', () => ({ default: () => null }))

const timerApi = {
  timerState: 'idle',
  timerDisplayMs: 0,
  timerInputMinutes: 0,
}

describe('components shared with the web app', () => {
  it('renders the timer and runs a terminal command', async () => {
    const setActiveTab = vi.fn()
    const { container } = render(
      <MemoryRouter>
        <DashboardPage
          user={{ uid: 'u' }}
          activeTab={4}
          setActiveTab={setActiveTab}
          terminalVisible
          setTerminalVisible={vi.fn()}
          timerApi={timerApi}
        />
      </MemoryRouter>,
    )

    expect(container.querySelector('.digital-clock').textContent).toBe('00:00:0000')
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()

    const input = container.querySelector('.terminal-input')
    fireEvent.change(input, { target: { value: 'cd prompts' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(setActiveTab).toHaveBeenCalledWith(3))
  })
})
