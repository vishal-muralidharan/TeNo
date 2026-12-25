/** Completed reminders: one click to complete, then restore or delete. */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import Reminders from '../../src/components/Reminders'

const user = { uid: 'u1' }
const time = (iso) => ({ toMillis: () => new Date(iso).getTime() })
const ITEMS = [
  { id: 'a', text: 'Call', label: 'home', createdAt: time('2026-01-01') },
  { id: 'b', text: 'Older done', label: 'work', dueAt: time('2026-02-01'), createdAt: time('2026-01-02'), completedAt: time('2026-03-01T10:00:00') },
  { id: 'c', text: 'Newer done', label: '', createdAt: time('2026-01-03'), completedAt: time('2026-03-02T10:00:00') },
  { id: 'd', text: 'Restored before', label: '', createdAt: time('2026-01-04'), completedAt: null },
]
const show = (items = ITEMS, overrides = {}) => {
  const dbApi = {
    subscribeReminders: (callback) => { callback({ docs: items.map((item) => ({ id: item.id, data: () => item })) }); return vi.fn() },
    subscribeLabelsForSection: (_type, callback) => { callback({ docs: [] }); return vi.fn() },
    completeReminder: vi.fn(async () => {}),
    restoreReminder: vi.fn(async () => {}),
    deleteAllReminders: vi.fn(async () => {}),
    deleteReminder: vi.fn(async () => {}),
    ...overrides,
  }
  render(<Reminders user={user} dbApi={dbApi} />)
  return dbApi
}
const active = () => [...document.querySelectorAll('.reminder-item .item-text')].map((el) => el.textContent.trim())
const done = () => [...document.querySelectorAll('.completed-text')].map((el) => el.textContent)
const click = (name) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('completed reminders', () => {
  it('are collapsed and out of the active list', () => {
    show()
    expect(active().sort()).toEqual(['Call', 'Restored before'])
    expect(done()).toEqual([])
    click('[ + completed: 2 ]')
    expect(done()).toEqual(['Newer done', 'Older done'])
    expect(screen.getAllByText(/^completed: Mar/)).toHaveLength(2)
  })

  it('completes in one click, without deleting', async () => {
    const dbApi = show()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Complete: Call' }))
    await waitFor(() => expect(dbApi.completeReminder).toHaveBeenCalledWith('a'))
    expect(document.querySelector('.custom-modal')).toBeNull()
    expect(dbApi.deleteReminder).not.toHaveBeenCalled()
  })

  it('restores', async () => {
    const dbApi = show()
    click('[ + completed: 2 ]')
    fireEvent.click(screen.getAllByRole('button', { name: '[ restore ]' })[1])
    await waitFor(() => expect(dbApi.restoreReminder).toHaveBeenCalledWith('b'))
  })

  it('asks before deleting one', async () => {
    const dbApi = show()
    click('[ + completed: 2 ]')
    fireEvent.click(screen.getAllByRole('button', { name: '[ delete ]' })[0])
    click('cancel')
    expect(dbApi.deleteAllReminders).not.toHaveBeenCalled()

    fireEvent.click(screen.getAllByRole('button', { name: '[ delete ]' })[0])
    click('delete for good')
    await waitFor(() => expect(dbApi.deleteAllReminders).toHaveBeenCalledWith(['c']))
  })

  it('asks before deleting all, and leaves active reminders alone', async () => {
    const dbApi = show()
    click('[ + completed: 2 ]')
    click('[ delete all completed ]')
    expect(screen.getByText('delete 2 completed reminders for good?')).toBeTruthy()
    click('delete for good')
    await waitFor(() => expect(dbApi.deleteAllReminders).toHaveBeenCalledWith(['c', 'b']))
  })

  it('has its own empty message', () => {
    show([ITEMS[0]])
    click('[ + completed: 0 ]')
    expect(screen.getByText('$_ no completed reminders.')).toBeTruthy()
  })

  it('says all done when only completed reminders are left', () => {
    show([ITEMS[1]])
    expect(screen.getByRole('status').textContent).toMatch(/all done/)
  })

  it('can be searched', () => {
    show()
    fireEvent.change(screen.getByRole('textbox', { name: /^search/i }), { target: { value: 'older' } })
    click('[ + completed: 1 ]')
    expect(done()).toEqual(['Older done'])
  })

  it('shows an error when completing, restoring or deleting fails', async () => {
    const denied = () => vi.fn().mockRejectedValue(new Error('denied'))
    show(ITEMS, { completeReminder: denied(), restoreReminder: denied(), deleteAllReminders: denied() })
    const failed = async () => expect((await screen.findByRole('alert')).textContent).toMatch(/could not save/)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Complete: Call' }))
    await failed()
    click('[ + completed: 2 ]')
    fireEvent.click(screen.getAllByRole('button', { name: '[ restore ]' })[0])
    await failed()
    click('[ delete all completed ]')
    click('delete for good')
    await failed()
    expect(done()).toHaveLength(2)
  })
})
