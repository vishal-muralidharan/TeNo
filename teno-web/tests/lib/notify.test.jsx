/**
 * notify.test.jsx
 *
 * Sound and notifications are extras: when the browser lacks or blocks them, nothing may throw.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const stubNotification = (permission, answer = permission) => {
  const Notification = vi.fn(function Notification() {})
  Notification.permission = permission
  Notification.requestPermission = vi.fn(async () => answer)
  vi.stubGlobal('Notification', Notification)
  return Notification
}

const stubAudio = (state) => {
  const tones = []
  const context = {
    state,
    currentTime: 0,
    resume: vi.fn(async () => { context.state = 'running' }),
    createOscillator: () => {
      const tone = { frequency: {}, connect: (next) => next, start: vi.fn(), stop: vi.fn() }
      tones.push(tone)
      return tone
    },
    createGain: () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: (next) => next }),
  }
  vi.stubGlobal('AudioContext', vi.fn(function AudioContext() { return context }))
  return { context, tones }
}

let notify
beforeEach(async () => {
  vi.resetModules()
  notify = await import('../../src/lib/notify')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('notifications', () => {
  it('sends one when allowed', () => {
    const Notification = stubNotification('granted')
    expect(notify.showNotification('TeNo', 'Done', 'tag')).toBe(true)
    expect(Notification).toHaveBeenCalledWith('TeNo', { body: 'Done', tag: 'tag' })
  })

  it.each(['denied', 'default'])('sends none and never asks when the permission is %s', (permission) => {
    const Notification = stubNotification(permission)
    expect(notify.showNotification('TeNo', 'Done')).toBe(false)
    expect(Notification).not.toHaveBeenCalled()
    expect(Notification.requestPermission).not.toHaveBeenCalled()
  })

  it('does not throw without support, or where the constructor throws (Chrome on Android)', () => {
    vi.stubGlobal('Notification', undefined)
    expect(notify.notificationStatus()).toBe('unsupported')
    expect(notify.showNotification('TeNo', 'Done')).toBe(false)

    const Notification = stubNotification('granted')
    Notification.mockImplementation(() => { throw new TypeError('Illegal constructor') })
    expect(notify.showNotification('TeNo', 'Done')).toBe(false)
  })
})

describe('sound', () => {
  it('beeps when sound is allowed', async () => {
    const { tones } = stubAudio('running')
    await notify.playAlertSound()
    expect(tones).toHaveLength(3)
  })

  it('does not beep late when the browser holds sound back until the next click', async () => {
    vi.useFakeTimers()
    const { context, tones } = stubAudio('suspended')
    let allow
    context.resume = () => new Promise((resolve) => { allow = resolve })
    const played = notify.playAlertSound()
    vi.advanceTimersByTime(60 * 1000)
    allow()
    await played
    expect(tones).toHaveLength(0)
  })

  it('is silent without support', async () => {
    await expect(notify.playAlertSound()).resolves.toBeUndefined()
    expect(() => notify.primeAlertSound()).not.toThrow()
  })
})

describe('alertOnce', () => {
  it('runs in the tab that gets the lock only', async () => {
    const held = new Set()
    vi.stubGlobal('navigator', { locks: { request: async (name, _options, run) => {
      if (held.has(name)) return run(null)
      held.add(name)
      return run({ name })
    } } })
    const first = vi.fn()
    const second = vi.fn()
    notify.alertOnce('timer-1', first)
    notify.alertOnce('timer-1', second)
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).not.toHaveBeenCalled()
  })

  it('runs without lock support', () => {
    const run = vi.fn()
    notify.alertOnce('timer-1', run)
    expect(run).toHaveBeenCalledTimes(1)
  })
})

describe('NotificationControl', () => {
  const show = async () => {
    const { default: NotificationControl } = await import('../../src/components/NotificationControl')
    render(<NotificationControl styleMode="modern" />)
  }

  it('asks for permission only after a click', async () => {
    const Notification = stubNotification('default', 'granted')
    await show()
    expect(Notification.requestPermission).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Allow notifications' }))
    expect(Notification.requestPermission).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Notifications are on.')).toBeInTheDocument()
  })

  it.each([['denied', /blocked in the browser/], [undefined, /has no notifications/]])('explains the state %s and offers no button', async (permission, text) => {
    if (permission) stubNotification(permission)
    else vi.stubGlobal('Notification', undefined)
    await show()
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
