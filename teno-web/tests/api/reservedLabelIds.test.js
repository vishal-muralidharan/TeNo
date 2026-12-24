/**
 * api/reservedLabelIds.test.js
 *
 * Private items carry the label id default_<uid>, which has no label document.
 * A label document with such an id must never let the API touch those items.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('firebase-admin/app', () => ({
  getApps: vi.fn(() => [{}]),
  initializeApp: vi.fn(),
  cert: vi.fn(),
}))

vi.mock('firebase-admin/auth', () => {
  const verifyIdToken = vi.fn(async () => ({ uid: 'attacker', name: 'A', email: 'a@example.com' }))
  return { getAuth: vi.fn(() => ({ verifyIdToken })) }
})

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: vi.fn(),
  FieldValue: {
    arrayUnion: vi.fn(),
    arrayRemove: vi.fn(),
    delete: vi.fn(),
    serverTimestamp: vi.fn(),
  },
}))

vi.mock('dotenv', () => ({ config: vi.fn() }))

import { getFirestore } from 'firebase-admin/firestore'
import joinLabel from '../../api/joinLabel'
import removeMember from '../../api/removeMember'

const ID = 'default_victim'

function setupDb() {
  const batch = { update: vi.fn(), commit: vi.fn() }
  const snap = {
    id: ID,
    exists: true,
    ref: {},
    data: () => ({ ownerId: 'attacker', isShared: true, memberUids: ['attacker'], members: { victim: {} } }),
  }
  const items = { get: vi.fn(async () => ({ docs: [{ ref: {}, data: () => ({ memberUids: ['victim'] }) }] })) }
  const db = {
    batch: vi.fn(() => batch),
    collection: vi.fn((name) => {
      // The join rate limit reads this first: no earlier failed lookups.
      if (name === 'rate_limits') {
        return { doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false, data: () => undefined })) })) }
      }
      if (name === 'labels') {
        return {
          doc: vi.fn(() => ({ get: vi.fn(async () => snap) })),
          where: vi.fn(() => ({ limit: vi.fn(() => ({ get: vi.fn(async () => ({ empty: false, docs: [snap] })) })) })),
        }
      }
      return { where: vi.fn(() => items) }
    }),
  }
  vi.mocked(getFirestore).mockReturnValue(db)
  return { batch }
}

async function call(handler, body) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
  await handler({ method: 'POST', headers: {}, body }, res)
  return res
}

describe('reserved private label ids', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('joinLabel treats such a label as an invalid invite and writes nothing', async () => {
    const { batch } = setupDb()
    const res = await call(joinLabel, { inviteToken: 'planted-token', idToken: 'tok' })

    expect(res.status).toHaveBeenCalledWith(404)
    expect(batch.update).not.toHaveBeenCalled()
    expect(batch.commit).not.toHaveBeenCalled()
  })

  it('removeMember treats such a label as not found and writes nothing', async () => {
    const { batch } = setupDb()
    const res = await call(removeMember, { labelId: ID, targetUid: 'victim', idToken: 'tok' })

    expect(res.status).toHaveBeenCalledWith(404)
    expect(batch.update).not.toHaveBeenCalled()
    expect(batch.commit).not.toHaveBeenCalled()
  })
})
