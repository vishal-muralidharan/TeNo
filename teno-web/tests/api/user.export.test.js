import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../src/firebase', () => ({
  auth: { currentUser: { uid: 'alice' } },
  db: { __db: true },
}))

// Each collection or document is a tagged path string; getDocs answers from `data`.
const state = { data: {}, fail: new Set(), profileFails: false }

vi.mock('firebase/firestore', () => ({
  doc: (_db, ...segs) => ({ kind: 'doc', path: segs.join('/') }),
  collection: (_db, ...segs) => ({ kind: 'col', path: segs.join('/') }),
  where: () => ({}),
  query: (col) => col,
  updateDoc: vi.fn(),
  getDoc: vi.fn(async () => {
    if (state.profileFails) throw new Error('boom')
    return { exists: () => true, data: () => ({ name: 'Alice' }) }
  }),
  getDocs: vi.fn(async (col) => {
    if (state.fail.has(col.path)) throw new Error('denied')
    const rows = state.data[col.path] || []
    return { forEach: (fn) => rows.forEach(([id, d]) => fn({ id, data: () => d })) }
  }),
}))

import { exportUserData } from '../../src/api/user'

beforeEach(() => {
  state.data = {
    'users/alice/saved_links': [['l1', { url: 'https://a.com' }]],
    'users/alice/settings': [['ui', { theme: 'dark' }]],
    prompts: [['p1', { ownerId: 'alice', title: 'mine' }], ['p2', { ownerId: 'bob', title: 'theirs' }]],
    cart_items: [['c1', { ownerId: 'bob' }]],
    reminders: [['r1', { ownerId: 'bob' }]],
    labels: [['L1', { ownerId: 'alice' }], ['L2', { ownerId: 'bob' }]],
  }
  state.fail = new Set()
  state.profileFails = false
})

describe('exportUserData', () => {
  it('export contains saved_links, settings and prompts', async () => {
    const out = await exportUserData()
    expect(out.saved_links).toEqual([{ id: 'l1', url: 'https://a.com' }])
    expect(out.settings).toEqual([{ id: 'ui', theme: 'dark' }])
    expect(out.prompts.map((p) => p.id)).toEqual(['p1'])
    expect(out.shared_cart_items).toHaveLength(1)
    expect(out.shared_reminders).toHaveLength(1)
    expect(out.labels.map((l) => l.exportRole)).toEqual(['owner', 'member'])
  })

  it('export contains completed reminders with their due date and completion time', async () => {
    const done = { text: 'Call', label: 'home', dueAt: '2026-02-01', completedAt: '2026-03-01' }
    state.data['users/alice/reminders'] = [['r1', done], ['r2', { text: 'Open' }]]
    const out = await exportUserData()
    expect(JSON.stringify(out)).toContain(JSON.stringify({ id: 'r1', ...done }))
    expect(JSON.stringify(out)).toContain('"Open"')
  })

  it('one failing source adds an errors entry and the rest is returned', async () => {
    state.fail.add('users/alice/settings')
    const out = await exportUserData()
    expect(out.errors).toHaveLength(1)
    expect(out.errors[0].source).toBe('settings')
    expect(out.saved_links).toHaveLength(1)
  })

  it('a profile read failure throws Failed to export user data.', async () => {
    state.profileFails = true
    await expect(exportUserData()).rejects.toThrow('Failed to export user data.')
  })
})
