/**
 * useReminderAlerts.test.jsx
 *
 * Each due time alerts once per device, changing it arms it again, and several give one message.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { StrictMode } from 'react'

const alerts = vi.hoisted(() => ({
  alertOnce: vi.fn((_key, notify) => notify()),
  playAlertSound: vi.fn(),
  showNotification: vi.fn(),
}))
vi.mock('../../src/lib/notify', () => alerts)

import { REMINDER_ALERTS_KEY, useReminderAlerts } from '../../src/lib/useReminderAlerts'

const NOW = new Date('2027-03-05T12:00:00').getTime()
const MINUTE = 60 * 1000
const reminder = (id, offset) => ({ id, text: `Task ${id}`, label: '', ...(offset === undefined ? {} : { dueAt: { toMillis: () => NOW + offset } }) })
const open = (reminders, props = {}, options = {}) => renderHook(
  // A new `words` object on each render, as in the apps
  (p) => useReminderAlerts({ uid: 'u1', words: { one: 'due: {text}', many: '{n} are due' }, ...p }),
  { initialProps: { reminders, ...props }, ...options },
)
const text = (hook) => hook.result.current?.text
const pass = (ms) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  localStorage.clear()
  vi.clearAllMocks()
})
afterEach(() => vi.useRealTimers())

it('alerts at the due time, once', () => {
  const reminders = [reminder('a', 10 * MINUTE), reminder('b')]
  const hook = open(reminders)
  pass(10 * MINUTE - 1000)
  expect(hook.result.current).toBeNull()

  pass(1000)
  expect(text(hook)).toBe('due: Task a')
  expect(alerts.playAlertSound).toHaveBeenCalledTimes(1)
  expect(alerts.showNotification).toHaveBeenCalledTimes(1)

  pass(60 * MINUTE)
  expect(alerts.playAlertSound).toHaveBeenCalledTimes(1)
  act(() => hook.result.current.dismiss())
  expect(hook.result.current).toBeNull()
  hook.unmount()

  const later = open(reminders)
  expect(later.result.current).toBeNull()
  expect(alerts.playAlertSound).toHaveBeenCalledTimes(1)
})

it('alerts again when the due time changes, and drops the old message', () => {
  const hook = open([reminder('a', -MINUTE)])
  expect(text(hook)).toBe('due: Task a')

  hook.rerender({ reminders: [reminder('a', 5 * MINUTE)] })
  expect(hook.result.current).toBeNull()
  pass(5 * MINUTE)
  expect(text(hook)).toBe('due: Task a')
  expect(alerts.playAlertSound).toHaveBeenCalledTimes(2)
})

it.each([['normal', undefined], ['strict', StrictMode]])('shows one summary for several overdue reminders (%s mode)', (_name, wrapper) => {
  const hook = open([reminder('a', -MINUTE), reminder('b', -2 * MINUTE), reminder('c', -9 * MINUTE), reminder('d', MINUTE * 60)], {}, { wrapper })
  expect(text(hook)).toBe('3 are due')
  expect(alerts.playAlertSound).toHaveBeenCalledTimes(1)
  expect(alerts.showNotification).toHaveBeenCalledWith('TeNo', '3 are due', expect.any(String))
})

it('keeps the message after a reload until it is dismissed, without a second sound', () => {
  const first = open([reminder('a', -MINUTE)])
  first.unmount()
  expect(text(open([reminder('a', -MINUTE)]))).toBe('due: Task a')
  expect(alerts.playAlertSound).toHaveBeenCalledTimes(1)
})

it('drops the message when the reminder is deleted', () => {
  const hook = open([reminder('a', -MINUTE)])
  hook.rerender({ reminders: [] })
  expect(hook.result.current).toBeNull()
})

it('follows a dismissal in another tab', () => {
  const hook = open([reminder('a', -MINUTE)])
  const newValue = JSON.stringify({ uid: 'u1', alerted: { a: NOW - MINUTE }, open: {} })
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: REMINDER_ALERTS_KEY, newValue })) })
  expect(hook.result.current).toBeNull()
})

it('is quiet when switched off or signed out', () => {
  expect(open([reminder('a', -MINUTE)], { enabled: false }).result.current).toBeNull()
  expect(open([reminder('a', -MINUTE)], { uid: undefined }).result.current).toBeNull()
  expect(alerts.playAlertSound).not.toHaveBeenCalled()
})

it.each(['{oops', '7', '{"uid":"u1"}', '{"uid":"u1","alerted":[],"open":[]}', '{"uid":"u2","alerted":{},"open":{}}'])('starts clean with saved data %s', (raw) => {
  localStorage.setItem(REMINDER_ALERTS_KEY, raw)
  expect(text(open([reminder('a', -MINUTE)]))).toBe('due: Task a')
})

it('still alerts only once when the browser refuses to save', () => {
  const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('full') })
  open([reminder('a', -MINUTE)])
  pass(10 * MINUTE)
  expect(alerts.playAlertSound).toHaveBeenCalledTimes(1)
  setItem.mockRestore()
})

it('puts the reminder text in as it is', () => {
  const hook = open([{ ...reminder('a', -MINUTE), text: 'pay $& and $1' }])
  expect(text(hook)).toBe('due: pay $& and $1')
})
