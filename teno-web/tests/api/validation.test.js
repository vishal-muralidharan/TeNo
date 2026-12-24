/**
 * api/validation.test.js
 *
 * The label endpoints reject bad input with 400 before they touch Firebase, and take the
 * joiner's name and email from the verified account, never from the request body.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const verifyIdToken = vi.hoisted(() => vi.fn())
const getUser = vi.hoisted(() => vi.fn())
const db = vi.hoisted(() => ({ collection: vi.fn(), batch: vi.fn() }))

vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: vi.fn(() => [{}]), cert: vi.fn() }))
vi.mock('firebase-admin/auth', () => ({ getAuth: vi.fn(() => ({ verifyIdToken, getUser })) }))
vi.mock('firebase-admin/firestore', () => ({
  getFirestore: vi.fn(() => db),
  FieldValue: { arrayUnion: vi.fn(), arrayRemove: vi.fn(), delete: vi.fn(), serverTimestamp: vi.fn(() => 'now') },
}))

vi.mock('../../api/_lib/rateLimit.js', () => ({ isLimited: async () => false, recordFailure: async () => {} }))

import joinLabel from '../../api/joinLabel'
import removeMember from '../../api/removeMember'

const call = async (handler, body) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
  await handler({ method: 'POST', body }, res)
  return { status: res.status.mock.calls[0]?.[0], body: res.json.mock.calls[0]?.[0] }
}

const invalid = { status: 400, body: expect.objectContaining({ error: 'Invalid request' }) }

// One shared label with no items; returns what was written to it.
function labelStore() {
  const writes = []
  const labelDoc = { id: 'label-1', ref: {}, data: () => ({ memberUids: ['owner'], name: 'L', type: 'links' }) }
  db.collection.mockImplementation((name) => {
    const rows = name === 'labels' ? [labelDoc] : []
    const query = { where: () => query, limit: () => query, get: async () => ({ empty: rows.length === 0, docs: rows }) }
    return query
  })
  db.batch.mockImplementation(() => ({ update: (ref, data) => writes.push(data), commit: async () => {} }))
  return writes
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  console.error.mockRestore()
})

describe('joinLabel input', () => {
  it.each([
    ['no body', undefined],
    ['no idToken', { inviteToken: 'abc' }],
    ['a blank inviteToken', { inviteToken: '   ', idToken: 't' }],
    ['an object as inviteToken', { inviteToken: { a: 1 }, idToken: 't' }],
    ['an inviteToken over 128 characters', { inviteToken: 'a'.repeat(129), idToken: 't' }],
    ['an idToken over 4096 characters', { inviteToken: 'abc', idToken: 'a'.repeat(4097) }],
  ])('rejects %s', async (_, body) => {
    expect(await call(joinLabel, body)).toEqual(invalid)
    expect(verifyIdToken).not.toHaveBeenCalled()
  })
})

describe('joinLabel member name and email', () => {
  const body = { inviteToken: 'abc', idToken: 't', name: 'Faked Name', email: 'faked@example.com' }
  const member = (writes) => writes.find((data) => data['members.joiner'])['members.joiner']

  it('comes from the token, without another lookup', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'joiner', name: 'Token Name', email: 'token@example.com' })
    const writes = labelStore()
    await call(joinLabel, body)
    expect(member(writes)).toMatchObject({ name: 'Token Name', email: 'token@example.com' })
    expect(getUser).not.toHaveBeenCalled()
  })

  it('comes from the account when the token has none', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'joiner' })
    getUser.mockResolvedValue({ displayName: 'Account Name', email: 'account@example.com' })
    const writes = labelStore()
    await call(joinLabel, body)
    expect(getUser).toHaveBeenCalledWith('joiner')
    expect(member(writes)).toMatchObject({ name: 'Account Name', email: 'account@example.com' })
  })

  it('falls back to placeholders when the account has none', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'joiner' })
    getUser.mockResolvedValue({})
    const writes = labelStore()
    await call(joinLabel, body)
    expect(member(writes)).toMatchObject({ name: 'Unknown User', email: '' })
  })
})

describe('removeMember input', () => {
  const good = { labelId: 'label-1', targetUid: 'member', idToken: 't' }

  it.each([
    ['no body', undefined],
    ['a labelId with a slash', { ...good, labelId: 'a/b/c' }],
    ['a labelId of two dots', { ...good, labelId: '..' }],
    ['a number as targetUid', { ...good, targetUid: 5 }],
    ['a targetUid over 1500 characters', { ...good, targetUid: 'a'.repeat(1501) }],
    ['an idToken over 4096 characters', { ...good, idToken: 'a'.repeat(4097) }],
  ])('rejects %s', async (_, body) => {
    expect(await call(removeMember, body)).toEqual(invalid)
    expect(verifyIdToken).not.toHaveBeenCalled()
  })
})
