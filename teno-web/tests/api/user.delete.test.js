/**
 * api/user.delete.test.js
 *
 * The client signs in again with the password before it asks the server to delete the account.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const state = vi.hoisted(() => ({ order: [] }))
const user = vi.hoisted(() => ({
  email: 'me@example.com',
  getIdToken: vi.fn(),
}))

vi.mock('../../src/firebase', () => ({ auth: { currentUser: user }, db: {} }))
vi.mock('firebase/auth', () => ({
  EmailAuthProvider: { credential: vi.fn((email, password) => ({ email, password })) },
  reauthenticateWithCredential: vi.fn(),
}))

import { reauthenticateWithCredential } from 'firebase/auth'
import { deleteUserAccount } from '../../src/api/user'

describe('deleteUserAccount', () => {
  beforeEach(() => {
    state.order = []
    user.getIdToken.mockReset().mockImplementation(async () => { state.order.push('token'); return 'fresh' })
    vi.mocked(reauthenticateWithCredential).mockReset().mockImplementation(async () => { state.order.push('reauth') })
    vi.stubGlobal('fetch', vi.fn(async () => {
      state.order.push('fetch')
      return { headers: new Headers({ 'content-type': 'application/json' }), ok: true, json: async () => ({ success: true }) }
    }))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('signs in again, takes a new token, then calls the server', async () => {
    await expect(deleteUserAccount('pw')).resolves.toEqual({ success: true })
    expect(reauthenticateWithCredential).toHaveBeenCalledWith(user, { email: 'me@example.com', password: 'pw' })
    expect(user.getIdToken).toHaveBeenCalledWith(true)
    expect(state.order).toEqual(['reauth', 'token', 'fetch'])
    expect(fetch).toHaveBeenCalledWith('/api/delete-account', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer fresh' }),
    }))
  })

  it('does not call the server with a wrong password', async () => {
    vi.mocked(reauthenticateWithCredential).mockRejectedValue(Object.assign(new Error('no'), { code: 'auth/invalid-credential' }))
    await expect(deleteUserAccount('bad')).rejects.toMatchObject({ code: 'auth/invalid-credential' })
    expect(fetch).not.toHaveBeenCalled()
  })
})
