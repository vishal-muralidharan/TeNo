import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'

vi.mock('../src/firebase', () => ({ auth: { __auth: true }, db: { __db: true } }))

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  query: vi.fn(),
  doc: (_db, ...segments) => ({ path: segments.join('/') }),
  onSnapshot: vi.fn(),
  addDoc: vi.fn(),
  deleteDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  increment: vi.fn(),
}))

vi.mock('../src/pages/LoginPage', () => ({ default: () => null }))
vi.mock('../src/pages/DashboardPage', () => ({ default: () => null }))
vi.mock('../src/pages/SettingsPage', () => ({ default: () => null }))
vi.mock('../src/pages/JoinSharedLabelPage', () => ({ default: () => null }))
vi.mock('../src/pages/DPDPPage', () => ({ default: () => null }))
vi.mock('../src/pages/PrivacyPage', () => ({ default: () => null }))
vi.mock('../src/pages/TermsPage', () => ({ default: () => null }))
vi.mock('../src/pages/TermsAndConditionsPage', () => ({ default: () => null }))
vi.mock('../src/components/LoadingScreen', () => ({ default: () => null }))
vi.mock('../src/components/TermsAgreementModal', () => ({ default: ({ profileName }) => `terms for ${profileName}` }))
vi.mock('../sm/typingCaret', () => ({ setupTypingCaret: () => () => {} }))

vi.mock('../src/ThemeContext', () => ({
  useTheme: () => ({ isThemeReady: true, styleModeChanging: false, styleMode: 'minimal' }),
}))

vi.mock('../src/FeatureFlagContext', () => ({
  useFeatureFlags: () => ({ flags: {}, isEnabled: () => true }),
}))

// Every data-layer subscription is a no-op that returns an unsubscribe function.
vi.mock('../src/lib/db', () => ({
  getDb: () =>
    new Proxy({}, { get: () => vi.fn(() => vi.fn()) }),
}))

import App from '../src/App'
import { termsConsentFields } from '../src/lib/legal'
import { onAuthStateChanged } from 'firebase/auth'
import { onSnapshot } from 'firebase/firestore'

let authCallback
let authUnsubscribe
let profileUnsubs

beforeEach(() => {
  authUnsubscribe = vi.fn()
  profileUnsubs = []
  authCallback = undefined
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, cb) => {
    authCallback = cb
    return authUnsubscribe
  })
  vi.mocked(onSnapshot).mockImplementation((ref) => {
    const unsub = vi.fn()
    unsub.path = ref.path
    profileUnsubs.push(unsub)
    return unsub
  })
})

const signIn = async (uid) => {
  await act(async () => {
    await authCallback({ uid, email: `${uid}@test.com` })
  })
}

const profileUnsubFor = (uid) => profileUnsubs.find((u) => u.path === `users/${uid}`)

describe('App profile listener', () => {
  it('signing in twice unsubscribes the first profile listener', async () => {
    render(<App />)
    await signIn('u1')
    const first = profileUnsubFor('u1')
    expect(first).toBeDefined()
    expect(first).not.toHaveBeenCalled()

    await signIn('u2')
    expect(first).toHaveBeenCalledTimes(1)
    expect(profileUnsubFor('u2')).not.toHaveBeenCalled()
  })

  it('signing out unsubscribes the profile listener and clears teno_session', async () => {
    render(<App />)
    await signIn('u1')
    const profileCall = vi.mocked(onSnapshot).mock.calls.find((c) => c[0].path === 'users/u1')
    act(() => profileCall[1]({ exists: () => true, data: () => ({ name: 'Alice' }) }))
    expect(localStorage.getItem('teno_session')).not.toBeNull()

    await act(async () => {
      await authCallback(null)
    })
    expect(profileUnsubFor('u1')).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('teno_session')).toBeNull()
  })

  it('unmount unsubscribes both listeners', async () => {
    const { unmount } = render(<App />)
    await signIn('u1')
    unmount()
    expect(profileUnsubFor('u1')).toHaveBeenCalledTimes(1)
    expect(authUnsubscribe).toHaveBeenCalledTimes(1)
  })

  it('asks for the terms again only when the accepted version is not the current one', async () => {
    window.history.replaceState({}, '', '/app') // the dialog stays off the login page
    const { container } = render(<App />)
    await signIn('u1')
    const profileCall = vi.mocked(onSnapshot).mock.calls.findLast((c) => c[0].path === 'users/u1')
    const sendProfile = (data) => act(() => profileCall[1]({ exists: () => true, data: () => ({ name: 'Alice', ...data }) }))

    sendProfile(termsConsentFields())
    expect(container).not.toHaveTextContent('terms for')
    sendProfile({ ...termsConsentFields(), termsVersion: '2020-01-01' })
    expect(container).toHaveTextContent('terms for Alice')
    sendProfile(termsConsentFields())
    expect(container).not.toHaveTextContent('terms for')
  })
})
