import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from '../src/App.jsx'

vi.mock('../src/firebase', () => ({
  auth: {},
  db: {},
}))

// src/lib is a symlink to teno-web/src/lib, so lib/db.js loads the teno-web firebase module.
vi.mock('../../teno-web/src/firebase', () => ({
  auth: {},
  db: {},
}))

vi.mock('firebase/auth', () => ({
  // Signed out: call back with null right away and return an unsubscribe function.
  onAuthStateChanged: vi.fn((_auth, callback) => {
    callback(null)
    return vi.fn()
  }),
  signOut: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  updateProfile: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  EmailAuthProvider: { credential: vi.fn() },
  reauthenticateWithCredential: vi.fn(),
  updatePassword: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  doc: vi.fn(() => ({})),
  // The feature flag listener runs on mount, even when signed out. It returns an unsubscribe function.
  onSnapshot: vi.fn(() => vi.fn()),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  increment: vi.fn(),
  serverTimestamp: vi.fn(),
}))

describe('extension smoke', () => {
  it('shows the login form when signed out', async () => {
    render(<App />)

    const email = await screen.findByPlaceholderText('Email')
    expect(email.getAttribute('type')).toBe('email')

    const password = screen.getByPlaceholderText('Password')
    expect(password.getAttribute('type')).toBe('password')
  })
})
