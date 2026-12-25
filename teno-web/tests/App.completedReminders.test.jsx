/** Completed reminders and bought cart items stay out of the terminal, the counts and the alerts. */

import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act, screen } from '@testing-library/react'

const shared = vi.hoisted(() => ({
  api: { subscribeCart: vi.fn(), subscribeReminders: vi.fn(), completeReminder: vi.fn(), deleteAllReminders: vi.fn(), restoreReminders: vi.fn(), deleteReminder: vi.fn() },
  props: {},
}))

vi.mock('../src/firebase', () => ({ auth: { __auth: true }, db: { __db: true } }))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  serverTimestamp: () => ({ _type: 'serverTimestamp' }),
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

// The dashboard page receives recordLinkOpen from App, so the mock keeps the props.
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

// One stable function, as in the real context. A new one on each render would subscribe again without end.
vi.mock('../src/FeatureFlagContext', () => {
  const context = { flags: {}, isEnabled: () => true }
  return { useFeatureFlags: () => context }
})

// Named methods are spies the test can read. Every other data-layer call is a no-op that returns an unsubscribe function.
vi.mock('../src/lib/db', () => ({
  getDb: () =>
    new Proxy(shared.api, {
      get: (target, key) => (key in target ? target[key] : vi.fn(() => vi.fn())),
    }),
}))

import App from '../src/App'
import { onAuthStateChanged } from 'firebase/auth'

const past = { toMillis: () => 1000 }
const ITEMS = [
  { id: 'open', text: 'Open', createdAt: past },
  { id: 'done', text: 'Done', createdAt: past, dueAt: past, completedAt: past },
]

beforeEach(() => {
  localStorage.clear()
  Object.values(shared.api).forEach((spy) => spy.mockReset())
  shared.api.subscribeReminders.mockImplementation((callback) => {
    callback({ docs: ITEMS.map((item) => ({ id: item.id, data: () => item })) })
    return vi.fn()
  })
  shared.api.subscribeCart.mockImplementation((callback) => {
    callback({ docs: ['wanted', 'bought'].map((id) => ({ id, data: () => ({ nickname: id, boughtAt: id === 'bought' ? past : null }) })) })
    return vi.fn()
  })
  shared.props = {}
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, cb) => {
    Promise.resolve().then(() => cb({ uid: 'u1', email: 'u1@test.com' }))
    return vi.fn()
  })
})

const renderSignedIn = async () => {
  await act(async () => {
    render(<App />)
  })
  // The first render has no user, so the router sits on /login. Move it to /app like a real redirect would.
  await act(async () => {
    window.history.pushState({}, '', '/app')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  expect(typeof shared.props.completeReminderByIndex).toBe('function')
}

describe('App and completed reminders', () => {
  it('passes on active reminders only, and does not alert for a completed one', async () => {
    await renderSignedIn()
    expect(shared.props.reminders.map((reminder) => reminder.id)).toEqual(['open'])
    expect(screen.queryByText(/reminder due/i)).toBeNull()
  })

  it('passes on cart items that are still to buy only', async () => {
    await renderSignedIn()
    expect(shared.props.cartItems.map((item) => item.id)).toEqual(['wanted'])
  })

  it('"rm done" completes instead of deleting', async () => {
    await renderSignedIn()
    await expect(shared.props.completeReminderByIndex(0)).resolves.toMatchObject({ ok: true })
    expect(shared.api.completeReminder).toHaveBeenCalledWith('open')
    expect(shared.api.deleteReminder).not.toHaveBeenCalled()
  })

  it('"rm done" reports a failed save', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    shared.api.completeReminder.mockRejectedValue(new Error('denied'))
    await renderSignedIn()
    await expect(shared.props.completeReminderByIndex(0)).resolves.toEqual({ ok: false, message: 'could not save, try again.' })
    error.mockRestore()
  })

  it('"rm nuke" leaves completed reminders alone', async () => {
    await renderSignedIn()
    await shared.props.deleteAllReminders()
    expect(shared.api.deleteAllReminders).toHaveBeenCalledWith(['open'])
  })

  it('"rm nuke" leaves shared reminders alone', async () => {
    const teamItem = { id: 'team', text: 'Team', createdAt: past, labelId: 'L1', ownerId: 'u2' }
    const send = (items) => shared.api.subscribeReminders.mockImplementation((callback) => {
      callback({ docs: items.map((item) => ({ id: item.id, data: () => item })) })
      return vi.fn()
    })
    send([...ITEMS, teamItem])
    await renderSignedIn()
    await act(async () => { await shared.props.deleteAllReminders() })
    expect(shared.api.deleteAllReminders).toHaveBeenCalledExactlyOnceWith(['open'])
  })

  it('counts only opens of the user\'s own links', async () => {
    shared.api.updateEntry = vi.fn(async () => {})
    await renderSignedIn()
    await shared.props.recordLinkOpen({ collectionName: 'saved_links', link: { id: 'x', ownerId: 'u2', labelId: 'L1' } })
    expect(shared.api.updateEntry).not.toHaveBeenCalled()
    await shared.props.recordLinkOpen({ collectionName: 'saved_links', link: { id: 'y' } })
    expect(shared.api.updateEntry).toHaveBeenCalledWith('saved_links', 'y', expect.anything())
    delete shared.api.updateEntry
  })

  it('terminal deletes offer an undo, and say when they fail', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await renderSignedIn()
    await act(async () => { await shared.props.deleteAllReminders() })
    await act(async () => { screen.getByRole('button', { name: '[ undo ]' }).click() })
    expect(shared.api.restoreReminders).toHaveBeenCalledWith([ITEMS[0]])

    shared.api.deleteAllReminders.mockRejectedValue(new Error('denied'))
    let result
    await act(async () => { result = await shared.props.deleteAllReminders() })
    expect(result).toEqual({ ok: false, message: 'could not delete, try again.' })
    error.mockRestore()
  })
})
