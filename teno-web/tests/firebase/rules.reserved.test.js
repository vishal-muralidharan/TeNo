import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel } from 'firebase/firestore'

// Private items carry the label id default_<uid>, which has no label document.
// Nobody may create one, and one that already exists must have no effect on items.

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

const as = (uid) => testEnv.authenticatedContext(uid).firestore()

const label = (owner) => ({
  name: 'x',
  type: 'links',
  ownerId: owner,
  isShared: true,
  memberUids: [owner],
  members: { [owner]: { role: 'owner' } },
})

const privateItem = (owner) => ({
  ownerId: owner,
  memberUids: [owner],
  labelId: `default_${owner}`,
  nickname: 'mine',
})

async function seed(fn) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await fn(context.firestore())
  })
}

describe('reserved private label ids', () => {
  it('lets a user create a normal label', async () => {
    await assertSucceeds(as('alice').collection('labels').doc('abc123').set(label('alice')))
  })

  it('refuses a label named after another user', async () => {
    await assertFails(as('mallory').collection('labels').doc('default_alice').set(label('mallory')))
  })

  it('refuses a label named after the caller', async () => {
    await assertFails(as('alice').collection('labels').doc('default_alice').set(label('alice')))
  })

  it.each(['links', 'cart_items', 'reminders', 'prompts'])(
    'keeps private %s writable when such a label already exists',
    async (name) => {
      await seed(async (db) => {
        await db.collection('labels').doc('default_alice').set(label('mallory'))
        await db.collection(name).doc('old').set(privateItem('alice'))
      })

      await assertSucceeds(as('alice').collection(name).doc('new').set(privateItem('alice')))
      await assertSucceeds(as('alice').collection(name).doc('old').update({ nickname: 'renamed' }))
      await assertSucceeds(as('alice').collection(name).doc('old').delete())
    },
  )

  it('refuses a push into the private label of another user when such a label exists', async () => {
    await seed(async (db) => {
      await db.collection('labels').doc('default_alice').set(label('mallory'))
    })

    await assertFails(
      as('mallory').collection('links').doc('spam').set({ ...privateItem('mallory'), memberUids: ['mallory', 'alice'], labelId: 'default_alice' }),
    )
  })
})
