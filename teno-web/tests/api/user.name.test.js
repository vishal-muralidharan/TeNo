import { describe, it, expect, vi, beforeEach } from 'vitest'

const state = vi.hoisted(() => ({ steps: [], labels: [], failAt: null, user: null }))
const step = vi.hoisted(() => (name, detail) => {
  if (state.failAt === name) throw new Error('offline')
  state.steps.push([name, detail])
})

vi.mock('../../src/firebase', () => ({ auth: { get currentUser() { return state.user } }, db: {} }))
vi.mock('firebase/auth', () => ({
  EmailAuthProvider: {},
  reauthenticateWithCredential: vi.fn(),
  updateProfile: vi.fn(async (user, profile) => { step('account', profile); Object.assign(user, profile) }),
}))
vi.mock('firebase/firestore', () => ({
  doc: (_db, ...parts) => parts.join('/'),
  collection: (_db, name) => name,
  where: (...parts) => parts,
  query: (...parts) => parts,
  serverTimestamp: () => 'now',
  getDoc: vi.fn(),
  getDocs: vi.fn(async (query) => { step('find', query); return { docs: state.labels.map(([ref, data]) => ({ ref, data: () => data })) } }),
  setDoc: vi.fn(async (ref, data, options) => step('profile', [ref, data, options])),
  writeBatch: () => {
    const updates = []
    return { update: (ref, data) => updates.push([ref, data]), commit: async () => step('labels', updates) }
  },
}))

import { cleanName, updateDisplayName } from '../../src/api/user'

const label = (ref, members) => [ref, { ownerId: 'u1', members }]
const names = () => state.steps.map(([name]) => name)

beforeEach(() => {
  state.steps = []
  state.failAt = null
  state.labels = [label('labels/a', { u1: { role: 'owner', name: 'Old' } })]
  state.user = { uid: 'u1', displayName: 'Old', getIdToken: vi.fn(async () => 't') }
})

describe('cleanName', () => {
  it.each([[' Ann ', 'Ann'], ['x', 'x'], ['x'.repeat(100), 'x'.repeat(100)], [` ${'x'.repeat(100)} `, 'x'.repeat(100)], ['', null], ['   ', null], ['x'.repeat(101), null]])(
    'of %j', (name, expected) => expect(cleanName(name)).toBe(expected))
})

describe('updateDisplayName', () => {
  it('changes the profile, the owned labels and the account, in that order', async () => {
    await updateDisplayName('  New Name ')
    expect(state.steps).toEqual([
      ['find', ['labels', ['ownerId', '==', 'u1']]],
      ['profile', ['users/u1', { name: 'New Name', updatedAt: 'now' }, { merge: true }]],
      ['labels', [['labels/a', { 'members.u1.name': 'New Name', updatedAt: 'now' }]]],
      ['account', { displayName: 'New Name' }],
    ])
    expect(state.user.getIdToken).toHaveBeenCalledWith(true)
  })

  it.each(['find', 'profile', 'labels', 'account'])('keeps the old name when the %s step fails, and works when repeated', async (name) => {
    state.failAt = name
    await expect(updateDisplayName('New')).rejects.toThrow('offline')
    expect(state.user.displayName).toBe('Old')
    state.failAt = null
    await updateDisplayName('New')
    expect(state.user.displayName).toBe('New')
  })

  it('leaves labels alone that hold no name for the owner', async () => {
    state.labels = [label('labels/a', { u1: 'owner' }), label('labels/b', undefined), label('labels/c', { u2: { name: 'x' } })]
    await updateDisplayName('New')
    expect(names()).toEqual(['find', 'profile', 'account'])
  })

  it('splits many labels into batches', async () => {
    state.labels = Array.from({ length: 460 }, (_, i) => label(`labels/${i}`, { u1: { name: 'Old' } }))
    await updateDisplayName('New')
    expect(state.steps.filter(([name]) => name === 'labels').map(([, updates]) => updates.length)).toEqual([450, 10])
  })

  it('succeeds when only the token refresh fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    state.user.getIdToken.mockRejectedValue(new Error('offline'))
    await updateDisplayName('New')
    expect(state.user.displayName).toBe('New')
    error.mockRestore()
  })

  it('refuses an invalid name and a missing user without writing', async () => {
    await expect(updateDisplayName('  ')).rejects.toThrow('Invalid name.')
    state.user = null
    await expect(updateDisplayName('New')).rejects.toThrow('No user')
    expect(state.steps).toEqual([])
  })
})
