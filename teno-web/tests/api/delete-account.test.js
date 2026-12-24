/**
 * api/delete-account.test.js
 *
 * Account deletion, run against a small in-memory Firestore, so the tests check what is left
 * in the database and not which calls were made.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const state = vi.hoisted(() => ({ db: null, auth: null }))

vi.mock('firebase-admin/app', () => ({
  getApps: () => [{ name: '[DEFAULT]' }],
  initializeApp: vi.fn(),
  cert: vi.fn(),
}))

vi.mock('firebase-admin/auth', () => ({ getAuth: () => state.auth }))

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => state.db,
  FieldValue: {
    arrayRemove: (...values) => ({ op: 'arrayRemove', values }),
    delete: () => ({ op: 'delete' }),
    serverTimestamp: () => 'serverTimestamp',
  },
}))

/** Documents are kept by path, for example links/l1 or users/me/saved_links/s1. */
function createDb(seed) {
  const store = new Map(Object.entries(seed))
  const failures = { commit: null, recursiveDelete: null }

  const apply = (path, data) => {
    const doc = structuredClone(store.get(path))
    for (const [key, value] of Object.entries(data)) {
      const parts = key.split('.')
      const last = parts.pop()
      const target = parts.reduce((node, part) => (node[part] ??= {}), doc)
      if (value?.op === 'arrayRemove') target[last] = (target[last] || []).filter((v) => !value.values.includes(v))
      else if (value?.op === 'delete') delete target[last]
      else target[last] = value
    }
    store.set(path, doc)
  }

  const ref = (path) => ({
    id: path.split('/').pop(),
    path,
    delete: async () => store.delete(path),
    update: async (data) => apply(path, data),
  })

  const matches = (data, [field, op, value]) => {
    const actual = field.split('.').reduce((node, part) => node?.[part], data)
    if (op === '==') return actual === value
    if (op === 'array-contains') return Array.isArray(actual) && actual.includes(value)
    throw new Error(`unsupported operator ${op}`)
  }

  const query = (name, filters, max) => ({
    where: (field, op, value) => query(name, [...filters, [field, op, value]], max),
    limit: (n) => query(name, filters, n),
    get: async () => {
      const docs = [...store.entries()]
        .filter(([path]) => path.startsWith(`${name}/`) && path.split('/').length === 2)
        .filter(([, data]) => filters.every((filter) => matches(data, filter)))
        .slice(0, max)
        .map(([path, data]) => {
          const copy = structuredClone(data)
          return { id: path.split('/')[1], ref: ref(path), data: () => copy }
        })
      return { docs, size: docs.length, empty: docs.length === 0 }
    },
  })

  return {
    store,
    failures,
    collection: (name) => ({ ...query(name, [], undefined), doc: (id) => ref(`${name}/${id}`) }),
    batch: () => {
      const ops = []
      return {
        delete: (target) => ops.push(() => store.delete(target.path)),
        update: (target, data) => ops.push(() => apply(target.path, data)),
        commit: async () => {
          if (ops.length > 500) throw new Error('a batch holds at most 500 writes')
          if (failures.commit) throw failures.commit
          ops.forEach((op) => op())
        },
      }
    },
    recursiveDelete: async (target) => {
      if (failures.recursiveDelete) throw failures.recursiveDelete
      for (const path of [...store.keys()]) {
        if (path === target.path || path.startsWith(`${target.path}/`)) store.delete(path)
      }
    },
  }
}

const many = (collection, count, data) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`${collection}/bulk${i}`, structuredClone(data)]))

function seed() {
  return {
    'users/me': { email: 'me@example.com' },
    'users/me/saved_links/s1': { url: 'https://example.com' },
    'users/me/settings/ui': { theme: 'minimalist' },
    'users/me/cart_items/c1': { title: 'x' },
    'users/me/reminders/r1': { title: 'x' },
    'users/you': { email: 'you@example.com' },
    'users/you/saved_links/s1': { url: 'https://example.org' },

    // Labels I own: private, from before isShared existed, and shared.
    'labels/private': { ownerId: 'me', isShared: false, memberUids: ['me'], members: { me: {} } },
    'labels/old': { ownerId: 'me', memberUids: ['me'] },
    'labels/shared': { ownerId: 'me', isShared: true, memberUids: ['me', 'you'], members: { me: {}, you: {} } },
    'links/in-private': { ownerId: 'me', labelId: 'private', memberUids: ['me'] },
    'links/yours-in-my-shared': { ownerId: 'you', labelId: 'shared', memberUids: ['me', 'you'] },
    'prompts/yours-in-my-shared': { ownerId: 'you', labelId: 'shared', memberUids: ['me', 'you'] },
    'cart_items/mine': { ownerId: 'me', memberUids: ['me'] },
    'reminders/mine': { ownerId: 'me', memberUids: ['me'] },

    // A label of someone else that I joined.
    'labels/yours': { ownerId: 'you', isShared: true, memberUids: ['you', 'me'], members: { you: { role: 'owner' }, me: { name: 'Me' } } },
    'links/yours': { ownerId: 'you', labelId: 'yours', memberUids: ['you', 'me'] },
    'links/mine-in-yours': { ownerId: 'me', labelId: 'yours', memberUids: ['you', 'me'] },
    // An item that still lists me although the label no longer does.
    'prompts/stale': { ownerId: 'you', labelId: 'other', memberUids: ['you', 'me'] },

    // Old schema collections.
    'shared_labels/mine': { ownerId: 'me', memberUids: ['me', 'you'], members: { me: 'owner', you: 'editor' } },
    'shared_links/in-mine': { ownerId: 'you', labelId: 'mine', memberUids: ['me', 'you'] },
    'shared_labels/yours': { ownerId: 'you', memberUids: ['you', 'me'], members: { you: 'owner', me: 'editor' } },
    'shared_links/yours': { ownerId: 'you', labelId: 'yours', memberUids: ['you', 'me'] },
    'shared_links/my-own': { ownerId: 'me', labelId: 'yours', memberUids: ['you', 'me'] },
  }
}

