import { beforeEach, describe, expect, it, vi } from 'vitest'
import { onSnapshot } from 'firebase/firestore'
import { TeNoDatabase } from '../../src/lib/db'

const snapshot = ({ fromCache, changes = 0 }) => ({ docs: [], metadata: { fromCache }, docChanges: () => Array(changes).fill({}) })

describe('lists after a lost connection', () => {
  let listeners
  beforeEach(() => {
    listeners = []
    vi.mocked(onSnapshot).mockReset().mockImplementation((_query, options, next) => {
      listeners.push({ options, next })
      return vi.fn()
    })
  })

  it.each([
    ['links in the new layout', true, 'subscribeLinks'],
    ['links', false, 'subscribeLinks'],
    ['cart', false, 'subscribeCart'],
    ['reminders', false, 'subscribeReminders'],
  ])('%s: tells when the server confirms an empty list', (_name, isNewSchema, method) => {
    const callback = vi.fn()
    new TeNoDatabase('u1', isNewSchema)[method](callback)
    const send = (state) => listeners.forEach(({ next }) => next(snapshot(state)))

    expect(listeners.every(({ options }) => options.includeMetadataChanges)).toBe(true)
    send({ fromCache: true })
    expect(callback.mock.lastCall[0].metadata.fromCache).toBe(true)
    send({ fromCache: false })
    expect(callback.mock.lastCall[0].metadata.fromCache).toBe(false)
  })

  it('does not report a change that is only about a pending write', () => {
    const callback = vi.fn()
    new TeNoDatabase('u1', true).subscribeLinks(callback)

    listeners[0].next(snapshot({ fromCache: false, changes: 1 }))
    listeners[0].next(snapshot({ fromCache: false }))
    expect(callback).toHaveBeenCalledTimes(1)

    listeners[0].next(snapshot({ fromCache: false, changes: 1 }))
    expect(callback).toHaveBeenCalledTimes(2)
  })
})
