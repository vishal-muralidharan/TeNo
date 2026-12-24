/**
 * api/deleteUserData.reserved.test.js
 *
 * A label named default_<uid> is not a real label. Deleting the account that owns such a
 * document must not delete the private items of the user it is named after.
 */

import { describe, it, expect, vi } from 'vitest'

vi.mock('firebase-admin/app', () => ({
  getApps: () => [{ name: '[DEFAULT]' }],
  initializeApp: vi.fn(),
  cert: vi.fn(),
}))
vi.mock('firebase-admin/auth', () => ({ getAuth: vi.fn() }))
vi.mock('firebase-admin/firestore', () => ({
  getFirestore: vi.fn(),
  FieldValue: { arrayRemove: vi.fn(), delete: vi.fn(), serverTimestamp: vi.fn() },
}))

import { deleteUserData } from '../../api/_lib/deleteUserData'

function createDb(seed) {
  const store = new Map(Object.entries(seed))
  const query = (name, filters) => ({
    where: (field, op, value) => query(name, [...filters, [field, op, value]]),
    limit: () => query(name, filters),
    doc: (id) => ({ path: `${name}/${id}`, delete: async () => store.delete(`${name}/${id}`) }),
    get: async () => {
      const docs = [...store.entries()]
        .filter(([path]) => path.startsWith(`${name}/`))
        .filter(([, data]) =>
          filters.every(([field, op, value]) => (op === '==' ? data[field] === value : (data[field] || []).includes(value))),
        )
        .map(([path, data]) => ({
          id: path.split('/')[1],
          ref: { path, delete: async () => store.delete(path) },
          data: () => data,
        }))
      return { docs, empty: docs.length === 0 }
    },
  })
  const db = {
    collection: (name) => query(name, []),
    batch: () => {
      const ops = []
      return {
        delete: (ref) => ops.push(() => store.delete(ref.path)),
        // Leaving a label or an item removes the uid, so the query no longer finds it.
        update: (ref) => ops.push(() => store.set(ref.path, { ...store.get(ref.path), memberUids: [] })),
        commit: async () => ops.forEach((op) => op()),
      }
    },
    recursiveDelete: async () => {},
  }
  return { db, store }
}

describe('deleteUserData with a reserved label id', () => {
  it('deletes the fake label and keeps the items of the user it is named after', async () => {
    const { db, store } = createDb({
      'labels/default_victim': { ownerId: 'me', memberUids: ['me'] },
      'links/theirs': { ownerId: 'victim', labelId: 'default_victim', memberUids: ['victim'] },
      'prompts/theirs': { ownerId: 'victim', labelId: 'default_victim', memberUids: ['victim'] },
      'links/mine': { ownerId: 'me', labelId: 'default_me', memberUids: ['me'] },
    })

    await deleteUserData(db, 'me')

    expect([...store.keys()].sort()).toEqual(['links/theirs', 'prompts/theirs'])
  })
})
