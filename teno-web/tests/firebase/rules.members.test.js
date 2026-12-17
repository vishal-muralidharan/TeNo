import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel } from 'firebase/firestore'

// An item can name people in two places: memberUids (new schema) and the
// members map (old schema). isMember() trusts both, so both must be locked.
// Without that, an editor can give a stranger read access to an item.

let testEnv

beforeAll(async () => {
  setLogLevel('error')
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-teno-rules-test',
    firestore: {
      rules: readFileSync('../firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  })
})

beforeEach(async () => {
  await testEnv.clearFirestore()
})

afterAll(async () => {
  await testEnv.cleanup()
})

// alice owns the shared label, bob is an editor, vera is a viewer, eve is not a member.
const LABEL = 'label-1'
const MEMBERS = {
  alice: { role: 'owner', name: 'Alice', email: 'a@example.com' },
  bob: { role: 'editor', name: 'Bob', email: 'b@example.com' },
  vera: { role: 'viewer', name: 'Vera', email: 'v@example.com' },
}
const MEMBER_UIDS = ['alice', 'bob', 'vera']
const ITEM_COLLECTIONS = ['links', 'cart_items', 'reminders', 'prompts']

async function seed(fn) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await fn(context.firestore())
  })
}

async function seedSharedLabel() {
  await seed(async (db) => {
    await db.collection('labels').doc(LABEL).set({
      name: 'Kitchen',
      type: 'links',
      ownerId: 'alice',
      isShared: true,
      inviteToken: 'tok123',
      memberUids: MEMBER_UIDS,
      members: MEMBERS,
    })
  })
}

describe.each(ITEM_COLLECTIONS)('%s (members map on items of a shared label)', (col) => {
  it('lets an editor create an item that carries the label members map, as the app does', async () => {
    await seedSharedLabel()
    const db = testEnv.authenticatedContext('bob').firestore()
    await assertSucceeds(
      db.collection(col).doc('ok').set({
        labelId: LABEL,
        ownerId: 'bob',
        members: MEMBERS,
        memberUids: Object.keys(MEMBERS),
        title: 'Item',
      })
    )
  })

  it('denies an item whose members map names someone outside the label', async () => {
    await seedSharedLabel()
    const db = testEnv.authenticatedContext('bob').firestore()
    await assertFails(
      db.collection(col).doc('spam').set({
        labelId: LABEL,
        ownerId: 'bob',
        memberUids: ['bob'],
        members: { eve: { role: 'viewer' } },
        title: 'Spam',
      })
    )
    await assertFails(
      db.collection(col).doc('spam2').set({
        labelId: LABEL,
        ownerId: 'bob',
        memberUids: MEMBER_UIDS,
        members: { ...MEMBERS, eve: { role: 'viewer' } },
        title: 'Spam',
      })
    )
  })

  it('denies an editor who adds someone to the members map of an existing item', async () => {
    await seedSharedLabel()
    await seed(async (db) => {
      await db.collection(col).doc('item-1').set({ labelId: LABEL, ownerId: 'alice', memberUids: MEMBER_UIDS, title: 'Item' })
    })
    const db = testEnv.authenticatedContext('bob').firestore()
    await assertFails(db.collection(col).doc('item-1').update({ members: { eve: { role: 'viewer' } } }))
    await assertFails(db.collection(col).doc('item-1').update({ 'members.eve': { role: 'viewer' } }))
    await assertFails(testEnv.authenticatedContext('eve').firestore().collection(col).doc('item-1').get())
  })

  it('still lets an editor edit an item that already has a members map', async () => {
    await seedSharedLabel()
    await seed(async (db) => {
      await db.collection(col).doc('item-1').set({ labelId: LABEL, ownerId: 'alice', memberUids: MEMBER_UIDS, members: MEMBERS, title: 'Item' })
    })
    const db = testEnv.authenticatedContext('bob').firestore()
    await assertSucceeds(db.collection(col).doc('item-1').update({ title: 'Changed' }))
  })
})

describe.each(ITEM_COLLECTIONS)('%s (members map on private items)', (col) => {
  it('lets a user create a private item that lists only themselves in the members map', async () => {
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertSucceeds(
      db.collection(col).doc('p1').set({
        labelId: 'default_alice',
        ownerId: 'alice',
        memberUids: ['alice'],
        members: { alice: { role: 'owner' } },
        title: 'Mine',
      })
    )
  })

  it('denies a private item whose members map names someone else', async () => {
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertFails(
      db.collection(col).doc('p1').set({
        labelId: 'default_alice',
        ownerId: 'alice',
        memberUids: ['alice'],
        members: { eve: { role: 'viewer' } },
        title: 'Spam',
      })
    )
  })

  it('denies a user who adds someone to the members map of their private item', async () => {
    await seed(async (db) => {
      await db.collection(col).doc('p1').set({ labelId: 'default_alice', ownerId: 'alice', memberUids: ['alice'], title: 'Mine' })
    })
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertFails(db.collection(col).doc('p1').update({ members: { eve: { role: 'viewer' } } }))
  })
})
