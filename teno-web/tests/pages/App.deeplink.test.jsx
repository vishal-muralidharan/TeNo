/**
 * pages/App.deeplink.test.jsx
 *
 * A signed-in user who loads a protected page directly stays on it.
 */

import React from 'react'
import { act, render } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { onAuthStateChanged } from 'firebase/auth'
import App from '../../src/App'

vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))
vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal', theme: 'dark', isThemeReady: true, styleModeChanging: false, initializeTheme: vi.fn() }),
}))
vi.mock('../../src/pages/SettingsPage', () => ({ default: () => <p>settings page</p> }))
vi.mock('../../sm/typingCaret', () => ({ setupTypingCaret: () => () => {} }))

describe('App deep links', () => {
  it('waits for sign-in before it redirects', async () => {
    let signedIn
    vi.mocked(onAuthStateChanged).mockImplementation((auth, callback) => {
      signedIn = callback
      return () => {}
    })
    window.history.pushState({}, '', '/settings')

    render(<App />)
    expect(window.location.pathname).toBe('/settings')

    await act(async () => signedIn({ uid: 'u', email: 'u@example.com' }))
    expect(window.location.pathname).toBe('/settings')
  })
})
