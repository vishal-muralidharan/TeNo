/**
 * useTimer.test.jsx
 *
 * The timer survives a reload, alerts once at zero, and open tabs follow each other.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { StrictMode } from 'react'

const alerts = vi.hoisted(() => ({
  alertOnce: vi.fn((_key, notify) => notify()),
  playAlertSound: vi.fn(),
  primeAlertSound: vi.fn(),
  showNotification: vi.fn(),
}))
vi.mock('../../src/lib/notify', () => alerts)

import { TIMER_KEY, parseTimer, useTimer } from '../../src/lib/useTimer'

const START = new Date('2026-03-01T10:00:00').getTime()
const MINUTE = 60 * 1000
const saved = () => JSON.parse(localStorage.getItem(TIMER_KEY))
const open = (props = { uid: 'u1' }, options = {}) => renderHook((p) => useTimer(p), { initialProps: props, ...options })
const pass = (ms) => act(() => vi.advanceTimersByTime(ms))
const api = (hook) => hook.result.current.timerApi

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
  localStorage.clear()
  vi.clearAllMocks()
  alerts.alertOnce.mockImplementation((_key, notify) => notify())
})
afterEach(() => vi.useRealTimers())

describe('a countdown that reaches zero', () => {
  it('plays one sound, sends one notification and shows one message', () => {
    const hook = open()
    act(() => { api(hook).startTimerCountdown(1) })
    pass(59 * 1000)
    expect(alerts.playAlertSound).not.toHaveBeenCalled()

    pass(60 * 1000)
    expect(alerts.playAlertSound).toHaveBeenCalledTimes(1)
    expect(alerts.showNotification).toHaveBeenCalledTimes(1)
    expect(hook.result.current.finished).toEqual({ at: START + MINUTE, closed: false })
    expect(api(hook).timerState).toBe('idle')

    act(() => hook.result.current.dismissFinished())
    expect(hook.result.current.finished).toBeNull()
  })

  it('still shows the message when another tab holds the alert', () => {
    alerts.alertOnce.mockImplementation(() => {})
    const hook = open()
    act(() => { api(hook).startTimerCountdown(1) })
    pass(MINUTE)
    expect(alerts.playAlertSound).not.toHaveBeenCalled()
    expect(hook.result.current.finished).not.toBeNull()
  })

  it('stays quiet when another tab already ended it', () => {
    const hook = open()
    act(() => { api(hook).startTimerCountdown(1) })
    const other = { ...saved(), state: 'idle', startTime: null, finished: { at: START + MINUTE, closed: false } }
    localStorage.setItem(TIMER_KEY, JSON.stringify(other))

    pass(MINUTE)
    expect(alerts.alertOnce).not.toHaveBeenCalled()
    expect(hook.result.current.finished).not.toBeNull()
  })

  it('counts paused time out of the end time', () => {
    const hook = open()
    act(() => { api(hook).startTimerCountdown(1) })
    pass(20 * 1000)
    act(() => api(hook).handleTimerPause())
    pass(5 * MINUTE)
    act(() => api(hook).handleTimerStart())
    pass(39 * 1000)
    expect(hook.result.current.finished).toBeNull()
    pass(1000)
    expect(hook.result.current.finished.at).toBe(START + 6 * MINUTE)
  })
})

describe('after a reload', () => {
  it('goes on with a running countdown', () => {
    const first = open()
    act(() => { api(first).startTimerCountdown(10) })
    first.unmount()
    pass(4 * MINUTE)

    const second = open()
    expect(api(second).timerState).toBe('running')
    expect(api(second).timerDisplayMs).toBe(6 * MINUTE)
  })

  it('keeps a paused countdown where it was', () => {
    const first = open()
    act(() => { api(first).startTimerCountdown(10) })
    pass(3 * MINUTE)
    act(() => api(first).handleTimerPause())
    first.unmount()
    pass(60 * MINUTE)

    const second = open()
    expect(api(second).timerState).toBe('paused')
    expect(api(second).timerDisplayMs).toBe(7 * MINUTE)
  })

  it('goes on with a stopwatch', () => {
    const first = open()
    act(() => api(first).handleTimerStart())
    first.unmount()
    pass(2 * MINUTE)

    const second = open()
    expect(api(second).timerMode).toBe('stopwatch')
    expect(api(second).timerDisplayMs).toBe(2 * MINUTE)
  })

  it.each([['normal', undefined], ['strict', StrictMode]])('says once when a countdown ended while closed (%s mode)', (_name, wrapper) => {
    const first = open()
    act(() => { api(first).startTimerCountdown(1) })
    first.unmount()
    pass(30 * MINUTE)

    const second = open({ uid: 'u1' }, { wrapper })
    expect(second.result.current.finished).toEqual({ at: START + MINUTE, closed: true })
    expect(alerts.playAlertSound).not.toHaveBeenCalled()
    second.unmount()

    expect(open().result.current.finished).toBeNull()
  })
})

describe('open tabs', () => {
  it('follows a change made in another tab', () => {
    const hook = open()
    const newValue = JSON.stringify({ uid: 'u1', state: 'paused', mode: 'countdown', startTime: null, accumulatedMs: 0, targetDuration: 5000 })
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: TIMER_KEY, newValue })) })
    expect(api(hook).timerState).toBe('paused')
    expect(api(hook).timerDisplayMs).toBe(5000)

    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: TIMER_KEY, newValue: null })) })
    expect(api(hook).timerState).toBe('idle')
  })
})

describe('saved data', () => {
  const good = { uid: 'u1', state: 'running', mode: 'countdown', startTime: START, accumulatedMs: 0, targetDuration: 5000 }

  it.each([
    ['nothing', null],
    ['broken text', '{oops'],
    ['another type', '7'],
    ['another user', JSON.stringify({ ...good, uid: 'u2' })],
    ['an unknown state', JSON.stringify({ ...good, state: 'flying' })],
    ['an unknown mode', JSON.stringify({ ...good, mode: 'lap' })],
    ['a text start time', JSON.stringify({ ...good, startTime: 'now' })],
    ['a negative amount', JSON.stringify({ ...good, accumulatedMs: -1 })],
    ['a countdown of nothing', JSON.stringify({ ...good, targetDuration: 0 })],
  ])('ignores %s', (_name, raw) => {
    expect(parseTimer(raw, 'u1')).toBeNull()
    if (raw) localStorage.setItem(TIMER_KEY, raw)
    expect(api(open()).timerState).toBe('idle')
  })

  it('is cleared at sign-out, but kept while sign-in is still loading', () => {
    localStorage.setItem(TIMER_KEY, JSON.stringify({ ...good, targetDuration: MINUTE }))
    const hook = open({ uid: undefined })
    expect(saved()).not.toBeNull()

    hook.rerender({ uid: 'u1' })
    expect(api(hook).timerState).toBe('running')

    hook.rerender({ uid: undefined })
    expect(localStorage.getItem(TIMER_KEY)).toBeNull()
    expect(api(hook).timerState).toBe('idle')
  })

  it('still runs when the browser refuses to save', () => {
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('full') })
    const hook = open()
    act(() => { api(hook).startTimerCountdown(1) })
    expect(api(hook).timerState).toBe('running')
    pass(MINUTE)
    expect(hook.result.current.finished).not.toBeNull()
    setItem.mockRestore()
  })
})

it('refuses a countdown of zero, less or no number', () => {
  const hook = open()
  for (const value of [0, -5, 'soon', NaN]) {
    expect(api(hook).startTimerCountdown(value).ok).toBe(false)
  }
  expect(api(hook).timerState).toBe('idle')
})
