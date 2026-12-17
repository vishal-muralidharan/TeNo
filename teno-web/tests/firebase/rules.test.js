import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel } from 'firebase/firestore'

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

// The people in every test. alice owns the shared label.
// bob is an editor, vera is a viewer, eve is not a member.
const LABEL = 'label-1'
const MEMBERS = {
  alice: { role: 'owner', name: 'Alice', email: 'a@example.com' },
  bob: { role: 'editor', name: 'Bob', email: 'b@example.com' },
  vera: { role: 'viewer', name: 'Vera', email: 'v@example.com' },
}
const MEMBER_UIDS = ['alice', 'bob', 'vera']

async function seed(fn) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await fn(context.firestore())
  })
}

async function seedSharedLabel(extra = {}) {
  await seed(async (db) => {
    await db.collection('labels').doc(LABEL).set({
      name: 'Kitchen',
      type: 'links',
      ownerId: 'alice',
      isShared: true,
      inviteToken: 'tok123',
      memberUids: MEMBER_UIDS,
      members: MEMBERS,
      ...extra,
    })
  })
}

function sharedItem(extra = {}) {
  return { labelId: LABEL, ownerId: 'alice', memberUids: MEMBER_UIDS, title: 'Item', ...extra }
}

async function seedItem(col, id = 'item-1', extra = {}) {
  await seed(async (db) => {
    await db.collection(col).doc(id).set(sharedItem(extra))
  })
}

const ITEM_COLLECTIONS = ['links', 'cart_items', 'reminders', 'prompts']

describe('labels', () => {
  describe('create', () => {
    it('lets a user create their own private label', async () => {
      const db = testEnv.authenticatedContext('alice').firestore()
      await assertSucceeds(
        db.collection('labels').doc('l1').set({
          name: 'Mine',
          type: 'links',
          ownerId: 'alice',
          isShared: false,
          inviteToken: null,
          memberUids: ['alice'],
          members: { alice: { role: 'owner' } },
        })
      )
    })

    it('denies a label that lists other people as members', async () => {
      const db = testEnv.authenticatedContext('eve').firestore()
      await assertFails(
        db.collection('labels').doc('l1').set({
          name: 'Spam',
          type: 'links',
          ownerId: 'eve',
          memberUids: ['eve', 'alice'],
          members: { eve: { role: 'owner' }, alice: { role: 'editor' } },
        })
      )
    })

    it('denies a label owned by someone else', async () => {
      const db = testEnv.authenticatedContext('eve').firestore()
      await assertFails(
        db.collection('labels').doc('l1').set({
          name: 'Fake',
          type: 'links',
          ownerId: 'alice',
          memberUids: ['eve'],
          members: { eve: { role: 'owner' } },
        })
      )
    })
  })

  describe('read', () => {
    it('lets every member read the label', async () => {
      await seedSharedLabel()
      for (const uid of MEMBER_UIDS) {
        const db = testEnv.authenticatedContext(uid).firestore()
        await assertSucceeds(db.collection('labels').doc(LABEL).get())
      }
    })

    it('denies a user who is not a member', async () => {
      await seedSharedLabel()
      const db = testEnv.authenticatedContext('eve').firestore()
      await assertFails(db.collection('labels').doc(LABEL).get())
    })
  })

  describe('update', () => {
    it('lets the owner rename the label and manage sharing', async () => {
      await seedSharedLabel()
      const db = testEnv.authenticatedContext('alice').firestore()
      const ref = db.collection('labels').doc(LABEL)
      await assertSucceeds(ref.update({ name: 'Renamed' }))
      await assertSucceeds(ref.update({ isShared: false }))
      await assertSucceeds(ref.update({ inviteToken: 'newtoken' }))
      await assertSucceeds(ref.update({ 'members.bob.role': 'viewer' }))
    })

    it('denies an editor any change to the label', async () => {
      await seedSharedLabel()
      const db = testEnv.authenticatedContext('bob').firestore()
      await assertFails(db.collection('labels').doc(LABEL).update({ name: 'Hijacked' }))
    })

    it('denies a viewer any change to the label', async () => {
      await seedSharedLabel()
      const db = testEnv.authenticatedContext('vera').firestore()
      await assertFails(db.collection('labels').doc(LABEL).update({ name: 'Hijacked' }))
    })

    it('denies a member who tries to leave by editing the members map', async () => {
      await seedSharedLabel()
      const db = testEnv.authenticatedContext('bob').firestore()
      await assertFails(db.collection('labels').doc(LABEL).update({ members: { alice: MEMBERS.alice, vera: MEMBERS.vera } }))
    })

    it('denies the owner from changing the memberUids list or the owner', async () => {
      await seedSharedLabel()
      const db = testEnv.authenticatedContext('alice').firestore()
      const ref = db.collection('labels').doc(LABEL)
      await assertFails(ref.update({ memberUids: ['alice', 'eve'] }))
      await assertFails(ref.update({ ownerId: 'eve' }))
    })
  })

  describe('delete', () => {
    it('lets only the owner delete the label', async () => {
      await seedSharedLabel()
      await assertFails(testEnv.authenticatedContext('bob').firestore().collection('labels').doc(LABEL).delete())
      await assertSucceeds(testEnv.authenticatedContext('alice').firestore().collection('labels').doc(LABEL).delete())
    })
  })
})

