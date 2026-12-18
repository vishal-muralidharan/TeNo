import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel } from 'firebase/firestore'

// The legacy shared_labels and shared_links collections must let every member
// read, but only the owner may write, delete, or change who is a member.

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
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    const members = {
      alice: { role: 'owner' },
      bob: { role: 'viewer' },
      carol: { role: 'editor' },
    }
    await db.collection('shared_labels').doc('L1').set({
      ownerId: 'alice',
      name: 'Kitchen',
      memberUids: ['alice', 'bob', 'carol'],
      members,
    })
    await db.collection('shared_links').doc('K1').set({
      ownerId: 'alice',
      url: 'https://a.com',
      memberUids: ['alice', 'bob', 'carol'],
      members,
    })
  })
})

afterAll(async () => {
  await testEnv.cleanup()
})

const asUser = (uid) => testEnv.authenticatedContext(uid).firestore()

describe.each(['bob', 'carol'])('member %s (viewer or editor)', (uid) => {
  it('can read shared_labels and shared_links', async () => {
    await assertSucceeds(asUser(uid).collection('shared_labels').doc('L1').get())
    await assertSucceeds(asUser(uid).collection('shared_links').doc('K1').get())
  })

  it('cannot add a uid to shared_labels memberUids', async () => {
    await assertFails(
      asUser(uid).collection('shared_labels').doc('L1').update({ memberUids: ['alice', 'bob', 'carol', 'mallory'] })
    )
  })

  it('cannot add a uid to shared_links memberUids', async () => {
    await assertFails(
      asUser(uid).collection('shared_links').doc('K1').update({ memberUids: ['alice', 'bob', 'carol', 'mallory'] })
    )
  })

  it('cannot delete a shared_labels doc', async () => {
    await assertFails(asUser(uid).collection('shared_labels').doc('L1').delete())
  })

  it('cannot update a shared_links doc', async () => {
    await assertFails(asUser(uid).collection('shared_links').doc('K1').update({ url: 'https://evil.example' }))
  })

  it('cannot delete a shared_links doc', async () => {
    await assertFails(asUser(uid).collection('shared_links').doc('K1').delete())
  })
})

describe('owner', () => {
  it('can update the name of a shared_labels doc', async () => {
    await assertSucceeds(asUser('alice').collection('shared_labels').doc('L1').update({ name: 'Pantry' }))
  })

  it('can update the url of a shared_links doc', async () => {
    await assertSucceeds(asUser('alice').collection('shared_links').doc('K1').update({ url: 'https://b.com' }))
  })

  it('cannot rewrite memberUids from the client', async () => {
    await assertFails(
      asUser('alice').collection('shared_labels').doc('L1').update({ memberUids: ['alice'] })
    )
    await assertFails(
      asUser('alice').collection('shared_links').doc('K1').update({ memberUids: ['alice'] })
    )
  })

  it('can delete both documents', async () => {
    await assertSucceeds(asUser('alice').collection('shared_labels').doc('L1').delete())
    await assertSucceeds(asUser('alice').collection('shared_links').doc('K1').delete())
  })
})

describe('stranger', () => {
  it('cannot read either collection', async () => {
    await assertFails(asUser('mallory').collection('shared_labels').doc('L1').get())
    await assertFails(asUser('mallory').collection('shared_links').doc('K1').get())
  })
})
