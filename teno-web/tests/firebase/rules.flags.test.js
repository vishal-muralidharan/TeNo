// Who may read and change the feature flags.
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { readFileSync } from 'fs'
import { deleteDoc, doc, getDoc, setDoc, setLogLevel } from 'firebase/firestore'

let testEnv
beforeAll(async () => {
  setLogLevel('error')
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-teno-rules-test',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
beforeEach(() => testEnv.clearFirestore())
afterAll(() => testEnv.cleanup())

const flags = (context) => doc(context.firestore(), 'system_config', 'feature_flags')
const admin = () => flags(testEnv.authenticatedContext('boss', { admin: true }))
const merge = { merge: true }

describe('feature flags', () => {
  it('anyone can read them, also before sign in', async () => {
    await assertSucceeds(getDoc(flags(testEnv.unauthenticatedContext())))
  })

  it('an admin can create and change them, also a flag the rules have never seen', async () => {
    await assertSucceeds(setDoc(admin(), { cart: false }, merge))
    await assertSucceeds(setDoc(admin(), { cart: true, brandNewFlag: false }, merge))
  })

  it('nobody else can change them', async () => {
    await assertFails(setDoc(flags(testEnv.unauthenticatedContext()), { cart: false }, merge))
    await assertFails(setDoc(flags(testEnv.authenticatedContext('eve')), { cart: false }, merge))
    await assertFails(setDoc(flags(testEnv.authenticatedContext('eve', { admin: 'true' })), { cart: false }, merge))
  })

  it('takes only true and false, and is never deleted', async () => {
    for (const value of ['no', 0, null, { on: true }]) await assertFails(setDoc(admin(), { cart: value }, merge))
    await assertSucceeds(setDoc(admin(), { cart: false }, merge))
    await assertFails(deleteDoc(admin()))
  })
})