describe.each(ITEM_COLLECTIONS)('%s (items of a shared label)', (col) => {
  it('lets every member read an item', async () => {
    await seedSharedLabel()
    await seedItem(col)
    for (const uid of MEMBER_UIDS) {
      const db = testEnv.authenticatedContext(uid).firestore()
      await assertSucceeds(db.collection(col).doc('item-1').get())
    }
  })

  it('denies a user who is not a member', async () => {
    await seedSharedLabel()
    await seedItem(col)
    const db = testEnv.authenticatedContext('eve').firestore()
    await assertFails(db.collection(col).doc('item-1').get())
    await assertFails(db.collection(col).doc('item-1').update({ title: 'x' }))
    await assertFails(db.collection(col).doc('item-1').delete())
  })

  it('lets the owner and an editor create, update and delete items', async () => {
    await seedSharedLabel()
    await seedItem(col)
    for (const uid of ['alice', 'bob']) {
      const db = testEnv.authenticatedContext(uid).firestore()
      await assertSucceeds(db.collection(col).doc(`new-${uid}`).set(sharedItem({ ownerId: uid })))
      await assertSucceeds(db.collection(col).doc('item-1').update({ title: `by ${uid}` }))
    }
    await assertSucceeds(testEnv.authenticatedContext('bob').firestore().collection(col).doc('item-1').delete())
  })

  it('denies a viewer from creating, updating or deleting items', async () => {
    await seedSharedLabel()
    await seedItem(col)
    const db = testEnv.authenticatedContext('vera').firestore()
    await assertFails(db.collection(col).doc('new-vera').set(sharedItem({ ownerId: 'vera' })))
    await assertFails(db.collection(col).doc('item-1').update({ title: 'x' }))
    await assertFails(db.collection(col).doc('item-1').delete())
  })

  it('treats a member with no role entry as a viewer', async () => {
    await seedSharedLabel({ members: { alice: MEMBERS.alice } })
    await seedItem(col)
    const db = testEnv.authenticatedContext('bob').firestore()
    await assertSucceeds(db.collection(col).doc('item-1').get())
    await assertFails(db.collection(col).doc('item-1').update({ title: 'x' }))
  })

  it('denies an item that lists people who are not members of the label', async () => {
    await seedSharedLabel()
    const db = testEnv.authenticatedContext('bob').firestore()
    await assertFails(db.collection(col).doc('spam').set(sharedItem({ ownerId: 'bob', memberUids: [...MEMBER_UIDS, 'eve'] })))
  })

  it('denies a member who creates an item in a label where they are only a viewer', async () => {
    await seedSharedLabel()
    const db = testEnv.authenticatedContext('vera').firestore()
    await assertFails(db.collection(col).doc('x').set(sharedItem({ ownerId: 'vera' })))
  })

  it('denies a member from changing labelId, memberUids or ownerId', async () => {
    await seedSharedLabel()
    await seedItem(col)
    const db = testEnv.authenticatedContext('bob').firestore()
    const ref = db.collection(col).doc('item-1')
    await assertFails(ref.update({ labelId: 'other-label' }))
    await assertFails(ref.update({ memberUids: ['bob'] }))
    await assertFails(ref.update({ ownerId: 'bob' }))
  })
})

describe.each(ITEM_COLLECTIONS)('%s (private items on the default label)', (col) => {
  it('lets a user create, read, update and delete their own private item', async () => {
    const db = testEnv.authenticatedContext('alice').firestore()
    const ref = db.collection(col).doc('p1')
    await assertSucceeds(ref.set({ labelId: 'default_alice', ownerId: 'alice', memberUids: ['alice'], title: 'Mine' }))
    await assertSucceeds(ref.get())
    await assertSucceeds(ref.update({ title: 'Changed' }))
    await assertSucceeds(ref.delete())
  })

  it('denies a private item that lists someone else', async () => {
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertFails(
      db.collection(col).doc('p1').set({ labelId: 'default_alice', ownerId: 'alice', memberUids: ['alice', 'eve'], title: 'Spam' })
    )
  })

  it('denies another user from reading a private item', async () => {
    await seed(async (db) => {
      await db.collection(col).doc('p1').set({ labelId: 'default_alice', ownerId: 'alice', memberUids: ['alice'] })
    })
    const db = testEnv.authenticatedContext('eve').firestore()
    await assertFails(db.collection(col).doc('p1').get())
  })
})
