// Sharing links, cart items and reminders: db.js and the real join and remove endpoints against the real rules.
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel, Timestamp } from 'firebase/firestore'
import { deleteApp, getApps, initializeApp } from 'firebase-admin/app'
import joinLabel from '../../api/joinLabel'
import removeMember from '../../api/removeMember'
import { TeNoDatabase } from '../../src/lib/db'

const PROJECT = 'demo-teno-rules-test'
const holder = vi.hoisted(() => ({ db: null }))
vi.mock('../../src/firebase', () => ({
  get db() {
    return holder.db
  },
  auth: {},
}))
// The token is the user id. Checking real tokens needs the Auth service.
vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({
    verifyIdToken: async (token) => ({ uid: token, name: token, email: `${token}@example.com` }),
  }),
}))

let testEnv
const admin = (run) => testEnv.withSecurityRulesDisabled((context) => run(context.firestore()))
const seed = (path, data) => admin((db) => db.doc(path).set(data))
const read = async (path) => {
  let snapshot
  await admin(async (db) => { snapshot = await db.doc(path).get() })
  return snapshot.exists ? snapshot.data() : null
}
const call = async (handler, uid, body) => {
  const res = { setHeader: () => res, status: (code) => { res.code = code; return res }, json: (data) => { res.data = data; return res } }
  await handler({ method: 'POST', headers: { authorization: `Bearer ${uid}` }, body }, res)
  return res
}

const created = new Timestamp(1700000000, 0)
const INVITE = ['invite', 'for', 'the', 'team', 'label'].join('-')
const KINDS = [
  ['saved_links', 'links', { url: 'https://example.com', nickname: 'n', label: 'team', createdAt: created }],
  ['cart_items', 'cart_items', { url: 'https://example.com', nickname: 'n', label: 'team', price: '$5', createdAt: created }],
  ['reminders', 'reminders', { text: 'call', label: 'team', dueAt: created, createdAt: created }],
]
const CASES = [false, true].flatMap((isNewSchema) => KINDS.map(([own, root, item]) => ({ isNewSchema, own, root, item })))

