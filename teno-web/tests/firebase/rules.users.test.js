import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel } from 'firebase/firestore'

// The users/{userId} document guards quota and admin fields. The nested
// blanket rule for private subcollections must not also match that document.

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

const PROTECTED = ['subscription', 'isAdmin', 'words_left', 'words_used', 'max_words']

async function seedProfile() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection('users').doc('alice').set({
      name: 'Alice',
      subscription: 'free',
      isAdmin: false,
      words_left: 10,
      words_used: 0,
      max_words: 10,
    })
  })
}

describe('users/{userId} profile document', () => {
  it.each(PROTECTED)('create with %s is denied', async (field) => {
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertFails(db.collection('users').doc('alice').set({ name: 'Alice', [field]: field === 'isAdmin' ? true : 'x' }))
  })

  it('create with only ordinary fields is allowed', async () => {
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertSucceeds(db.collection('users').doc('alice').set({ name: 'Alice', agreed_to_terms: true }))
  })

  it.each(PROTECTED)('update of %s is denied', async (field) => {
    await seedProfile()
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertFails(db.collection('users').doc('alice').update({ [field]: field === 'isAdmin' ? true : 999 }))
  })

  it('update of name is allowed', async () => {
    await seedProfile()
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertSucceeds(db.collection('users').doc('alice').update({ name: 'Alicia' }))
  })

  it('delete of the profile document is denied', async () => {
    await seedProfile()
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertFails(db.collection('users').doc('alice').delete())
  })

  it('another user cannot read the profile', async () => {
    await seedProfile()
    const db = testEnv.authenticatedContext('eve').firestore()
    await assertFails(db.collection('users').doc('alice').get())
  })
})

describe('users/{userId} private subcollections', () => {
  it.each(['settings/ui', 'cart_items/x', 'reminders/x', 'saved_links/x'])('the owner can write and read %s', async (path) => {
    const db = testEnv.authenticatedContext('alice').firestore()
    await assertSucceeds(db.doc(`users/alice/${path}`).set({ a: 1 }))
    await assertSucceeds(db.doc(`users/alice/${path}`).get())
  })

  it('another user cannot read a subcollection document', async () => {
    const db = testEnv.authenticatedContext('eve').firestore()
    await assertFails(db.doc('users/alice/saved_links/x').get())
  })
})
