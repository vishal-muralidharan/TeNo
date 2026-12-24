/**
 * api/joinLabel.invite.test.js
 *
 * joinLabel finds the label through label_invites, and still accepts the older token on the label.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('firebase-admin/app', () => ({
  getApps: vi.fn(() => [{}]),
  initializeApp: vi.fn(),
  cert: vi.fn(),
}))
vi.mock('firebase-admin/auth', () => {
  const verifyIdToken = vi.fn(async () => ({ uid: 'joiner', name: 'J', email: 'j@example.com' }))
  return { getAuth: vi.fn(() => ({ verifyIdToken })) }
})
vi.mock('firebase-admin/firestore', () => ({
  getFirestore: vi.fn(),
  FieldValue: { arrayUnion: (v) => v, serverTimestamp: () => 'now' },
}))

import { getFirestore } from 'firebase-admin/firestore'
import joinLabel from '../../api/joinLabel'

const label = (id) => ({
  id,
  exists: true,
  ref: { path: `labels/${id}` },
  data: () => ({ ownerId: 'owner', isShared: true, memberUids: ['owner'], name: id, type: 'links' }),
})

function setupDb({ invites = {}, labels = [], legacy = {} }) {
  const updated = []
  const failures = []
  const snap = (docs) => ({ empty: docs.length === 0, size: docs.length, docs })
  const byToken = (map) => (field, op, token) => {
    const query = { limit: () => query, get: async () => snap(map[token] ? [map[token]] : []) }
    return query
  }
  const db = {
    collection: (name) => {
      if (name === 'rate_limits') return { doc: () => ({ get: async () => ({ exists: false }) }) }
      if (name === 'label_invites') {
        const docs = Object.fromEntries(Object.entries(invites).map(([token, id]) => [token, { id, data: () => ({ token }) }]))
        return { where: byToken(docs) }
      }
      if (name === 'labels') {
        const map = Object.fromEntries(Object.entries(legacy).map(([token, id]) => [token, label(id)]))
        return {
          where: byToken(map),
          doc: (id) => ({ get: async () => (labels.includes(id) ? label(id) : { id, exists: false }) }),
        }
      }
      return { where: () => ({ get: async () => snap([]) }) }
    },
    batch: () => ({ update: (ref) => updated.push(ref.path), commit: async () => {} }),
    runTransaction: async () => failures.push(1),
  }
  vi.mocked(getFirestore).mockReturnValue(db)
  return { updated, failures }
}

async function join(inviteToken) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() }
  await joinLabel({ method: 'POST', headers: { authorization: 'Bearer t' }, body: { inviteToken } }, res)
  return res
}

describe('joinLabel invite lookup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('joins through label_invites', async () => {
    const { updated } = setupDb({ invites: { fresh: 'l1' }, labels: ['l1'] })
    const res = await join('fresh')

    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'joined', labelId: 'l1' }))
    expect(updated).toEqual(['labels/l1'])
  })

  it('still joins through the token stored on the label', async () => {
    const { updated } = setupDb({ legacy: { old: 'l2' } })
    const res = await join('old')

    expect(res.status).toHaveBeenCalledWith(200)
    expect(updated).toEqual(['labels/l2'])
  })

  it('answers 404 and counts the failure when the label of the invite is gone', async () => {
    const { updated, failures } = setupDb({ invites: { orphan: 'deleted' } })
    const res = await join('orphan')

    expect(res.status).toHaveBeenCalledWith(404)
    expect(updated).toEqual([])
    expect(failures).toHaveLength(1)
  })

  it('refuses a reserved label id found through an invite', async () => {
    const { updated } = setupDb({ invites: { planted: 'default_victim' }, labels: ['default_victim'] })
    const res = await join('planted')

    expect(res.status).toHaveBeenCalledWith(404)
    expect(updated).toEqual([])
  })
})
