// Moving a prompt between labels, run through db.js against the real rules.
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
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

beforeAll(async () => {
  setLogLevel('error')
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-teno-rules-test',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})

beforeEach(async () => {
  await testEnv.clearFirestore()
  await seed('labels/team', {
    ownerId: 'alice',
    name: 'team',
    type: 'prompts',
    memberUids: ['alice', 'bob'],
    members: { alice: { role: 'owner' }, bob: { role: 'editor' } },
  })
})

afterAll(async () => {
  await testEnv.cleanup()
})

async function seed(path, data) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(path).set(data)
  })
}

async function allPrompts() {
  let docs
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const snapshot = await context.firestore().collection('prompts').get()
    docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
  })
  return docs
}

function signIn(uid) {
  holder.db = testEnv.authenticatedContext(uid).firestore()
  return new TeNoDatabase(uid, false)
}

const read = (uid, id) => testEnv.authenticatedContext(uid).firestore().doc(`prompts/${id}`).get()

const created = new Timestamp(1700000000, 123000000)
const versions = [{ id: 'v1', content: 'one', createdAt: created }, { id: 'v2', content: 'two', createdAt: created }]

const stored = (extra) => ({
  title: 't',
  content: 'two',
  label: 'team',
  labelId: 'team',
  ownerId: 'alice',
  memberUids: ['alice', 'bob'],
  currentVersionId: 'v2',
  versions,
  createdAt: created,
  updatedAt: created,
  ...extra,
})

const toPrivate = { labelId: 'default_alice', memberUids: ['alice'] }
const toTeam = { labelId: 'team', memberUids: ['alice', 'bob'] }

describe('movePrompt', () => {
  it('moving out takes the prompt away from the other members and keeps its history', async () => {
    await seed('prompts/p', stored())

    await signIn('alice').movePrompt('p', toPrivate, { label: '' })

    const [moved, ...rest] = await allPrompts()
    expect(rest).toEqual([])
    expect(moved.id).not.toBe('p')
    expect(moved).toMatchObject({ label: '', labelId: 'default_alice', memberUids: ['alice'], content: 'two' })
    expect(moved.versions).toHaveLength(2)
    expect(moved.createdAt.isEqual(created)).toBe(true)
    await assertFails(read('bob', moved.id))
    await assertSucceeds(read('alice', moved.id))
  })

  it('moving in gives the members read access', async () => {
    await seed('prompts/p', stored({ labelId: 'default_alice', memberUids: ['alice'] }))

    await signIn('alice').movePrompt('p', toTeam, {})

    const [moved] = await allPrompts()
    await assertSucceeds(read('bob', moved.id))
  })

  it('saves the edit made in the same step and drops an old members map', async () => {
    await seed('prompts/p', stored({ members: { alice: true, bob: true } }))

    await signIn('alice').movePrompt('p', toPrivate, { title: 'new', label: '' })

    const [moved] = await allPrompts()
    expect(moved.title).toBe('new')
    expect(moved.members).toBeUndefined()
    await assertFails(read('bob', moved.id))
  })

  it('refuses to move when the editor is missing a version saved since it opened', async () => {
    const newer = { id: 'v3', content: 'three', createdAt: created }
    await seed('prompts/p', stored({ versions: [...versions, newer], currentVersionId: 'v3' }))

    await expect(signIn('alice').movePrompt('p', toPrivate, { label: '', versions, currentVersionId: 'v2' }))
      .rejects.toThrow('changed since it was opened')

    const [kept, ...rest] = await allPrompts()
    expect(rest).toEqual([])
    expect(kept.id).toBe('p')
    expect(kept.versions).toHaveLength(3)
  })

  it("an editor cannot move the owner's prompt, and the original stays", async () => {
    await seed('prompts/p', stored())

    await assertFails(signIn('bob').movePrompt('p', { labelId: 'default_bob', memberUids: ['bob'] }, {}))

    expect((await allPrompts()).map((p) => p.id)).toEqual(['p'])
  })
})
