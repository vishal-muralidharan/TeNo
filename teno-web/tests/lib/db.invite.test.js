/**
 * lib/db.invite.test.js
 *
 * The data layer keeps the invite token in label_invites/{labelId}.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn((_db, ...segments) => ({ path: segments.join('/') })),
  deleteDoc: vi.fn(),
  setDoc: vi.fn(),
  getDoc: vi.fn(),
  Timestamp: { now: () => ({ seconds: 1, nanoseconds: 0 }) },
}))
vi.mock('../../src/firebase', () => ({ db: {} }))

import { deleteDoc, setDoc, getDoc } from 'firebase/firestore'
import { TeNoDatabase } from '../../src/lib/db'

const database = new TeNoDatabase('me', true)

describe('invite token', () => {
  beforeEach(() => vi.clearAllMocks())

  it('reads the stored token', async () => {
    vi.mocked(getDoc).mockResolvedValue({ exists: () => true, data: () => ({ token: 'abc' }) })
    await expect(database.getInviteToken('l1')).resolves.toBe('abc')
    expect(vi.mocked(getDoc).mock.calls[0][0].path).toBe('label_invites/l1')
  })

  it('gives null when there is none', async () => {
    vi.mocked(getDoc).mockResolvedValue({ exists: () => false })
    await expect(database.getInviteToken('l1')).resolves.toBeNull()
  })

  it('stores a token', async () => {
    await database.setInviteToken('l1', 'abc')
    expect(vi.mocked(setDoc)).toHaveBeenCalledWith({ path: 'label_invites/l1' }, { token: 'abc' })
  })

  it('deletes the document for a null token', async () => {
    await database.setInviteToken('l1', null)
    expect(vi.mocked(deleteDoc)).toHaveBeenCalledWith({ path: 'label_invites/l1' })
    expect(vi.mocked(setDoc)).not.toHaveBeenCalled()
  })
})
