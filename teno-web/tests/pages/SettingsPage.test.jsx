import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: { uid: 'auth-user' } },
  db: {},
}))

vi.mock('firebase/auth', () => ({
  EmailAuthProvider: { credential: vi.fn() },
  reauthenticateWithCredential: vi.fn(),
  updatePassword: vi.fn(),
}))

vi.mock('../../src/api/user', () => ({
  deleteUserAccount: vi.fn(),
}))

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({
    theme: 'dark',
    styleMode: 'minimal',
    setTheme: vi.fn(),
    setStyleMode: vi.fn(),
  }),
}))

vi.mock('../../src/FeatureFlagContext', () => ({
  useFeatureFlags: () => ({
    flags: {},
    isEnabled: () => true,
    setFlag: vi.fn(),
  }),
}))

import SettingsPage from '../../src/pages/SettingsPage'
import { auth } from '../../src/firebase'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { deleteUserAccount } from '../../src/api/user'
import { getUiConfig } from '../../src/utils/uiConfig'

const ui = getUiConfig('minimal')
const user = { uid: 'u1', email: 'una@test.com', displayName: 'Una Test' }
const credentialSentinel = { credential: 'sentinel' }

let alertSpy
let consoleErrorSpy

beforeEach(() => {
  vi.mocked(EmailAuthProvider.credential).mockReturnValue(credentialSentinel)
  vi.mocked(reauthenticateWithCredential).mockResolvedValue(undefined)
  vi.mocked(updatePassword).mockResolvedValue(undefined)
  vi.mocked(deleteUserAccount).mockResolvedValue(undefined)
  alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
  consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  alertSpy.mockRestore()
  consoleErrorSpy.mockRestore()
})

const renderPage = (onLogout = vi.fn()) => {
  render(
    <MemoryRouter>
      <SettingsPage user={user} onLogout={onLogout} />
    </MemoryRouter>
  )
  return { onLogout }
}

describe('SettingsPage support contact', () => {
  it('opens no mail to a placeholder address', () => {
    renderPage()

    expect(screen.getByText(/TODO: verify support email/)).toBeInTheDocument()
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull()
  })
})

const openPasswordModal = async (userEventInstance) => {
  await userEventInstance.click(screen.getByRole('button', { name: ui.settings.changePassword }))
}

const fillPasswordForm = async (userEventInstance, { current = '', next = '', confirm = '' }) => {
  if (current) await userEventInstance.type(screen.getByPlaceholderText('current password'), current)
  if (next) await userEventInstance.type(screen.getByPlaceholderText('new password'), next)
  if (confirm) await userEventInstance.type(screen.getByPlaceholderText('confirm new password'), confirm)
}

describe('SettingsPage password change', () => {
  it('empty password fields show an error', async () => {
    const userEventInstance = userEvent.setup()
    renderPage()

    await openPasswordModal(userEventInstance)
    await userEventInstance.click(screen.getByRole('button', { name: 'save' }))

    expect(await screen.findByText('fill in all password fields.')).toBeInTheDocument()
    expect(reauthenticateWithCredential).not.toHaveBeenCalled()
    expect(updatePassword).not.toHaveBeenCalled()
  })

  it('mismatched new passwords show an error', async () => {
    const userEventInstance = userEvent.setup()
    renderPage()

    await openPasswordModal(userEventInstance)
    await fillPasswordForm(userEventInstance, {
      current: 'oldpass123',
      next: 'Newpass123!',
      confirm: 'newpass124',
    })
    await userEventInstance.click(screen.getByRole('button', { name: 'save' }))

    expect(await screen.findByText('new passwords do not match.')).toBeInTheDocument()
    expect(reauthenticateWithCredential).not.toHaveBeenCalled()
    expect(updatePassword).not.toHaveBeenCalled()
  })

  it('new password under 8 characters shows an error', async () => {
    const userEventInstance = userEvent.setup()
    renderPage()

    await openPasswordModal(userEventInstance)
    await fillPasswordForm(userEventInstance, {
      current: 'oldpass123',
      next: 'short7x',
      confirm: 'short7x',
    })
    await userEventInstance.click(screen.getByRole('button', { name: 'save' }))

    expect(await screen.findByText('password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character.')).toBeInTheDocument()
    expect(reauthenticateWithCredential).not.toHaveBeenCalled()
    expect(updatePassword).not.toHaveBeenCalled()
  })

  it('a long but weak new password is refused', async () => {
    const userEventInstance = userEvent.setup()
    renderPage()

    await openPasswordModal(userEventInstance)
    await fillPasswordForm(userEventInstance, {
      current: 'oldpass123',
      next: 'weakpassword',
      confirm: 'weakpassword',
    })
    await userEventInstance.click(screen.getByRole('button', { name: 'save' }))

    expect(await screen.findByText(/include an uppercase letter/)).toBeInTheDocument()
    expect(updatePassword).not.toHaveBeenCalled()
  })

  it('valid input reauthenticates and updates the password', async () => {
    const userEventInstance = userEvent.setup()
    renderPage()

    await openPasswordModal(userEventInstance)
    await fillPasswordForm(userEventInstance, {
      current: 'oldpass123',
      next: 'Newpass123!',
      confirm: 'Newpass123!',
    })
    await userEventInstance.click(screen.getByRole('button', { name: 'save' }))

    expect(await screen.findByText('password updated.')).toBeInTheDocument()
    expect(EmailAuthProvider.credential).toHaveBeenCalledWith('una@test.com', 'oldpass123')
    expect(reauthenticateWithCredential).toHaveBeenCalledWith(auth.currentUser, credentialSentinel)
    expect(updatePassword).toHaveBeenCalledWith(auth.currentUser, 'Newpass123!')
    expect(vi.mocked(reauthenticateWithCredential).mock.invocationCallOrder[0])
      .toBeLessThan(vi.mocked(updatePassword).mock.invocationCallOrder[0])
    expect(screen.getByPlaceholderText('current password')).toHaveValue('')
    expect(screen.getByPlaceholderText('new password')).toHaveValue('')
    expect(screen.getByPlaceholderText('confirm new password')).toHaveValue('')
  })
})

