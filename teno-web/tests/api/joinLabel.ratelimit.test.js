/**
 * api/joinLabel.ratelimit.test.js
 *
 * A signed in user gets 10 wrong invite tokens in 15 minutes, then 429. The count lives in
 * rate_limits/{uid}, which only the server can reach, and goes when the account is deleted.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const state = vi.hoisted(() => ({ db: null, uid: 'guesser' }))

vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: vi.fn(() => [{}]), cert: vi.fn() }))
vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: async () => ({ uid: state.uid, name: 'N', email: 'n@example.com' }) }),
}))
vi.mock('firebase-admin/firestore', () => {
  const at = (millis) => ({ toMillis: () => millis })
  return {
    getFirestore: () => state.db,
    Timestamp: { now: () => at(Date.now()), fromMillis: at, fromDate: (date) => at(date.getTime()) },
    FieldValue: { arrayUnion: vi.fn(), arrayRemove: vi.fn(), delete: vi.fn(), serverTimestamp: vi.fn(() => 'now') },
  }
})

import joinLabel from '../../api/joinLabel'
import { deleteUserData } from '../../api/_lib/deleteUserData'

// Firestore gives a stored Date back as a Timestamp.
const stored = (data) =>
  Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, value instanceof Date ? { toMillis: () => value.getTime() } : value]),
  )

function createDb() {
  const docs = new Map()
  const lookups = { labels: 0 }
  const label = { id: 'label-1', ref: {}, data: () => ({ memberUids: [state.uid], name: 'L', type: 'links' }) }

  const ref = (path) => ({
    path,
    get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }),
    set: async (data) => docs.set(path, stored(data)),
    delete: async () => docs.delete(path),
  })

  const collection = (name) => {
    let token
    const query = {
      doc: (id) => ref(`${name}/${id}`),
      where: (field, op, value) => {
        if (field === 'inviteToken') token = value
        return query
      },
      limit: () => query,
      get: async () => {
        if (name === 'labels') lookups.labels += 1
        const found = name === 'labels' && token === 'right' ? [label] : []
        return { empty: found.length === 0, size: found.length, docs: found }
      },
    }
    return query
  }

  return {
    docs,
    lookups,
    collection,
    runTransaction: async (run) =>
      run({
        get: (target) => target.get(),
        set: (target, data) => docs.set(target.path, stored(data)),
        update: (target, data) => docs.set(target.path, { ...docs.get(target.path), ...stored(data) }),
      }),
    recursiveDelete: async () => {},
  }
}

const join = async (inviteToken) => {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() }
  await joinLabel({ method: 'POST', body: { inviteToken, idToken: 't' } }, res)
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0], res }
}

const guess = async (times) => {
  for (let i = 0; i < times; i += 1) expect((await join('wrong')).status).toBe(404)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
  state.db = createDb()
  state.uid = 'guesser'
})

afterEach(() => {
  vi.useRealTimers()
})

describe('joinLabel rate limit', () => {
  it('answers 429 with Retry-After after 10 wrong tokens, without looking up the next one', async () => {
    await guess(10)
    const lookups = state.db.lookups.labels

    const blocked = await join('right')
    expect(blocked.status).toBe(429)
    expect(blocked.body).toEqual(expect.objectContaining({ error: 'Too many attempts' }))
    expect(blocked.res.setHeader).toHaveBeenCalledWith('Retry-After', 900)
    expect(state.db.lookups.labels).toBe(lookups)
  })

  it('counts each user on their own', async () => {
    await guess(10)
    state.uid = 'someone-else'
    expect((await join('wrong')).status).toBe(404)
  })

  it('does not count a right token', async () => {
    for (let i = 0; i < 15; i += 1) expect((await join('right')).status).toBe(200)
    expect(state.db.docs.size).toBe(0)
  })

  it('starts again after 15 minutes', async () => {
    await guess(10)
    vi.advanceTimersByTime(15 * 60 * 1000 + 1)
    await guess(10)
    expect((await join('wrong')).status).toBe(429)
  })

  it('keeps the window of the first wrong token', async () => {
    await guess(9)
    vi.advanceTimersByTime(14 * 60 * 1000)
    await guess(1)
    vi.advanceTimersByTime(60 * 1000 + 1)
    expect((await join('wrong')).status).toBe(404)
  })

  it('is forgotten when the account is deleted', async () => {
    await guess(1)
    expect(state.db.docs.has('rate_limits/guesser')).toBe(true)
    await deleteUserData(state.db, 'guesser')
    expect(state.db.docs.has('rate_limits/guesser')).toBe(false)
  })
})
