import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../src/components/LinkStorer', () => ({ default: () => null }))
vi.mock('../../src/components/Reminders', () => ({ default: () => null }))
vi.mock('../../src/components/PromptsTab', () => ({ default: () => null }))
vi.mock('../../src/components/Timer', () => ({ default: () => null }))
vi.mock('../../src/components/Terminal', () => ({ default: () => null }))

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

vi.mock('../../src/FeatureFlagContext', () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}))

import DashboardPage from '../../src/pages/DashboardPage'

const extraNodes = []

afterEach(() => {
  cleanup()
  extraNodes.splice(0).forEach((node) => node.remove())
})

const renderDashboard = () => {
  const setActiveTab = vi.fn()
  render(
    <MemoryRouter>
      <DashboardPage
        user={{ uid: 'u1' }}
        activeTab={0}
        setActiveTab={setActiveTab}
        terminalVisible={false}
        setTerminalVisible={vi.fn()}
        timerApi={{}}
      />
    </MemoryRouter>
  )
  return setActiveTab
}

const addNode = (tag) => {
  const node = document.createElement(tag)
  document.body.appendChild(node)
  extraNodes.push(node)
  return node
}

describe('DashboardPage tab shortcut', () => {
  it('pressing s switches the tab', () => {
    const setActiveTab = renderDashboard()

    fireEvent.keyDown(document.body, { key: 's' })

    expect(setActiveTab).toHaveBeenCalledWith(1)
  })

  it('pressing Cmd+S does not', () => {
    const setActiveTab = renderDashboard()

    fireEvent.keyDown(document.body, { key: 's', metaKey: true })
    fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })
    fireEvent.keyDown(document.body, { key: 's', altKey: true })

    expect(setActiveTab).not.toHaveBeenCalled()
  })

  it('pressing s inside a select does not', () => {
    const setActiveTab = renderDashboard()
    const select = addNode('select')
    const editable = addNode('div')
    // jsdom does not implement isContentEditable, so set it the way a browser would report it.
    Object.defineProperty(editable, 'isContentEditable', { value: true })

    fireEvent.keyDown(select, { key: 's' })
    fireEvent.keyDown(editable, { key: 's' })

    expect(setActiveTab).not.toHaveBeenCalled()
  })
})

describe('DashboardPage focus timer', () => {
  it('does not run after the page is closed', () => {
    vi.useFakeTimers()
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => {})
    renderDashboard()

    cleanup()
    vi.runAllTimers()

    expect(focus).not.toHaveBeenCalled()
    focus.mockRestore()
    vi.useRealTimers()
  })
})