async function call({ method = 'POST', authorization = 'Bearer good' } = {}) {
  const handler = (await import('../../api/delete-account')).default
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
  await handler({ method, headers: authorization ? { authorization } : {} }, res)
  return { status: res.status.mock.calls[0]?.[0], json: res.json.mock.calls[0]?.[0] }
}

/** Every path, or stored value, that still names the deleted user. */
const traces = () =>
  [...state.db.store.entries()]
    .filter(([path, data]) => path === 'users/me' || path.startsWith('users/me/') || JSON.stringify(data).includes('"me"'))
    .map(([path]) => path)

describe('delete-account', () => {
  let errorSpy

  beforeEach(() => {
    state.db = createDb(seed())
    state.auth = {
      verifyIdToken: vi.fn(async () => ({ uid: 'me', auth_time: Math.floor(Date.now() / 1000) })),
      deleteUser: vi.fn(async () => {}),
    }
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => errorSpy.mockRestore())

  it('refuses other methods and a missing token', async () => {
    expect((await call({ method: 'GET' })).status).toBe(405)
    expect((await call({ authorization: null })).status).toBe(401)
  })

  it('answers 401 and deletes nothing for a token that does not verify', async () => {
    state.auth.verifyIdToken = vi.fn(async () => { throw new Error('bad token') })
    const before = state.db.store.size
    expect((await call()).status).toBe(401)
    expect(state.db.store.size).toBe(before)
    expect(state.auth.deleteUser).not.toHaveBeenCalled()
  })

  it('leaves no trace of the user and then deletes the Auth user', async () => {
    const res = await call()
    expect(res).toEqual({ status: 200, json: { success: true } })
    expect(traces()).toEqual([])
    expect(state.auth.deleteUser).toHaveBeenCalledExactlyOnceWith('me')
  })

  it('deletes the labels the user owns together with every item in them', async () => {
    await call()
    for (const path of ['labels/private', 'labels/old', 'labels/shared', 'links/yours-in-my-shared', 'prompts/yours-in-my-shared', 'shared_labels/mine', 'shared_links/in-mine']) {
      expect(state.db.store.has(path), path).toBe(false)
    }
  })

  it('keeps what belongs to other people', async () => {
    await call()
    expect(state.db.store.get('users/you')).toBeDefined()
    expect(state.db.store.get('users/you/saved_links/s1')).toBeDefined()
    expect(state.db.store.get('labels/yours')).toEqual({ ownerId: 'you', isShared: true, memberUids: ['you'], members: { you: { role: 'owner' } }, updatedAt: 'serverTimestamp' })
    expect(state.db.store.get('links/yours').memberUids).toEqual(['you'])
    expect(state.db.store.get('prompts/stale').memberUids).toEqual(['you'])
    expect(state.db.store.get('shared_labels/yours').members).toEqual({ you: 'owner' })
    expect(state.db.store.get('shared_links/yours').memberUids).toEqual(['you'])
  })

  it('deletes more documents than one batch can hold', async () => {
    state.db = createDb({ ...seed(), ...many('links', 1201, { ownerId: 'me', memberUids: ['me'] }) })
    expect((await call()).status).toBe(200)
    expect(traces()).toEqual([])
  })

  it('keeps the Auth user when a write fails, and a second call finishes', async () => {
    state.db.failures.commit = new Error('unavailable')
    expect((await call()).status).toBe(500)
    expect(state.auth.deleteUser).not.toHaveBeenCalled()

    state.db.failures.commit = null
    expect((await call()).status).toBe(200)
    expect(traces()).toEqual([])
  })

  it('keeps the Auth user when the user tree cannot be deleted', async () => {
    state.db.failures.recursiveDelete = new Error('unavailable')
    expect((await call()).status).toBe(500)
    expect(state.auth.deleteUser).not.toHaveBeenCalled()
  })
})
