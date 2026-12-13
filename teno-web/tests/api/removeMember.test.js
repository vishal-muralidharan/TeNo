/**
 * api/removeMember.test.js
 *
 * Unit tests for the serverless function that removes a member from a label,
 * or lets a member leave it. Mocks out firebase-admin completely.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// ── 1. Mock firebase-admin modules ───────────────────────────────────────────
vi.mock('firebase-admin/app', () => ({
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(),
  cert: vi.fn(),
}))

vi.mock('firebase-admin/auth', () => {
  const verifyIdToken = vi.fn()
  return {
    getAuth: vi.fn(() => ({ verifyIdToken })),
  }
})

vi.mock('firebase-admin/firestore', () => {
  return {
    getFirestore: vi.fn(),
    FieldValue: {
      arrayRemove: vi.fn((val) => `arrayRemove(${val})`),
      delete: vi.fn(() => 'FieldValue.delete()'),
      serverTimestamp: vi.fn(() => 'serverTimestamp()'),
    },
  }
})

vi.mock('dotenv', () => ({
  config: vi.fn(),
}))

process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ project_id: 'test' })
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

// The module does not exist yet. Load it inside each test, so the suite itself
// loads and every test fails on behavior.
async function loadHandler() {
  const path = '../../api/removeMember'
  const mod = await import(/* @vite-ignore */ path)
  return mod.default
}

// ── 2. Helper to build mock HTTP req/res ─────────────────────────────────────
function buildHttpMocks(body = {}, method = 'POST') {
  const req = { method, body }
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  }
  return { req, res }
}

