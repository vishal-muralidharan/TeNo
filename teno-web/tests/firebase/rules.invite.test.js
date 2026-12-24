import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel } from 'firebase/firestore'

// The invite token lives in label_invites/{labelId}. Only the owner of the label may see or set it.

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

const TOKEN = 'abcdefghijklmnopqrstuv'
const members = { alice: { role: 'owner' }, bob: { role: 'editor' }, vera: { role: 'viewer' } }

beforeEach(async () => {
  await testEnv.clearFirestore()
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('labels/l1').set({ ownerId: 'alice', memberUids: ['alice', 'bob', 'vera'], members })
  })
})

afterAll(async () => {
  await testEnv.cleanup()
})

const as = (uid) => testEnv.authenticatedContext(uid).firestore()
const invite = (db) => db.doc('label_invites/l1')

async function seedInvite() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await invite(context.firestore()).set({ token: TOKEN })
  })
}

describe('label invites', () => {
  it('lets the owner set, read, replace and delete the token', async () => {
    await assertSucceeds(invite(as('alice')).set({ token: TOKEN }))
    await assertSucceeds(invite(as('alice')).get())
    await assertSucceeds(invite(as('alice')).set({ token: `${TOKEN}2` }))
    await assertSucceeds(invite(as('alice')).delete())
  })

  it('lets the owner ask for a token that does not exist yet', async () => {
    await assertSucceeds(invite(as('alice')).get())
  })

  it.each(['bob', 'vera', 'eve'])('gives %s no access', async (uid) => {
    await seedInvite()
    await assertFails(invite(as(uid)).get())
    await assertFails(invite(as(uid)).set({ token: TOKEN }))
    await assertFails(invite(as(uid)).delete())
  })

  it('refuses a list of all tokens', async () => {
    await seedInvite()
    await assertFails(as('alice').collection('label_invites').get())
    await assertFails(as('eve').collection('label_invites').where('token', '==', TOKEN).get())
  })

  it('refuses a token for a label that does not exist', async () => {
    await assertFails(as('alice').doc('label_invites/nothing').set({ token: TOKEN }))
  })

  it.each([
    ['a short token', { token: 'short' }],
    ['a token that is not a string', { token: 5 }],
    ['a token over 128 characters', { token: 'x'.repeat(129) }],
    ['an extra field', { token: TOKEN, role: 'owner' }],
    ['no token', {}],
  ])('refuses %s', async (_, data) => {
    await assertFails(invite(as('alice')).set(data))
  })
})