describe('SettingsPage account deletion', () => {
  const passwordField = () => screen.getByLabelText('password to confirm deletion')

  const fillDeleteForm = async (userEventInstance) => {
    await userEventInstance.type(screen.getByPlaceholderText('Type DELETE to confirm'), 'DELETE')
    await userEventInstance.type(passwordField(), 'pw')
  }

  it('the delete button stays disabled until DELETE and the password are typed', async () => {
    const userEventInstance = userEvent.setup()
    renderPage()

    const deleteButton = screen.getByRole('button', { name: 'Delete Account' })
    const confirmInput = screen.getByPlaceholderText('Type DELETE to confirm')
    expect(passwordField()).toHaveAttribute('type', 'password')
    expect(passwordField()).toHaveAttribute('autocomplete', 'current-password')

    await userEventInstance.type(confirmInput, 'DELETE')
    expect(deleteButton).toBeDisabled()

    await userEventInstance.type(passwordField(), 'pw')
    expect(deleteButton).toBeEnabled()

    await userEventInstance.type(confirmInput, 'X')
    expect(deleteButton).toBeDisabled()
  })

  it('passes the password on and signs out after a delete', async () => {
    const userEventInstance = userEvent.setup()
    const { onLogout } = renderPage()

    await fillDeleteForm(userEventInstance)
    await userEventInstance.click(screen.getByRole('button', { name: 'Delete Account' }))

    await waitFor(() => expect(onLogout).toHaveBeenCalled())
    expect(deleteUserAccount).toHaveBeenCalledWith('pw')
  })

  it('explains a stale sign-in in words, not as an error code', async () => {
    const userEventInstance = userEvent.setup()
    renderPage()
    vi.mocked(deleteUserAccount).mockRejectedValue(new Error('recent-login-required'))

    await fillDeleteForm(userEventInstance)
    await userEventInstance.click(screen.getByRole('button', { name: 'Delete Account' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('log out, log in again')
    expect(alert).not.toHaveTextContent('recent-login-required')
  })

  it.each([
    ['auth/wrong-password', 'current password is incorrect.'],
    ['auth/invalid-credential', 'current password is incorrect.'],
    [undefined, 'failed to delete account: boom'],
  ])('a failed delete (%s) shows the reason on the page and re-enables the button', async (code, message) => {
    const userEventInstance = userEvent.setup()
    const { onLogout } = renderPage()

    let rejectDelete
    vi.mocked(deleteUserAccount).mockImplementation(
      () => new Promise((_resolve, reject) => { rejectDelete = reject })
    )

    await fillDeleteForm(userEventInstance)
    await userEventInstance.click(screen.getByRole('button', { name: 'Delete Account' }))
    expect(await screen.findByRole('button', { name: 'Deleting...' })).toBeDisabled()

    rejectDelete(Object.assign(new Error('boom'), { code }))

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('button', { name: 'Delete Account' })).toBeEnabled()
    expect(alertSpy).not.toHaveBeenCalled()
    expect(onLogout).not.toHaveBeenCalled()
  })
})