// ── 3. Helper to build the Firestore mock ────────────────────────────────────
// Every db.batch() call returns a new batch, so the tests can see how the
// writes were split. Each batch records its updates and whether it committed.
function setupFirestoreMock({
  labelExists = true,
  ownerId = 'owner-uid',
  memberUids = ['owner-uid', 'member-uid'],
  members = null,
  itemsPerCollection = { links: 2, cart_items: 1, reminders: 0, prompts: 0 },
} = {}) {
  const batches = []
  const commitOrder = []

  const labelRef = { id: 'label-123', path: 'labels/label-123' }
  const labelSnap = {
    exists: labelExists,
    id: 'label-123',
    ref: labelRef,
    data: () => ({
      ownerId,
      memberUids,
      members: members || Object.fromEntries(memberUids.map((u) => [u, { role: u === ownerId ? 'owner' : 'editor' }])),
    }),
  }

  const itemQuery = (colName) => ({
    get: vi.fn().mockResolvedValue({
      empty: (itemsPerCollection[colName] || 0) === 0,
      docs: Array.from({ length: itemsPerCollection[colName] || 0 }).map((_, i) => ({
        id: `${colName}-${i}`,
        ref: { id: `${colName}-${i}`, path: `${colName}/${colName}-${i}` },
        data: () => ({ labelId: 'label-123', memberUids }),
      })),
    }),
  })

  const mockDb = {
    collection: vi.fn((colName) => {
      if (colName === 'labels') {
        return { doc: vi.fn(() => ({ ...labelRef, get: vi.fn().mockResolvedValue(labelSnap) })) }
      }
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

function allUpdates(batches) {
  return batches.flatMap((b) => b.updates)
}

// ── 4. Tests ─────────────────────────────────────────────────────────────────
describe('api/removeMember', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ project_id: 'test' })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    console.error.mockRestore()
  })

  it('returns 405 if the method is not POST', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({}, 'GET')
    await handler(req, res)
    expect(res.status).toHaveBeenCalledWith(405)
  })

  it('returns 400 if labelId, targetUid or idToken is missing', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', idToken: 'tok' })
    await handler(req, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('returns 401 if the auth token cannot be verified', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'member-uid', idToken: 'bad' })
    vi.mocked(getAuth().verifyIdToken).mockRejectedValue(new Error('bad token'))
    setupFirestoreMock()
    await handler(req, res)
    expect(res.status).toHaveBeenCalledWith(401)
  })

  it('returns 404 if the label does not exist', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'member-uid', idToken: 'tok' })
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'owner-uid' })
    const { batches } = setupFirestoreMock({ labelExists: false })
    await handler(req, res)
    expect(res.status).toHaveBeenCalledWith(404)
    expect(batches.length).toBe(0)
  })

  it('lets the owner remove a member from the label and from every item', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'member-uid', idToken: 'tok' })
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'owner-uid' })
    const { batches, labelRef } = setupFirestoreMock()

    await handler(req, res)

    const updates = allUpdates(batches)
    // 1 label update + 2 links + 1 cart item
    expect(updates.length).toBe(4)
    const labelUpdate = updates.find((u) => u.ref === labelRef)
    expect(labelUpdate.data).toMatchObject({
      memberUids: 'arrayRemove(member-uid)',
      'members.member-uid': 'FieldValue.delete()',
      updatedAt: 'serverTimestamp()',
    })
    updates
      .filter((u) => u.ref !== labelRef)
      .forEach((u) => expect(u.data).toEqual({ memberUids: 'arrayRemove(member-uid)' }))
    batches.forEach((b) => expect(b.commit).toHaveBeenCalledTimes(1))
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, status: 'removed', labelId: 'label-123' })
    )
  })

  it('lets a member leave a label', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'member-uid', idToken: 'tok' })
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'member-uid' })
    const { batches } = setupFirestoreMock()

    await handler(req, res)

    expect(allUpdates(batches).length).toBe(4)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, status: 'left' }))
  })

  it('returns 403 if a member tries to remove someone else', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'other-uid', idToken: 'tok' })
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'member-uid' })
    const { batches } = setupFirestoreMock({ memberUids: ['owner-uid', 'member-uid', 'other-uid'] })

    await handler(req, res)

    expect(res.status).toHaveBeenCalledWith(403)
    expect(batches.length).toBe(0)
  })

  it('returns 400 if the owner tries to leave or be removed', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'owner-uid', idToken: 'tok' })
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'owner-uid' })
    const { batches } = setupFirestoreMock()

    await handler(req, res)

    expect(res.status).toHaveBeenCalledWith(400)
    expect(batches.length).toBe(0)
  })

  it('returns 404 if the target is not a member of the label', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'stranger-uid', idToken: 'tok' })
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'owner-uid' })
    const { batches } = setupFirestoreMock()

    await handler(req, res)

    expect(res.status).toHaveBeenCalledWith(404)
    expect(batches.length).toBe(0)
  })

  it('splits large labels into batches of at most 500 writes and commits the label last', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'member-uid', idToken: 'tok' })
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'owner-uid' })
    const { batches, commitOrder, labelRef } = setupFirestoreMock({
      itemsPerCollection: { links: 700, cart_items: 300, reminders: 100, prompts: 100 },
    })

    await handler(req, res)

    // 1200 items + 1 label update
    expect(allUpdates(batches).length).toBe(1201)
    batches.forEach((b) => expect(b.updates.length).toBeLessThanOrEqual(500))
    expect(batches.length).toBeGreaterThan(1)
    const lastCommitted = commitOrder[commitOrder.length - 1]
    expect(lastCommitted.updates.some((u) => u.ref === labelRef)).toBe(true)
    const labelUpdates = allUpdates(batches).filter((u) => u.ref === labelRef)
    expect(labelUpdates.length).toBe(1)
    expect(res.status).toHaveBeenCalledWith(200)
  })

  it('does not touch the label if an item batch fails, so the call can be retried', async () => {
    const handler = await loadHandler()
    const { req, res } = buildHttpMocks({ labelId: 'label-123', targetUid: 'member-uid', idToken: 'tok' })
    vi.mocked(getAuth().verifyIdToken).mockResolvedValue({ uid: 'owner-uid' })
    const { mockDb, batches, labelRef } = setupFirestoreMock({
      itemsPerCollection: { links: 700, cart_items: 300, reminders: 0, prompts: 0 },
    })
    const realBatch = mockDb.batch.getMockImplementation()
    mockDb.batch.mockImplementation(() => {
      const batch = realBatch()
      if (batches.length === 1) batch.commit.mockRejectedValue(new Error('commit failed'))
      return batch
    })

    await handler(req, res)

    expect(res.status).toHaveBeenCalledWith(500)
    const committedLabel = batches.some((b) => b.committed && b.updates.some((u) => u.ref === labelRef))
    expect(committedLabel).toBe(false)
  })
})
