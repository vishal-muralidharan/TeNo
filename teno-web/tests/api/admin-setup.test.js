/**
 * api/admin-init.test.js
 *
 * The API functions share one Firebase Admin initialiser (api/_lib/admin.js).
 * A misconfigured deploy must say so, without logging the value of the variable.
 */

import { inspect } from 'node:util'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const state = vi.hoisted(() => ({ apps: [], initialized: 0, verifyIdToken: null }))

vi.mock('firebase-admin/app', () => ({
  getApps: () => state.apps,
  initializeApp: () => {
    state.initialized += 1
    const app = { name: '[DEFAULT]' }
    state.apps.push(app)
    return app
  },
  // The real cert() throws on an object that is not a service account.
  cert: (account) => {
    if (!account?.private_key) throw new Error('Service account object must contain a string "private_key" property.')
    return {}
  },
}))

vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: (...args) => state.verifyIdToken(...args), getUser: async () => ({}) }),
}))

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({
    collection: () => ({
      where: () => {
        const query = { limit: () => query, get: async () => ({ empty: true, docs: [] }) }
        return query
      },
      doc: () => ({ get: async () => ({ exists: false }) }),
    }),
  }),
  FieldValue: {},
}))

const SERVICE_ACCOUNT = JSON.stringify({ project_id: 'p', private_key: 'k', client_email: 'e' })

const HANDLERS = {
  joinLabel: { load: () => import('../../api/joinLabel'), body: { inviteToken: 't', idToken: 'i' } },
  removeMember: { load: () => import('../../api/removeMember'), body: { labelId: 'l', targetUid: 'u', idToken: 'i' } },
}

vi.mock('../../api/_lib/rateLimit.js', () => ({ isLimited: async () => false, recordFailure: async () => {} }))

async function call(name, { method = 'POST', body = HANDLERS[name].body } = {}) {
  const handler = (await HANDLERS[name].load()).default
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
  await handler({ method, body, headers: {} }, res)
  return { status: res.status.mock.calls[0]?.[0], json: res.json.mock.calls[0]?.[0] }
}

describe('shared Firebase Admin initialiser', () => {
  let errorSpy
  const original = process.env.FIREBASE_SERVICE_ACCOUNT

  beforeEach(() => {
    vi.resetModules()
    state.apps.length = 0
    state.initialized = 0
    state.verifyIdToken = vi.fn(async () => ({ uid: 'u' }))
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    errorSpy.mockRestore()
    if (original === undefined) delete process.env.FIREBASE_SERVICE_ACCOUNT
    else process.env.FIREBASE_SERVICE_ACCOUNT = original
  })

  const logged = () => errorSpy.mock.calls.map((args) => args.map((a) => inspect(a)).join(' ')).join('\n')

  describe.each(Object.keys(HANDLERS))('%s', (name) => {
    it('answers 500 Server misconfigured when the variable is missing', async () => {
      delete process.env.FIREBASE_SERVICE_ACCOUNT
      const res = await call(name)
      expect(res).toEqual({ status: 500, json: expect.objectContaining({ error: 'Server misconfigured' }) })
      expect(state.verifyIdToken).not.toHaveBeenCalled()
      expect(logged()).toContain('FIREBASE_SERVICE_ACCOUNT is missing')
    })

    it('does not log the value of a variable that is not valid JSON', async () => {
      process.env.FIREBASE_SERVICE_ACCOUNT = 'SECRETVALUE{'
      const res = await call(name)
      expect(res).toEqual({ status: 500, json: expect.objectContaining({ error: 'Server misconfigured' }) })
      expect(logged()).toContain('FIREBASE_SERVICE_ACCOUNT is not valid JSON')
      expect(logged()).not.toContain('SECRET')
    })

    it('answers 500 Server misconfigured for JSON that is not a service account', async () => {
      process.env.FIREBASE_SERVICE_ACCOUNT = '{"project_id":"p"}'
      const res = await call(name)
      expect(res).toEqual({ status: 500, json: expect.objectContaining({ error: 'Server misconfigured' }) })
    })

    it('still checks the method and the body before the settings', async () => {
      delete process.env.FIREBASE_SERVICE_ACCOUNT
      expect((await call(name, { method: 'GET' })).status).toBe(405)
      expect((await call(name, { body: {} })).status).toBe(400)
    })
  })

  it('initialises only once across the functions', async () => {
    process.env.FIREBASE_SERVICE_ACCOUNT = SERVICE_ACCOUNT
    expect((await call('joinLabel')).status).toBe(404)
    expect((await call('removeMember')).status).toBe(404)
    expect((await call('joinLabel')).status).toBe(404)
    expect(state.initialized).toBe(1)
  })

  it('exports the write chunk size', async () => {
    // A variable path, so that the suite loads while the module does not exist yet.
    const path = '../../api/_lib/admin.js'
    const admin = await import(/* @vite-ignore */ path)
    expect(admin.CHUNK_SIZE).toBe(450)
  })
})
