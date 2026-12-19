import { describe, it, expect, vi, beforeEach } from 'vitest'

const MOCK_TIME = { _type: 'serverTimestamp' }

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn((_db, ...segments) => ({ path: segments.join('/') })),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: vi.fn(),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  writeBatch: vi.fn(),
  setDoc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  arrayUnion: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(() => ({ _type: 'serverTimestamp' })),
  Timestamp: { now: () => ({ seconds: 1, nanoseconds: 0 }) },
}))

import { runTransaction, updateDoc } from 'firebase/firestore'
import { TeNoDatabase } from '../../src/lib/db'

// Runs the transaction callback against a fake transaction that serves `stored` as the prompt document.
const withStoredPrompt = (stored) => {
  const tx = {
    get: vi.fn(async () => ({ exists: () => true, data: () => stored })),
    update: vi.fn(),
  }
  vi.mocked(runTransaction).mockImplementation(async (_db, fn) => fn(tx))
  return tx
}

const makeVersions = (count) =>
  Array.from({ length: count }, (_, i) => ({ id: `v${i + 1}`, content: `content ${i + 1}` }))

describe('prompt versions in a transaction', () => {
  let db

  beforeEach(() => {
    vi.clearAllMocks()
    db = new TeNoDatabase('user-123', true)
  })

  it('addPromptVersion reads inside a transaction and appends to the stored versions', async () => {
    const tx = withStoredPrompt({
      versions: [{ id: 'v1', content: 'stored one' }, { id: 'v2', content: 'stored two' }],
      currentVersionId: 'v2',
      content: 'stored two',
    })

    // The caller passes a stale list on purpose: the stored list must win.
    await db.addPromptVersion('p1', {
      content: 'new draft',
      existingVersions: [{ id: 'v1', content: 'STALE' }],
    })

    expect(runTransaction).toHaveBeenCalledTimes(1)
    expect(tx.get).toHaveBeenCalledWith({ path: 'prompts/p1' })
    expect(tx.update).toHaveBeenCalledTimes(1)
    const [ref, data] = tx.update.mock.calls[0]
    expect(ref).toEqual({ path: 'prompts/p1' })
    expect(data.currentVersionId).toBe('v3')
    expect(data.content).toBe('new draft')
    expect(data.updatedAt).toEqual(MOCK_TIME)
    expect(data.versions).toEqual([
      { id: 'v1', content: 'stored one' },
      { id: 'v2', content: 'stored two' },
      expect.objectContaining({ id: 'v3', content: 'new draft' }),
    ])
    expect(updateDoc).not.toHaveBeenCalled()
  })

  it('a stored list of 200 versions rejects with Version limit reached', async () => {
    const tx = withStoredPrompt({ versions: makeVersions(200), currentVersionId: 'v200', content: 'content 200' })

    await expect(db.addPromptVersion('p1', { content: 'one too many' })).rejects.toThrow('Version limit reached')
    expect(tx.update).not.toHaveBeenCalled()
  })

  it('restorePromptVersion uses the stored versions, not the argument', async () => {
    const tx = withStoredPrompt({
      versions: [{ id: 'v1', content: 'stored one' }, { id: 'v2', content: 'stored two' }],
      currentVersionId: 'v2',
      content: 'stored two',
    })

    // The argument disagrees with the stored document and does not contain v2 at all.
    await db.restorePromptVersion('p1', 'v1', [{ id: 'v1', content: 'ARGUMENT' }])

    expect(runTransaction).toHaveBeenCalledTimes(1)
    expect(tx.update).toHaveBeenCalledTimes(1)
    const [ref, data] = tx.update.mock.calls[0]
    expect(ref).toEqual({ path: 'prompts/p1' })
    expect(data.currentVersionId).toBe('v1')
    expect(data.content).toBe('stored one')
    expect(data.updatedAt).toEqual(MOCK_TIME)
    expect(updateDoc).not.toHaveBeenCalled()

    await expect(db.restorePromptVersion('p1', 'v9', [])).rejects.toThrow('Version "v9" not found in prompt')
  })
})
