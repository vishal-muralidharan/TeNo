import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel, Timestamp } from 'firebase/firestore'

// A saved prompt version cannot be removed or rewritten, except the one the user is
// editing with "update current". The member keys of a label cannot be changed by a client.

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

const db = () => testEnv.authenticatedContext('alice').firestore()

const at = (n) => new Timestamp(1700000000 + n, 123000000)
const v = (n, content = `text ${n}`) => ({ id: `v${n}`, content, createdAt: at(n) })

async function seed(path, data) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(path).set(data)
  })
}

const prompt = {
  ownerId: 'alice',
  memberUids: ['alice'],
  labelId: 'default_alice',
  title: 't',
  content: 'text 3',
  currentVersionId: 'v3',
  versions: [v(1), v(2), v(3)],
}
const update = (data) => db().doc('prompts/p').update(data)

describe('prompt versions', () => {
  beforeEach(() => seed('prompts/p', prompt))

  it('accepts a new version at the end', async () => {
    await assertSucceeds(update({ versions: [v(1), v(2), v(3), v(4)], currentVersionId: 'v4' }))
  })

  it.each([1, 2, 3])('accepts an edit of version %i when it is the current one', async (n) => {
    const versions = [v(1), v(2), v(3)]
    versions[n - 1] = v(n, 'edited')
    await assertSucceeds(update({ versions, currentVersionId: `v${n}`, content: 'edited' }))
  })

  it('accepts a change that leaves the versions alone', async () => {
    await assertSucceeds(update({ title: 'renamed' }))
    await assertSucceeds(update({ versions: [v(1), v(2), v(3)], currentVersionId: 'v1' }))
  })

  it('refuses the removal of a version', async () => {
    await assertFails(update({ versions: [v(1), v(2)], currentVersionId: 'v2' }))
  })

  it('refuses a removal that keeps the count', async () => {
    await assertFails(update({ versions: [v(1), v(2), v(4)], currentVersionId: 'v4' }))
  })

  it('refuses an edit of a version that is not the current one', async () => {
    await assertFails(update({ versions: [v(1, 'rewritten'), v(2), v(3)], currentVersionId: 'v3' }))
  })

  it('refuses the rewrite of 2 versions at once', async () => {
    await assertFails(update({ versions: [v(1, 'a'), v(2, 'b'), v(3)], currentVersionId: 'v1' }))
  })

  it('lets a prompt that has no versions yet get them', async () => {
    const { versions: _, ...old } = prompt
    await seed('prompts/p', old)
    await assertSucceeds(update({ versions: [v(1)], currentVersionId: 'v1' }))
  })
})

describe('label member keys', () => {
  const label = {
    name: 'x',
    type: 'links',
    ownerId: 'alice',
    isShared: true,
    memberUids: ['alice', 'bob'],
    members: { alice: { role: 'owner' }, bob: { role: 'editor' } },
  }
  const change = (data) => db().doc('labels/l1').update(data)

  beforeEach(() => seed('labels/l1', label))

  it('lets the owner change a role', async () => {
    await assertSucceeds(change({ 'members.bob.role': 'viewer' }))
  })

  it('lets the owner rename the label', async () => {
    await assertSucceeds(change({ name: 'y' }))
  })

  it('refuses a new member key', async () => {
    await assertFails(change({ 'members.eve': { role: 'editor' } }))
  })

  it('refuses the removal of a member key', async () => {
    await assertFails(change({ members: { alice: { role: 'owner' } } }))
  })

  it('works on a label with no members map', async () => {
    const { members: _, ...old } = label
    await seed('labels/l1', old)
    await assertSucceeds(change({ name: 'y' }))
  })
})
