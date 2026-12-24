/**
 * scripts/migration001.test.js
 *
 * migrations/data/001 moves users/{uid}/saved_links into the root schema. It is run by hand
 * against real data, so it must be safe to run again after it stopped half way.
 * It runs here against a small in-memory database only.
 */

import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'

const require = createRequire(import.meta.url)
const Module = require('node:module')

// Loading the script must never reach Firebase or a key file: a mistake here would run the
// migration on real data during `npm test`. Both are refused while the script loads and runs.
const loadModule = Module._load
beforeAll(() => {
  Module._load = function guarded(request, ...rest) {
    if (/firebase-admin|service-?account/i.test(request)) throw new Error(`refused in tests: ${request}`)
    return loadModule.call(this, request, ...rest)
  }
})
afterAll(() => {
  Module._load = loadModule
})

const load = () => require(path.join(process.cwd(), '..', 'migrations', 'data', '001_migrate_to_unified_schema.js'))

const FieldValue = { serverTimestamp: () => 'now' }

function createDb(users) {
  const store = new Map()
  for (const [uid, count] of Object.entries(users)) {
    store.set(`users/${uid}`, {})
    for (let i = 0; i < count; i += 1) store.set(`users/${uid}/saved_links/s${i}`, { url: `https://example.com/${i}` })
  }
  let nextId = 0
  const state = { commits: 0, failOnCommit: null }

  const snapshot = (entries) => ({
    size: entries.length,
    empty: entries.length === 0,
    docs: entries.map(([docPath, data]) => ({ id: docPath.split('/').pop(), ref: ref(docPath), data: () => ({ ...data }) })),
  })
  const children = (collectionPath) =>
    [...store.entries()].filter(([p]) => p.startsWith(`${collectionPath}/`) && p.split('/').length === collectionPath.split('/').length + 1)

  function ref(docPath) {
    return { id: docPath.split('/').pop(), path: docPath, collection: (name) => collection(`${docPath}/${name}`) }
  }
  function query(collectionPath, filters) {
    return {
      where: (field, op, value) => query(collectionPath, [...filters, [field, value]]),
      get: async () => snapshot(children(collectionPath).filter(([, data]) => filters.every(([f, v]) => data[f] === v))),
    }
  }
  function collection(collectionPath) {
    return { ...query(collectionPath, []), doc: (id) => ref(`${collectionPath}/${id ?? `auto${(nextId += 1)}`}`) }
  }

  return {
    store,
    state,
    collection,
    batch() {
      const ops = []
      let committed = false
      return {
        set: (target, data) => ops.push(() => store.set(target.path, data)),
        update: (target, data) => ops.push(() => store.set(target.path, { ...store.get(target.path), ...data })),
        commit: async () => {
          if (committed) throw new Error('a committed batch cannot be used again')
          if (ops.length > 500) throw new Error('a batch holds at most 500 writes')
          state.commits += 1
          if (state.commits === state.failOnCommit) throw new Error('unavailable')
          committed = true
          ops.forEach((op) => op())
        },
      }
    },
  }
}

const root = (db, name) => [...db.store.entries()].filter(([p]) => p.startsWith(`${name}/`)).map(([, data]) => data)

const run = (db, options = {}) => load().migrateData(db, { FieldValue, write: () => {}, ...options })

describe('migration 001', () => {
  it('creates one links label per user and copies every link', async () => {
    const db = createDb({ a: 2, b: 1, empty: 0 })
    await run(db)

    expect(root(db, 'labels')).toHaveLength(2)
    expect(root(db, 'labels')[0]).toMatchObject({ type: 'links', ownerId: 'a', memberUids: ['a'], isShared: false, isDefaultMigrationLabel: true })
    expect(root(db, 'links')).toHaveLength(3)
    expect(root(db, 'links')[0]).toMatchObject({ ownerId: 'a', memberUids: ['a'], migratedFrom: 'users/a/saved_links/s0' })
    expect(db.store.has('users/a/saved_links/s0')).toBe(true)
  })

  it('handles more links than one batch holds', async () => {
    const db = createDb({ a: 1201 })
    await run(db)
    expect(root(db, 'links')).toHaveLength(1201)
    expect(root(db, 'labels')).toHaveLength(1)
  })

  it('changes nothing when it is run again', async () => {
    const db = createDb({ a: 3 })
    await run(db)
    const before = [...db.store.keys()]
    await run(db)
    expect([...db.store.keys()]).toEqual(before)
  })

  it('finishes a half migrated user without duplicates', async () => {
    const db = createDb({ a: 1201 })
    db.state.failOnCommit = 2
    await expect(run(db)).rejects.toThrow('unavailable')
    expect(root(db, 'links').length).toBeGreaterThan(0)
    expect(root(db, 'links').length).toBeLessThan(1201)

    db.state.failOnCommit = null
    await run(db)
    expect(root(db, 'labels')).toHaveLength(1)
    expect(new Set(root(db, 'links').map((l) => l.migratedFrom)).size).toBe(1201)
    expect(root(db, 'links')).toHaveLength(1201)
  })

  it('adds the missing type to a label from an earlier run', async () => {
    const db = createDb({ a: 1 })
    db.store.set('labels/old', { ownerId: 'a', isDefaultMigrationLabel: true, memberUids: ['a'] })
    await run(db)
    expect(db.store.get('labels/old').type).toBe('links')
    expect(root(db, 'labels')).toHaveLength(1)
    expect(root(db, 'links')[0].labelId).toBe('old')
  })

  it('adds the missing type even when every link was copied by an earlier run', async () => {
    const db = createDb({ a: 1 })
    db.store.set('labels/old', { ownerId: 'a', isDefaultMigrationLabel: true, memberUids: ['a'] })
    db.store.set('links/done', { ownerId: 'a', labelId: 'old', memberUids: ['a'], migratedFrom: 'users/a/saved_links/s0' })

    await run(db, { dryRun: true })
    expect(db.store.get('labels/old').type).toBeUndefined()

    await run(db)
    expect(db.store.get('labels/old').type).toBe('links')
    expect(root(db, 'links')).toHaveLength(1)
  })

  it('writes nothing on a dry run', async () => {
    const db = createDb({ a: 3 })
    const lines = []
    await run(db, { dryRun: true, write: (line) => lines.push(line) })
    expect(root(db, 'labels')).toHaveLength(0)
    expect(root(db, 'links')).toHaveLength(0)
    expect(db.state.commits).toBe(0)
    expect(lines.join('\n')).toContain('3')
  })
})
