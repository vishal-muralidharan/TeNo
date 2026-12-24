import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel } from 'firebase/firestore'

// Field types and sizes on root links and prompts. An update is checked only on the
// fields it changes, so a document that already breaks a limit can still be edited.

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

const base = { ownerId: 'alice', memberUids: ['alice'], labelId: 'default_alice' }
const link = (extra) => ({ ...base, url: 'https://example.com', nickname: 'n', description: '', label: '', ...extra })
const prompt = (extra) => ({ ...base, title: 't', content: 'c', label: '', versions: [], ...extra })
const long = (n) => 'x'.repeat(n)

const create = (name, data) => db().collection(name).doc('a').set(data)

async function seed(name, data) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection(name).doc('old').set(data)
  })
}
const update = (name, data) => db().collection(name).doc('old').update(data)

describe('link fields', () => {
  it.each([
    ['a normal link', link()],
    ['an empty alternate url', link({ altUrl: '' })],
    ['an http url', link({ url: 'http://example.com' })],
    ['fields at their limits', link({ nickname: long(200), description: long(1000), label: long(100) })],
    ['a link with no optional fields', { ...base, url: 'https://example.com' }],
  ])('accepts %s', async (_, data) => {
    await assertSucceeds(create('links', data))
  })

  it.each([
    ['a javascript url', link({ url: 'javascript:alert(1)' })],
    ['a url without a scheme', link({ altUrl: 'httpbin.org' })],
    ['a url that is not a string', link({ url: 5 })],
    ['a url over 2048 characters', link({ url: `https://${long(2048)}` })],
    ['a nickname over 200', link({ nickname: long(201) })],
    ['a description over 1000', link({ description: long(1001) })],
    ['a label over 100', link({ label: long(101) })],
    ['a nickname that is not a string', link({ nickname: { a: 1 } })],
  ])('refuses %s', async (_, data) => {
    await assertFails(create('links', data))
  })

  it('refuses a bad value on update', async () => {
    await seed('links', link())
    await assertFails(update('links', { url: 'javascript:alert(1)' }))
    await assertFails(update('links', { description: long(1001) }))
  })

  it('still lets an old link with bad stored values be edited elsewhere', async () => {
    await seed('links', link({ url: 'example.com', altUrl: 'httpbin.org', description: long(5000), nickname: null }))
    await assertSucceeds(update('links', { isFavorite: true }))
    await assertSucceeds(update('links', { label: 'work' }))
    await assertSucceeds(update('links', { url: 'https://example.com' }))
  })
})

describe('prompt fields', () => {
  const versions = (n) => Array.from({ length: n }, (_, i) => ({ id: `v${i + 1}`, content: 'c' }))

  it('accepts a prompt at the limits', async () => {
    await assertSucceeds(create('prompts', prompt({ title: long(200), content: long(100000), versions: versions(200) })))
  })

  it.each([
    ['a title over 200', prompt({ title: long(201) })],
    ['content over 100000', prompt({ content: long(100001) })],
    ['a label over 100', prompt({ label: long(101) })],
    ['versions that are not a list', prompt({ versions: 'x' })],
    ['more than 200 versions', prompt({ versions: versions(201) })],
  ])('refuses %s', async (_, data) => {
    await assertFails(create('prompts', data))
  })

  it('still lets a prompt with an old long title be edited elsewhere', async () => {
    await seed('prompts', prompt({ title: long(500) }))
    await assertSucceeds(update('prompts', { content: 'new' }))
    await assertFails(update('prompts', { title: long(501) }))
  })
})
