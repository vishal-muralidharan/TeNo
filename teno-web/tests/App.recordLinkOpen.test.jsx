import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'

const shared = vi.hoisted(() => ({
  api: { updateEntry: vi.fn(), updateLink: vi.fn() },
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

vi.mock('../src/FeatureFlagContext', () => ({
  useFeatureFlags: () => ({ flags: {}, isEnabled: () => true }),
}))

// Named methods are spies the test can read. Every other data-layer call is a no-op that returns an unsubscribe function.
vi.mock('../src/lib/db', () => ({
  getDb: () =>
    new Proxy(shared.api, {
      get: (target, key) => (key in target ? target[key] : vi.fn(() => vi.fn())),
    }),
}))

import App from '../src/App'
import { onAuthStateChanged } from 'firebase/auth'

beforeEach(() => {
  shared.api.updateEntry.mockReset()
  shared.api.updateLink.mockReset()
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
  expect(typeof shared.props.recordLinkOpen).toBe('function')
}

describe('App recordLinkOpen', () => {
  it('an open from cart_items calls updateEntry with cart_items', async () => {
    await renderSignedIn()
    await act(async () => {
      await shared.props.recordLinkOpen({ collectionName: 'cart_items', link: { id: 'c1' } })
    })
    expect(shared.api.updateEntry).toHaveBeenCalledTimes(1)
    const [collectionName, id, payload] = shared.api.updateEntry.mock.calls[0]
    expect(collectionName).toBe('cart_items')
    expect(id).toBe('c1')
    expect(payload.clickCount).toEqual({ __increment: 1 })
    expect(payload.lastClickedAt).toEqual({ _type: 'serverTimestamp' })
    expect(shared.api.updateLink).not.toHaveBeenCalled()
  })

  it('an open from saved_links calls updateEntry with saved_links', async () => {
    await renderSignedIn()
    await act(async () => {
      await shared.props.recordLinkOpen({ collectionName: 'saved_links', link: { id: 'l1' } })
    })
    expect(shared.api.updateEntry).toHaveBeenCalledTimes(1)
    expect(shared.api.updateEntry.mock.calls[0][0]).toBe('saved_links')
    expect(shared.api.updateEntry.mock.calls[0][1]).toBe('l1')
    expect(shared.api.updateLink).not.toHaveBeenCalled()
  })
})
