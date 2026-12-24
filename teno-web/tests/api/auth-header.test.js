/**
 * api/auth-header.test.js
 *
 * The label endpoints take the ID token from the Authorization header, as delete-account does.
 * A token in the body still works, so tabs that were open before the deploy keep working.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const verifyIdToken = vi.hoisted(() => vi.fn())

vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: vi.fn(() => [{}]), cert: vi.fn() }))
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken }) }))
vi.mock('firebase-admin/firestore', () => ({ getFirestore: () => ({}), FieldValue: {} }))

import joinLabel from '../../api/joinLabel.js'
import removeMember from '../../api/removeMember.js'

const load = () => import('../../api/_lib/auth.js')

const HANDLERS = [
  ['joinLabel', joinLabel, { inviteToken: 'abc' }],
  ['removeMember', removeMember, { labelId: 'l', targetUid: 'u' }],
]

const call = async (handler, { headers, body }) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() }
  await handler({ method: 'POST', headers, body }, res)
  return res.status.mock.calls[0][0]
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  // Stop each handler right after the token check.
  verifyIdToken.mockRejectedValue(new Error('stop'))
})

afterEach(() => {
  console.error.mockRestore()
})

describe('getBearerToken', () => {
  it('reads the Authorization header first, then the body', async () => {
    const { getBearerToken } = await load()
    expect(getBearerToken({ headers: { authorization: 'Bearer from-header' }, body: { idToken: 'from-body' } })).toBe('from-header')
    expect(getBearerToken({ headers: {}, body: { idToken: 'from-body' } })).toBe('from-body')
  })

  it.each([
    ['nothing', { headers: {} }],
    ['no headers and no body', {}],
    ['an empty bearer token', { headers: { authorization: 'Bearer ' } }],
    ['another scheme', { headers: { authorization: 'Basic abc' } }],
  ])('returns null for %s', async (_, req) => {
    const { getBearerToken } = await load()
    expect(getBearerToken(req)).toBeNull()
  })
})

describe.each(HANDLERS)('api/%s token', (_, handler, fields) => {
  it('is taken from the header', async () => {
    await call(handler, { headers: { authorization: 'Bearer header-token' }, body: fields })
    expect(verifyIdToken).toHaveBeenCalledWith('header-token')
  })

  it('is still accepted in the body', async () => {
    await call(handler, { headers: {}, body: { ...fields, idToken: 'body-token' } })
    expect(verifyIdToken).toHaveBeenCalledWith('body-token')
  })

  it('is required', async () => {
    expect(await call(handler, { headers: {}, body: fields })).toBe(400)
    expect(verifyIdToken).not.toHaveBeenCalled()
  })

  it('has a length limit in the header too', async () => {
    expect(await call(handler, { headers: { authorization: `Bearer ${'a'.repeat(4097)}` }, body: fields })).toBe(400)
  })
})
