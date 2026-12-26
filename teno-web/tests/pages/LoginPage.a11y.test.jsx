import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: null },
  db: {},
}))

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  updateProfile: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  doc: vi.fn(),
  setDoc: vi.fn(),
}))

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

import LoginPage from '../../src/pages/LoginPage'
import { sendPasswordResetEmail } from 'firebase/auth'

const renderLogin = () =>
  render(
    <MemoryRouter>
      <LoginPage user={null} loadingAuth={false} />
    </MemoryRouter>
  )

const textbox = (name) => screen.getByRole('textbox', { name })
const field = (name) => screen.getByLabelText(name, { exact: true, selector: 'input' })

beforeEach(() => {
  vi.mocked(sendPasswordResetEmail).mockResolvedValue(undefined)
})

describe('LoginPage fields have names and autocomplete values', () => {
  it('every textbox is found by getByRole with a name on the sign-in form', () => {
    renderLogin()

    expect(textbox('email')).toHaveAttribute('autocomplete', 'email')
    expect(field('password')).toHaveAttribute('autocomplete', 'current-password')
  })

  it('every textbox is found by getByRole with a name on the register form', () => {
    renderLogin()
    fireEvent.click(screen.getByText('Need an account? Register'))

    expect(textbox('full name')).toHaveAttribute('autocomplete', 'name')
    expect(textbox('email')).toHaveAttribute('autocomplete', 'email')
    expect(field('password')).toHaveAttribute('autocomplete', 'new-password')
    expect(field('confirm password')).toHaveAttribute('autocomplete', 'new-password')
  })

  it('the links under the fields are buttons that do not submit the form', () => {
    renderLogin()
    for (const [name, next] of [
      ['Need an account? Register', 'Already have an account? Log in'],
      ['Already have an account? Log in', 'Forgot password?'],
      ['Forgot password?', 'Back to log in'],
      ['Back to log in', 'Forgot password?'],
    ]) {
      const link = screen.getByRole('button', { name })
      expect(link).toHaveAttribute('type', 'button')
      fireEvent.click(link)
      expect(screen.getByRole('button', { name: next })).toBeInTheDocument()
    }
  })

  it('the reset form field has a name and the reset message makes no time claim', async () => {
    const { container } = renderLogin()
    fireEvent.click(screen.getByText('Forgot password?'))

    const email = textbox('enter your email')
    expect(email).toHaveAttribute('autocomplete', 'email')
    fireEvent.change(email, { target: { value: 'una@test.com' } })
    fireEvent.submit(container.querySelector('form'))

    await waitFor(() =>
      expect(container).toHaveTextContent('check your spam folder for the password reset link.')
    )
    expect(container).not.toHaveTextContent(/minutes/i)
  })
})