beforeAll(async () => {
  setLogLevel('error')
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
  if (getApps().length === 0) initializeApp({ projectId: PROJECT })
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
beforeEach(async () => {
  await testEnv.clearFirestore()
  await seed('labels/L1', {
    ownerId: 'alice', name: 'team', type: 'links', isShared: true, memberUids: ['alice'], members: { alice: { role: 'owner' } },
  })
  await seed('label_invites/L1', { token: INVITE })
})
afterAll(async () => {
  await testEnv.cleanup()
  await Promise.all(getApps().map((app) => deleteApp(app)))
})

describe.each(CASES)('$own, new schema: $isNewSchema', ({ isNewSchema, own, root, item }) => {
  const clients = {}
  /** Calls through db.js as this user. */
  const as = (uid) => {
    clients[uid] = clients[uid] || { store: testEnv.authenticatedContext(uid).firestore(), api: new TeNoDatabase(uid, isNewSchema) }
    holder.db = clients[uid].store
    return clients[uid].api
  }
  const isRootOnly = root === 'links' && isNewSchema
  const privatePath = (uid, id) => (isRootOnly ? `links/${id}` : `users/${uid}/${own}/${id}`)
  const access = (uid) => (isRootOnly ? { ownerId: uid, labelId: `default_${uid}`, memberUids: [uid] } : {})
  const add = (api, data) => (own === 'reminders' ? api.addReminder(data) : api.addEntry(own, data))
  const update = (api, id, data) => (own === 'reminders' ? api.updateReminder(id, data) : api.updateEntry(own, id, data))
  const remove = (api, id) => (own === 'reminders' ? api.deleteReminder(id) : api.deleteEntry(own, id))
  const list = (uid) => {
    const api = as(uid)
    let items = null
    const callback = (snapshot) => { items = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })) }
    const stop = own === 'reminders' ? api.subscribeReminders(callback) : api.subscribeEntries(own, callback)
    return {
      stop,
      has: (check) => vi.waitFor(() => { expect(items).not.toBeNull(); check(items) }, { timeout: 4000, interval: 30 }),
    }
  }
  const TEAM = (...memberUids) => ({ labelId: 'L1', memberUids })

  beforeEach(async () => {
    for (const uid of Object.keys(clients)) delete clients[uid]
    await seed(privatePath('alice', 'a1'), { ...item, ...access('alice') })
    await seed(privatePath('bob', 'b1'), { ...item, label: 'mine', ...access('bob') })
  })

  it('goes from private to shared, to a second person and back', async () => {
    const alice = list('alice')
    const bob = list('bob')
    await alice.has((items) => expect(items).toHaveLength(1))

    // Into the label, with every field
    const id = await as('alice').moveItem(own, 'a1', TEAM('alice'), {})
    expect(await read(`${root}/${id}`)).toEqual({ ...item, ownerId: 'alice', ...TEAM('alice') })
    if (!isRootOnly) expect(await read(privatePath('alice', 'a1'))).toBeNull()
    await alice.has((items) => expect(items.map((entry) => entry.id)).toEqual([id]))

    // Nobody else sees it before joining
    await bob.has((items) => expect(items.map((entry) => entry.id)).toEqual(['b1']))
    expect((await call(joinLabel, 'bob', { inviteToken: INVITE })).data).toMatchObject({ status: 'joined', labelId: 'L1' })
    await bob.has((items) => expect(items.map((entry) => entry.id).sort()).toEqual(['b1', id].sort()))

    // An editor changes it and adds one, and the owner sees both
    await update(as('bob'), id, { note: 'from bob' })
    await add(as('bob'), { ...item, ...TEAM('alice', 'bob') })
    await alice.has((items) => {
      expect(items).toHaveLength(2)
      expect(items.find((entry) => entry.id === id).note).toBe('from bob')
    })

    // Writes to private items still go to the private place
    await update(as('bob'), 'b1', { note: 'private' })
    expect((await read(privatePath('bob', 'b1'))).note).toBe('private')

    // Back to private: the other person loses it, the owner keeps it without the sharing fields
    const back = await as('alice').moveItem(own, id, { labelId: 'default_alice', memberUids: ['alice'] }, { label: '' })
    await bob.has((items) => expect(items.some((entry) => entry.id === back)).toBe(false))
    expect(await read(privatePath('alice', back))).toEqual({ ...item, note: 'from bob', label: '', ...access('alice') })
    expect(await read(`${root}/${id}`)).toBeNull()
    alice.stop()
    bob.stop()
  })

  describe('with a shared item', () => {
    let alice
    let bob
    beforeEach(async () => {
      await seed(`${root}/s1`, { ...item, ownerId: 'alice', ...TEAM('alice') })
      await call(joinLabel, 'bob', { inviteToken: INVITE })
      alice = list('alice')
      bob = list('bob')
      await alice.has((items) => expect(items).toHaveLength(2))
      await bob.has((items) => expect(items).toHaveLength(2))
      return () => { alice.stop(); bob.stop() }
    })

    it('an editor deletes it, and really deletes it', async () => {
      await remove(as('bob'), 's1')
      expect(await read(`${root}/s1`)).toBeNull()
      await alice.has((items) => expect(items.map((entry) => entry.id)).toEqual(['a1']))
    })

    it('a viewer reads only', async () => {
      await as('alice').updateLabel('L1', { 'members.bob.role': 'viewer' })
      await assertFails(update(as('bob'), 's1', { note: 'x' }))
      await assertFails(remove(as('bob'), 's1'))
      await assertFails(add(as('bob'), { ...item, ...TEAM('alice', 'bob') }))
      expect(await read(`${root}/s1`)).toMatchObject(item)
    })

    it('nobody can take over an item of someone else', async () => {
      await expect(as('bob').moveItem(own, 's1', { labelId: 'default_bob', memberUids: ['bob'] }, {})).rejects.toThrow('only the owner')
      await assertFails(clients.bob.store.doc(`${root}/s1`).update({ ownerId: 'bob' }))
      expect((await read(`${root}/s1`)).ownerId).toBe('alice')
    })

    it('a stranger sees nothing', async () => {
      const eve = list('eve')
      await eve.has((items) => expect(items).toEqual([]))
      await assertFails(add(as('eve'), { ...item, ...TEAM('alice', 'eve') }))
      eve.stop()
    })

    it('someone who is removed loses it', async () => {
      expect((await call(removeMember, 'alice', { labelId: 'L1', targetUid: 'bob' })).data).toMatchObject({ status: 'removed' })
      await bob.has((items) => expect(items.map((entry) => entry.id)).toEqual(['b1']))
      await expect(update(as('bob'), 's1', { note: 'x' })).rejects.toThrow()
      await assertFails(clients.bob.store.doc(`${root}/s1`).get())
      await assertFails(clients.bob.store.doc(`${root}/s1`).update({ note: 'x' }))
      expect(await read(`${root}/s1`)).not.toHaveProperty('note')
    })

    it('undo puts it back into the label, or makes it private when the label is gone', async () => {
      const before = { id: 's1', ...(await read(`${root}/s1`)) }
      await remove(as('alice'), 's1')
      await as('alice').restoreEntries(own, [before])
      expect(await read(`${root}/s1`)).toEqual({ ...item, ownerId: 'alice', ...TEAM('alice', 'bob') })

      await remove(as('alice'), 's1')
      await admin((db) => db.doc('labels/L1').delete())
      await as('alice').restoreEntries(own, [before])
      expect(await read(privatePath('alice', 's1'))).toEqual({ ...item, ...access('alice') })
      if (!isRootOnly) expect(await read(`${root}/s1`)).toBeNull()
    })

    it('an import counts it as already saved', async () => {
      const saved = await as('bob').loadForImport()
      const kind = { saved_links: 'links', cart_items: 'cart', reminders: 'reminders' }[own]
      expect(saved[kind].map((entry) => entry.id).sort()).toEqual(['b1', 's1'])
    })
  })
})

it('deletes private and shared reminders together', async () => {
  holder.db = testEnv.authenticatedContext('alice').firestore()
  const api = new TeNoDatabase('alice', false)
  await seed('users/alice/reminders/r1', { text: 'a' })
  await seed('reminders/r2', { text: 'b', ownerId: 'alice', labelId: 'L1', memberUids: ['alice'] })
  let ids = []
  const stop = api.subscribeReminders((snapshot) => { ids = snapshot.docs.map((entry) => entry.id) })
  await vi.waitFor(() => expect(ids).toEqual(['r1', 'r2']))
  await api.deleteAllReminders(ids)
  expect(await read('users/alice/reminders/r1')).toBeNull()
  expect(await read('reminders/r2')).toBeNull()
  stop()
})
