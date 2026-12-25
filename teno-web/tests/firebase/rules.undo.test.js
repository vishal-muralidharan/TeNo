// Undoing a delete, run through db.js against the real rules.
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel, Timestamp } from 'firebase/firestore'
import { TeNoDatabase } from '../../src/lib/db'

const holder = vi.hoisted(() => ({ db: null }))
vi.mock('../../src/firebase', () => ({
  get db() {
    return holder.db
  },
  auth: {},
}))

let testEnv
const admin = (run) => testEnv.withSecurityRulesDisabled((context) => run(context.firestore()))
const seed = (path, data) => admin((db) => db.doc(path).set(data))
const read = async (path) => {
  let snapshot
  await admin(async (db) => { snapshot = await db.doc(path).get() })
  return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null
}
const signIn = (uid, isNewSchema = false) => {
  holder.db = testEnv.authenticatedContext(uid).firestore()
  return new TeNoDatabase(uid, isNewSchema)
}

const created = new Timestamp(1700000000, 123000000)
const TEAM = { ownerId: 'alice', name: 'team', type: 'prompts', memberUids: ['alice', 'bob'], members: { alice: { role: 'owner' }, bob: { role: 'editor' } } }
const PROMPT = {
  title: 't', content: 'two', label: 'team', labelId: 'team', ownerId: 'alice', memberUids: ['alice', 'bob'],
  currentVersionId: 'v1', versions: [{ id: 'v1', content: 'one', createdAt: created }, { id: 'v2', content: 'two', createdAt: created }],
  createdAt: created, updatedAt: created,
}
const LINK = { url: 'https://example.com', nickname: 'n', label: 'work', isFavorite: true, favoritedAt: created, sortKey: 0, clickCount: 4, createdAt: created }

beforeAll(async () => {
  setLogLevel('error')
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-teno-rules-test',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
beforeEach(async () => {
  await testEnv.clearFirestore()
  await seed('labels/team', TEAM)
  await seed('prompts/p1', PROMPT)
})
afterAll(() => testEnv.cleanup())

describe('undo of a prompt delete', () => {
  it('brings back every field and all versions, under the same id', async () => {
    const db = signIn('alice')
    const before = await read('prompts/p1')
    await db.deletePrompt('p1')
    expect(await read('prompts/p1')).toBeNull()
    await db.restorePrompt(before)
    expect(await read('prompts/p1')).toEqual(before)
  })

  it('can be repeated', async () => {
    const db = signIn('alice')
    const before = await read('prompts/p1')
    await db.deletePrompt('p1')
    await db.restorePrompt(before)
    await db.restorePrompt(before)
    expect(await read('prompts/p1')).toEqual(before)
  })

  it('uses the members the label has now', async () => {
    const db = signIn('alice')
    const before = await read('prompts/p1')
    await db.deletePrompt('p1')
    await seed('labels/team', { ...TEAM, memberUids: ['alice'], members: { alice: { role: 'owner' } } })
    await db.restorePrompt(before)
    expect((await read('prompts/p1')).memberUids).toEqual(['alice'])
  })

  it('returns as private when the shared label is gone', async () => {
    const db = signIn('alice')
    const before = await read('prompts/p1')
    await db.deletePrompt('p1')
    await admin((store) => store.doc('labels/team').delete())
    await db.restorePrompt(before)
    expect(await read('prompts/p1')).toEqual({ ...before, labelId: 'default_alice', memberUids: ['alice'] })
  })

  it('returns as private when the user is no longer in the label', async () => {
    await seed('prompts/p2', { ...PROMPT, ownerId: 'bob' })
    const db = signIn('bob')
    const before = await read('prompts/p2')
    await db.deletePrompt('p2')
    await seed('labels/team', { ...TEAM, memberUids: ['alice'], members: { alice: { role: 'owner' } } })
    await db.restorePrompt(before)
    expect((await read('prompts/p2')).memberUids).toEqual(['bob'])
  })

  it('a prompt of another owner cannot be brought back under their name', async () => {
    const db = signIn('bob')
    await db.deletePrompt('p1')
    await assertFails(holder.db.doc('prompts/p1').set(PROMPT))
  })
})

describe('undo of link, cart and reminder deletes', () => {
  it.each([[false, 'users/alice/saved_links/l1', LINK], [true, 'links/l1', { ...LINK, ownerId: 'alice', memberUids: ['alice'], labelId: 'default_alice' }]])(
    'links come back as they were (new schema: %s)', async (isNewSchema, path, data) => {
      await seed(path, data)
      const db = signIn('alice', isNewSchema)
      const before = await read(path)
      await db.deleteEntry('saved_links', 'l1')
      expect(await read(path)).toBeNull()
      await db.restoreEntries('saved_links', [before])
      expect(await read(path)).toEqual(before)
    })

  it('a whole label of 30 links comes back in the new schema', async () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ id: `l${i}`, ...LINK, ownerId: 'alice', memberUids: ['alice', 'bob'], labelId: 'team' }))
    const db = signIn('alice', true)
    await db.restoreEntries('saved_links', items)
    expect(await read('links/l29')).toEqual(items[29])
  })

  it('cart items and reminders come back as they were', async () => {
    const reminder = { text: 'Call', label: 'home', dueAt: created, completedAt: created, createdAt: created }
    await seed('users/alice/cart_items/c1', LINK)
    await seed('users/alice/reminders/r1', reminder)
    const db = signIn('alice')
    await db.deleteEntry('cart_items', 'c1')
    await db.deleteAllReminders(['r1'])
    await db.restoreEntries('cart_items', [{ id: 'c1', ...LINK }])
    await db.restoreReminders([{ id: 'r1', ...reminder }])
    expect(await read('users/alice/cart_items/c1')).toEqual({ id: 'c1', ...LINK })
    expect(await read('users/alice/reminders/r1')).toEqual({ id: 'r1', ...reminder })
  })
})
