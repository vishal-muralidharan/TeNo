/**
 * api/logging.test.js
 *
 * Each failure is 1 JSON line with a request id, and the caller gets the same id, so a user
 * report can be traced to a log line. Tokens and request bodies are never logged.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const state = vi.hoisted(() => ({ verifyIdToken: null, db: null }))

vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn(), getApps: vi.fn(() => [{}]), cert: vi.fn() }))
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken: (...args) => state.verifyIdToken(...args) }) }))
vi.mock('firebase-admin/firestore', () => ({ getFirestore: () => state.db, FieldValue: {} }))
vi.mock('../../api/_lib/rateLimit.js', () => ({ isLimited: async () => false, recordFailure: async () => {} }))

const HANDLERS = {
  joinLabel: { load: () => import('../../api/joinLabel.js'), body: { inviteToken: 'secret-invite', idToken: 'secret-token' } },
  removeMember: { load: () => import('../../api/removeMember.js'), body: { labelId: 'l', targetUid: 'u', idToken: 'secret-token' } },
  'delete-account': { load: () => import('../../api/delete-account.js'), body: {} },
}

async function call(name, headers = {}, body = HANDLERS[name].body) {
  const handler = (await HANDLERS[name].load()).default
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() }
  await handler({ method: 'POST', headers: { authorization: 'Bearer secret-token', ...headers }, body }, res)
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] }
}

const lines = () => console.error.mock.calls.map((args) => {
  expect(args).toHaveLength(1)
  return JSON.parse(args[0])
})

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  state.verifyIdToken = async () => ({ uid: 'user-1', name: 'N', email: 'n@example.com', auth_time: Math.floor(Date.now() / 1000) })
  const fail = () => {
    throw new Error('database down')
  }
  state.db = { collection: fail, batch: fail, recursiveDelete: fail }
})

afterEach(() => {
  console.error.mockRestore()
})

describe.each(Object.keys(HANDLERS))('api/%s logging', (name) => {
  it('writes 1 JSON line for a failure and returns the same request id', async () => {
    const res = await call(name, { 'x-vercel-id': 'req-123' })

    expect(res.status).toBe(500)
    expect(res.body).toMatchObject({ error: 'Internal Server Error', requestId: 'req-123' })
    expect(lines()).toEqual([
      { level: 'error', event: `${name}.failed`, requestId: 'req-123', uid: 'user-1', message: 'database down' },
    ])
    expect(console.error.mock.calls.join()).not.toMatch(/secret-/)
  })

  it('makes a request id when Vercel sends none', async () => {
    const res = await call(name)
    expect(res.body.requestId).toMatch(/^[0-9a-f-]{36}$/)
    expect(lines()[0].requestId).toBe(res.body.requestId)
  })
})

describe('error responses', () => {
  it('carry the request id on a refused request too', async () => {
    const res = await call('joinLabel', { 'x-vercel-id': 'req-9' }, {})
    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Invalid request', requestId: 'req-9' })
  })
})
