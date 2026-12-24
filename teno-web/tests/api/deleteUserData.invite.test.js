/**
 * api/deleteUserData.invite.test.js
 *
 * Deleting an account removes the invite documents of the labels the user owns.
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

describe('deleteUserData and invites', () => {
  it('deletes the invite of each owned label and no other', async () => {
    const store = new Set(['labels/mine', 'label_invites/mine', 'label_invites/theirs'])
    const snap = (name) => {
      const docs =
        name === 'labels' && store.has('labels/mine')
          ? [{ id: 'mine', ref: { delete: async () => store.delete('labels/mine') } }]
          : []
      return { docs, empty: docs.length === 0 }
    }
    const query = (name) => ({
      where: (field) => (field === 'ownerId' ? query(name) : { limit: () => ({ get: async () => ({ docs: [], empty: true }) }) }),
      limit: () => ({ get: async () => snap(name) }),
      doc: (id) => ({ delete: async () => store.delete(`${name}/${id}`) }),
    })
    const db = {
      collection: query,
      batch: () => ({ delete: vi.fn(), update: vi.fn(), commit: vi.fn() }),
      recursiveDelete: async () => {},
    }

    await deleteUserData(db, 'me')

    expect([...store]).toEqual(['label_invites/theirs'])
  })
})
