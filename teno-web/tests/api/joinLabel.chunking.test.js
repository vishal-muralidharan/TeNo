/**
 * api/joinLabel.chunking.test.js
 *
 * A Firestore batch holds at most 500 writes. joinLabel must split its writes
 * into several batches for large labels, and commit the label update last so
 * that a failed join can be retried. Mocks out firebase-admin completely.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('firebase-admin/app', () => ({
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(),
  cert: vi.fn(),
}))

vi.mock('firebase-admin/auth', () => {
  const verifyIdToken = vi.fn()
  const getUser = vi.fn(async () => ({ displayName: 'Account Name', email: 'account@test.com' }))
  return {
    getAuth: vi.fn(() => ({ verifyIdToken, getUser })),
  }
})

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: vi.fn(),
  FieldValue: {
    arrayUnion: vi.fn((val) => `arrayUnion(${val})`),
    serverTimestamp: vi.fn(() => 'serverTimestamp()'),
  },
}))

vi.mock('../../api/_lib/rateLimit.js', () => ({ isLimited: async () => false, recordFailure: async () => {} }))

process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ project_id: 'test' })
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import handler from '../../api/joinLabel'

function buildHttpMocks() {
  const req = { method: 'POST', body: { inviteToken: 'abc', idToken: 'valid-token' } }
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
  return { req, res }
}

// Every db.batch() call returns a new batch, so the tests can see how the
// writes were split and in which order the batches were committed.
function setupFirestoreMock(itemsPerCollection) {
  const batches = []
  const commitOrder = []

  const labelRef = { id: 'label-123', path: 'labels/label-123' }
  const labelDoc = {
    id: 'label-123',
    ref: labelRef,
    data: () => ({ memberUids: ['some-other-uid'], isShared: true }),
  }

  const labelsQuery = {
    limit: vi.fn().mockReturnThis(),
    get: vi.fn().mockResolvedValue({ empty: false, docs: [labelDoc] }),
  }

  const itemQuery = (colName) => ({
    get: vi.fn().mockResolvedValue({
      empty: (itemsPerCollection[colName] || 0) === 0,
      docs: Array.from({ length: itemsPerCollection[colName] || 0 }).map((_, i) => ({
        id: `${colName}-${i}`,
        ref: { id: `${colName}-${i}`, path: `${colName}/${colName}-${i}` },
        data: () => ({}),
      })),
    }),
  })

  const mockDb = {
    collection: vi.fn((colName) => {
      if (colName === 'labels') return { where: vi.fn(() => labelsQuery) }
      return { where: vi.fn(() => itemQuery(colName)) }
    }),
    batch: vi.fn(() => {
      const batch = {
        updates: [],
        committed: false,
        update: vi.fn((ref, data) => {
          batch.updates.push({ ref, data })
        }),
        commit: vi.fn(async () => {
          batch.committed = true
          commitOrder.push(batch)
        }),
      }
      batches.push(batch)
      return batch
    }),
  }

  vi.mocked(getFirestore).mockReturnValue(mockDb)
  return { mockDb, batches, commitOrder, labelRef }
}

describe('api/joinLabel chunking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ project_id: 'test' })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'new-user-uid', name: 'New User', email: 'n@example.com' })
  })

  afterEach(() => {
    console.error.mockRestore()
  })

  it('uses a single batch and a single commit for a small label', async () => {
    const { req, res } = buildHttpMocks()
    const { batches } = setupFirestoreMock({ links: 3, cart_items: 2, reminders: 0, prompts: 0 })

    await handler(req, res)

    expect(batches.length).toBe(1)
    expect(batches[0].updates.length).toBe(6) // 5 items + 1 label
    expect(batches[0].commit).toHaveBeenCalledTimes(1)
    expect(res.status).toHaveBeenCalledWith(200)
  })

  it('splits a large label into batches of at most 500 writes', async () => {
    const { req, res } = buildHttpMocks()
    const { batches } = setupFirestoreMock({ links: 700, cart_items: 300, reminders: 100, prompts: 100 })

    await handler(req, res)

    const total = batches.reduce((sum, b) => sum + b.updates.length, 0)
    expect(total).toBe(1201) // 1200 items + 1 label update
    expect(batches.length).toBeGreaterThan(1)
    batches.forEach((b) => expect(b.updates.length).toBeLessThanOrEqual(500))
    batches.forEach((b) => expect(b.commit).toHaveBeenCalledTimes(1))
    expect(res.status).toHaveBeenCalledWith(200)
  })

  it('commits the label update last, in exactly one batch', async () => {
    const { req, res } = buildHttpMocks()
    const { batches, commitOrder, labelRef } = setupFirestoreMock({ links: 700, cart_items: 300, reminders: 0, prompts: 0 })

    await handler(req, res)

    expect(batches.length).toBeGreaterThan(1)
    const labelUpdates = batches.flatMap((b) => b.updates).filter((u) => u.ref === labelRef)
    expect(labelUpdates.length).toBe(1)
    expect(labelUpdates[0].data).toMatchObject({
      memberUids: 'arrayUnion(new-user-uid)',
      'members.new-user-uid': expect.objectContaining({ role: 'editor' }),
    })
    const lastCommitted = commitOrder[commitOrder.length - 1]
    expect(lastCommitted.updates.some((u) => u.ref === labelRef)).toBe(true)
  })

  it('does not commit the label update if an item batch fails, so the join can be retried', async () => {
    const { req, res } = buildHttpMocks()
    const { mockDb, batches, labelRef } = setupFirestoreMock({ links: 700, cart_items: 300, reminders: 0, prompts: 0 })
    const realBatch = mockDb.batch.getMockImplementation()
    mockDb.batch.mockImplementation(() => {
      const batch = realBatch()
      if (batches.length === 1) batch.commit.mockRejectedValue(new Error('commit failed'))
      return batch
    })

    await handler(req, res)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(batches[0].updates.length).toBeLessThanOrEqual(500)
    expect(batches[0].updates.some((u) => u.ref === labelRef)).toBe(false)
    const labelCommitted = batches.some((b) => b.committed && b.updates.some((u) => u.ref === labelRef))
    expect(labelCommitted).toBe(false)
  })
})
