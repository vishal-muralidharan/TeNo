/**
 * App.timerTick.test.jsx
 *
 * A running timer only needs a fast tick while its digits or the terminal are on screen.
 */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act, screen, fireEvent } from '@testing-library/react'

const shared = vi.hoisted(() => ({ props: {}, flags: {} }))

vi.mock('../src/firebase', () => ({ auth: { __auth: true }, db: { __db: true } }))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  query: vi.fn(),
  doc: (_db, ...segments) => ({ path: segments.join('/') }),
  onSnapshot: vi.fn(() => vi.fn()),
  addDoc: vi.fn(),
  deleteDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  increment: (n) => ({ __increment: n }),
}))

vi.mock('../src/pages/DashboardPage', () => ({
  default: (props) => {
    shared.props = props
    return null
  },
}))
vi.mock('../src/pages/LoginPage', () => ({ default: () => null }))
vi.mock('../src/pages/SettingsPage', () => ({ default: () => null }))
vi.mock('../src/pages/JoinSharedLabelPage', () => ({ default: () => null }))
vi.mock('../src/pages/DPDPPage', () => ({ default: () => null }))
vi.mock('../src/pages/PrivacyPage', () => ({ default: () => null }))
vi.mock('../src/pages/TermsPage', () => ({ default: () => null }))
vi.mock('../src/pages/TermsAndConditionsPage', () => ({ default: () => null }))
vi.mock('../src/components/LoadingScreen', () => ({ default: () => null }))
vi.mock('../src/components/TermsAgreementModal', () => ({ default: () => null }))
vi.mock('../sm/typingCaret', () => ({ setupTypingCaret: () => () => {} }))

vi.mock('../src/ThemeContext', () => ({
  useTheme: () => ({ isThemeReady: true, styleModeChanging: false, styleMode: 'minimal' }),
}))

vi.mock('../src/FeatureFlagContext', () => {
  const isEnabled = (id) => shared.flags[id] !== false
  return { useFeatureFlags: () => ({ flags: {}, isEnabled }) }
})

vi.mock('../src/lib/db', () => ({
  getDb: () => new Proxy({}, { get: () => vi.fn(() => vi.fn()) }),
}))

import App from '../src/App'
import { onAuthStateChanged } from 'firebase/auth'

let intervalSpy

/** The delay of the newest timer interval. */
const tickDelay = () => intervalSpy.mock.calls.at(-1)?.[1]

async function renderWithRunningTimer() {
  await act(async () => {
    render(<App />)
  })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000)
  })
  // The first render has no user, so the router sits on /login. Move it to /app like a real redirect would.
  await act(async () => {
    window.history.pushState({}, '', '/app')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  act(() => {
    shared.props.timerApi.handleTimerStart()
  })
}

describe('timer tick rate', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    intervalSpy = vi.spyOn(window, 'setInterval')
    shared.props = {}
    shared.flags = {}
    window.history.pushState({}, '', '/app')
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, cb) => {
      Promise.resolve().then(() => cb({ uid: 'u1', email: 'u1@test.com' }))
      return vi.fn()
    })
  })

  afterEach(() => {
    intervalSpy.mockRestore()
    vi.useRealTimers()
  })

  it('ticks once a second on the links tab', async () => {
    await renderWithRunningTimer()
    expect(tickDelay()).toBe(1000)
  })

  it('ticks every 40 ms on the timer tab and goes back when the user leaves it', async () => {
    await renderWithRunningTimer()

    act(() => shared.props.setActiveTab(4))
    expect(tickDelay()).toBe(40)

    act(() => shared.props.setActiveTab(0))
    expect(tickDelay()).toBe(1000)
  })

  it('finds the timer tab when a tab before it is switched off', async () => {
    shared.flags = { prompts: false }
    await renderWithRunningTimer()

    act(() => shared.props.setActiveTab(3))
    expect(tickDelay()).toBe(40)
  })

  it('ticks every 40 ms while the terminal is open', async () => {
    await renderWithRunningTimer()

    act(() => shared.props.setTerminalVisible(true))
    expect(tickDelay()).toBe(40)
  })

  it('shows the elapsed time as soon as the timer tab opens', async () => {
    await renderWithRunningTimer()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5400)
    })

    act(() => shared.props.setActiveTab(4))
    expect(shared.props.timerApi.timerDisplayMs).toBe(5400)
  })

  it('shows one message at zero, until it is dismissed', async () => {
    await renderWithRunningTimer()
    act(() => { shared.props.timerApi.startTimerCountdown(1) })
    expect(screen.queryByRole('alert')).toBeNull()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(61 * 1000)
    })
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('countdown finished at')

    fireEvent.click(screen.getByRole('button', { name: '[ dismiss ]' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
