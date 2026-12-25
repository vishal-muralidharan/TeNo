// Importing a file, run through db.js against the real rules.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'fs'
import { setLogLevel, Timestamp } from 'firebase/firestore'
import { TeNoDatabase } from '../../src/lib/db'
import { planImport, readImport } from '../../src/lib/importData'

const holder = vi.hoisted(() => ({ db: null }))
vi.mock('../../src/firebase', () => ({
  get db() {
    return holder.db
  },
  auth: {},
}))

let testEnv
const list = async (path) => {
  let docs
  await testEnv.withSecurityRulesDisabled(async (context) => { docs = (await context.firestore().collection(path).get()).docs })
  return docs.map((item) => item.data())
}
const at = new Timestamp(1700000000, 123000000)
const FILE = JSON.stringify({
  links: [{ url: 'HTTPS://A.com', nickname: 'x'.repeat(300), description: 'd'.repeat(2000), label: 'l'.repeat(200), createdAt: at, ownerId: 'bob', memberUids: ['bob'], labelId: 'team' }, { url: 'javascript:alert(1)' }],
  cart_items: [{ url: 'https://shop.com' }],
  reminders: [{ text: 'open', dueAt: at }, { text: 'done', completedAt: at }],
  prompts: [{ title: 'P', currentVersionId: 'v2', versions: [{ id: 'v1', content: 'one', createdAt: at }, { id: 'v2', content: 'two', createdAt: at }], ownerId: 'bob', labelId: 'team' }],
})

beforeAll(async () => {
  setLogLevel('error')
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-teno-rules-test',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
beforeEach(() => testEnv.clearFirestore())
afterAll(() => testEnv.cleanup())

describe.each([[false, 'users/alice/saved_links'], [true, 'links']])('import, new schema %s', (isNewSchema, linksPath) => {
  const run = async (text) => {
    holder.db = testEnv.authenticatedContext('alice').firestore()
    const database = new TeNoDatabase('alice', isNewSchema)
    const plan = planImport(readImport(text).items, await database.loadForImport())
    const saved = []
    await database.importItems(plan.fresh, (count) => saved.push(count))
    return { plan, saved, database }
  }

  it('saves every kind as private items, and a second import adds nothing', async () => {
    const { plan, saved } = await run(FILE)
    expect(plan.counts.links).toEqual({ fresh: 1, duplicate: 0, skipped: 1 })
    expect(saved).toEqual([5])

    const [link] = await list(linksPath)
    expect(link).toMatchObject({ url: 'https://a.com/', createdAt: at })
    expect(link.nickname).toHaveLength(200)
    if (isNewSchema) expect(link).toMatchObject({ ownerId: 'alice', labelId: 'default_alice', memberUids: ['alice'] })
    expect(await list('users/alice/cart_items')).toHaveLength(1)
    const reminders = await list('users/alice/reminders')
    expect(reminders.find(({ text }) => text === 'open').dueAt).toEqual(at)
    expect(reminders.find(({ text }) => text === 'done').completedAt).toEqual(at)
    const [prompt] = await list('prompts')
    expect(prompt).toMatchObject({ content: 'two', currentVersionId: 'v2', ownerId: 'alice', labelId: 'default_alice', memberUids: ['alice'], versions: [{ id: 'v1', content: 'one', createdAt: at }, { id: 'v2', content: 'two', createdAt: at }] })

    expect((await run(FILE)).plan.total).toBe(0)
  })

  it('finds nothing new in an export of what is saved', async () => {
    const database = await run(FILE).then(({ database }) => database)
    const { links, cart, reminders, prompts } = await database.loadForImport()
    const { plan } = await run(JSON.stringify({ links, cart_items: cart, reminders, prompts }))
    expect(plan.counts).toEqual({
      links: { fresh: 0, duplicate: 1, skipped: 0 }, cart: { fresh: 0, duplicate: 1, skipped: 0 },
      reminders: { fresh: 0, duplicate: 2, skipped: 0 }, prompts: { fresh: 0, duplicate: 1, skipped: 0 },
    })
  })

  it('saves more items than fit in one batch', async () => {
    const { saved } = await run(JSON.stringify({ links: Array.from({ length: 460 }, (_, index) => ({ url: `https://a.com/${index}` })) }))
    expect(saved).toEqual([450, 10])
    expect(await list(linksPath)).toHaveLength(460)
  })
})
