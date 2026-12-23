import { describe, it, expect, vi, beforeEach } from 'vitest'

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
  runTransaction: vi.fn(),
  setDoc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  arrayUnion: vi.fn(),
  serverTimestamp: vi.fn(),
  Timestamp: { now: () => ({ seconds: 1, nanoseconds: 0 }) },
}))

import { writeBatch } from 'firebase/firestore'
import { TeNoDatabase } from '../../src/lib/db'

const makeIds = (count, prefix) => Array.from({ length: count }, (_, i) => `${prefix}${i}`)

// Every writeBatch() call gets its own fake batch, so the test can see how the work was split.
let batches
let events

beforeEach(() => {
  batches = []
  events = []
  vi.mocked(writeBatch).mockImplementation(() => {
    const number = batches.length + 1
    const deleted = []
    const batch = {
      deleted,
      delete: vi.fn((ref) => deleted.push(ref.path)),
      commit: vi.fn(async () => {
        events.push(`start ${number}`)
        await new Promise((resolve) => setTimeout(resolve, 0))
        events.push(`end ${number}`)
      }),
    }
    batches.push(batch)
    return batch
  })
})

describe('bulk deletes are split into batches', () => {
  it('600 ids make two commits of 450 and 150 operations', async () => {
    const db = new TeNoDatabase('user-123', true)

    await db.deleteAllReminders(makeIds(600, 'r'))

    expect(batches.map((b) => b.deleted.length)).toEqual([450, 150])
    batches.forEach((b) => expect(b.commit).toHaveBeenCalledTimes(1))
    // The second commit starts only after the first one has finished.
    expect(events).toEqual(['start 1', 'end 1', 'start 2', 'end 2'])
    expect(batches[0].deleted[0]).toBe('users/user-123/reminders/r0')
    expect(batches[1].deleted[149]).toBe('users/user-123/reminders/r599')
  })

  it.each([
    ['batchDeleteSharedLabelAndPrompts', 'prompts', 'labels'],
    ['batchDeleteSharedLabelAndLinks', 'links', 'labels'],
  ])('%s deletes the label document in the last batch', async (method, itemCollection, labelCollection) => {
    const db = new TeNoDatabase('user-123', true)
    const items = makeIds(600, 'i').map((id) => ({ id }))

    await db[method]('lab1', items)

    expect(batches.map((b) => b.deleted.length)).toEqual([450, 151])
    expect(batches[0].deleted).not.toContain(`${labelCollection}/lab1`)
    expect(batches[1].deleted.at(-1)).toBe(`${labelCollection}/lab1`)
    expect(batches[0].deleted[0]).toBe(`${itemCollection}/i0`)
    expect(events).toEqual(['start 1', 'end 1', 'start 2', 'end 2'])
  })

  it('a label with no items is still deleted', async () => {
    const db = new TeNoDatabase('user-123', true)

    await db.batchDeleteSharedLabelAndPrompts('lab1', [])

    expect(batches.map((b) => b.deleted)).toEqual([['labels/lab1']])
    expect(batches[0].commit).toHaveBeenCalledTimes(1)
  })
})
