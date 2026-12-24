/**
 * api/delete-account.reauth.test.js
 *
 * Deleting an account needs a token from a recent sign-in that has not been revoked.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const state = vi.hoisted(() => ({ auth: null }))
const deleteUserData = vi.hoisted(() => vi.fn(async () => {}))

vi.mock('../../api/_lib/admin.js', () => ({
  getAdminAuth: () => state.auth,
  getAdminDb: () => ({}),
}))
vi.mock('../../api/_lib/deleteUserData.js', () => ({ deleteUserData }))

import handler from '../../api/delete-account'

const now = () => Math.floor(Date.now() / 1000)

async function call() {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
  await handler({ method: 'POST', headers: { authorization: 'Bearer token' } }, res)
  return { status: res.status.mock.calls[0]?.[0], json: res.json.mock.calls[0]?.[0] }
}

describe('delete-account needs a recent sign-in', () => {
  let errorSpy

  beforeEach(() => {
    deleteUserData.mockClear()
    state.auth = {
      verifyIdToken: vi.fn(async () => ({ uid: 'me', auth_time: now() - 60 })),
      deleteUser: vi.fn(async () => {}),
    }
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => errorSpy.mockRestore())

  it('asks the Auth service whether the token was revoked', async () => {
    await call()
    expect(state.auth.verifyIdToken).toHaveBeenCalledWith('token', true)
  })

  it('proceeds one minute after sign-in', async () => {
    expect((await call()).status).toBe(200)
    expect(state.auth.deleteUser).toHaveBeenCalledWith('me')
  })

  it.each([
    ['ten minutes after sign-in', { uid: 'me', auth_time: now() - 600 }],
    ['when the token has no sign-in time', { uid: 'me' }],
  ])('refuses and deletes nothing %s', async (_name, decoded) => {
    state.auth.verifyIdToken = vi.fn(async () => decoded)
    expect(await call()).toEqual({ status: 401, json: expect.objectContaining({ error: 'recent-login-required' }) })
    expect(deleteUserData).not.toHaveBeenCalled()
    expect(state.auth.deleteUser).not.toHaveBeenCalled()
  })

  it('refuses a revoked token', async () => {
    state.auth.verifyIdToken = vi.fn(async () => {
      throw Object.assign(new Error('revoked'), { code: 'auth/id-token-revoked' })
    })
    expect((await call()).status).toBe(401)
    expect(deleteUserData).not.toHaveBeenCalled()
  })
})
