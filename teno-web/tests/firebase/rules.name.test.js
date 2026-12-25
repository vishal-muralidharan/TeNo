// Changing your name, run through api/user.js against the real rules.
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel } from 'firebase/firestore'

const holder = vi.hoisted(() => ({ db: null, user: null }))
vi.mock('../../src/firebase', () => ({
  get db() { return holder.db },
  auth: { get currentUser() { return holder.user } },
}))
vi.mock('firebase/auth', () => ({
  EmailAuthProvider: {},
  reauthenticateWithCredential: vi.fn(),
  updateProfile: async (user, profile) => Object.assign(user, profile),
}))

import { updateDisplayName } from '../../src/api/user'

let testEnv
const admin = (run) => testEnv.withSecurityRulesDisabled((context) => run(context.firestore()))
const read = async (path) => {
  let data
  await admin(async (db) => { data = (await db.doc(path).get()).data() })
  return data
}
const label = (ownerId) => ({
  ownerId, name: 'team', type: 'links', memberUids: ['alice', 'bob'],
  members: { alice: { role: ownerId === 'alice' ? 'owner' : 'viewer', name: 'Old' }, bob: { role: 'editor', name: 'Bob' } },
})

beforeAll(async () => {
  setLogLevel('error')
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-teno-rules-test',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
beforeEach(async () => {
  await testEnv.clearFirestore()
  await admin(async (db) => {
    await db.doc('users/alice').set({ name: 'Old', email: 'a@example.com', agreed_to_terms: true })
    await db.doc('labels/mine').set(label('alice'))
    await db.doc('labels/theirs').set(label('bob'))
  })
  holder.db = testEnv.authenticatedContext('alice').firestore()
  holder.user = { uid: 'alice', displayName: 'Old', getIdToken: async () => 't' }
})
afterAll(() => testEnv.cleanup())

it('the profile and owned labels get the new name, and nothing else changes', async () => {
  await updateDisplayName('New')
  expect(await read('users/alice')).toMatchObject({ name: 'New', email: 'a@example.com', agreed_to_terms: true })
  const mine = await read('labels/mine')
  expect(mine.members).toEqual({ alice: { role: 'owner', name: 'New' }, bob: { role: 'editor', name: 'Bob' } })
  expect(mine.memberUids).toEqual(['alice', 'bob'])
  expect(await read('labels/theirs')).toEqual(label('bob'))
})

it('rules refuse a new name in a label someone else owns', async () => {
  await assertFails(holder.db.doc('labels/theirs').update({ 'members.alice.name': 'New' }))
})
