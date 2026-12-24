import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: { reload: vi.fn().mockResolvedValue(undefined) } },
  db: { __db: true },
}))

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  updateProfile: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  serverTimestamp: () => ({ _type: 'serverTimestamp' }),
  doc: (_db, ...segments) => ({ path: segments.join('/') }),
  setDoc: vi.fn(),
}))

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

import LoginPage from '../../src/pages/LoginPage'
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth'
import { setDoc } from 'firebase/firestore'

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(createUserWithEmailAndPassword).mockResolvedValue({ user: { uid: 'u1' } })
  vi.mocked(updateProfile).mockResolvedValue(undefined)
  vi.mocked(setDoc).mockResolvedValue(undefined)
})

// Opens the register view and fills every field with valid values.
const openRegisterAndFill = () => {
  const view = render(
    <MemoryRouter>
      <LoginPage user={null} loadingAuth={false} />
    </MemoryRouter>
  )
  fireEvent.click(screen.getByText('Need an account? Register'))
  fireEvent.change(screen.getByPlaceholderText('Full Name'), { target: { value: 'Una Test' } })
  fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'una@test.com' } })
  fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'Str0ng!Pass' } })
  fireEvent.change(screen.getByPlaceholderText('Confirm Password'), { target: { value: 'Str0ng!Pass' } })
  return view
}

const submit = (container) => fireEvent.submit(container.querySelector('form'))

describe('LoginPage terms consent', () => {
  it('register is blocked and no Firebase call is made without the checkbox', async () => {
    const { container } = openRegisterAndFill()

    submit(container)

    expect(await screen.findByText('Please accept the terms to continue.')).toBeInTheDocument()
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled()
    expect(setDoc).not.toHaveBeenCalled()
  })

  it('register with the checkbox writes agreed_to_terms, termsAcceptedAt and termsVersion', async () => {
    const { container } = openRegisterAndFill()

    fireEvent.click(screen.getByRole('checkbox'))
    submit(container)

    await waitFor(() => expect(setDoc).toHaveBeenCalledTimes(1))
    const [ref, data] = vi.mocked(setDoc).mock.calls[0]
    expect(ref.path).toBe('users/u1')
    expect(data.agreed_to_terms).toBe(true)
    expect(typeof data.termsAcceptedAt).toBe('string')
    expect(Number.isNaN(Date.parse(data.termsAcceptedAt))).toBe(false)
    expect(typeof data.termsVersion).toBe('string')
    expect(data.termsVersion.length).toBeGreaterThan(0)
  })

  it('the three legal links are present', () => {
    const { container } = openRegisterAndFill()

    for (const href of ['/terms', '/terms-and-conditions', '/privacy']) {
      const link = container.querySelector(`a[href="${href}"]`)
      expect(link, `link to ${href}`).not.toBeNull()
      expect(link.getAttribute('rel')).toContain('noopener')
    }
  })
})
