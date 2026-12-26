/** Due dates in the reminders tab: add, change, remove, mark, and errors. */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import Reminders from '../../src/components/Reminders'

const user = { uid: 'u1' }
const at = (offset) => ({ toMillis: () => Date.now() + offset })
const DAY = 24 * 60 * 60 * 1000
const show = (items = [], overrides = {}) => {
  const dbApi = {
    subscribeReminders: (callback) => { callback({ docs: items.map((item) => ({ id: item.id, data: () => item })) }); return vi.fn() },
    subscribeLabelsForSection: (_type, callback) => { callback({ docs: [] }); return vi.fn() },
    addReminder: vi.fn(async () => {}),
    updateReminder: vi.fn(async () => {}),
    ...overrides,
  }
  render(<Reminders user={user} dbApi={dbApi} />)
  return dbApi
}
const button = (name) => screen.getByRole('button', { name })
const type = (field, value) => fireEvent.change(field, { target: { value } })
const fill = (date, time) => {
  type(screen.getByLabelText('Due date'), date)
  type(screen.getByLabelText('Due time'), time)
}
const add = () => fireEvent.click(button('Add'))
const openAdd = () => {
  type(screen.getByPlaceholderText(/add new reminder/i), 'Call')
  fireEvent.click(button('[ + due_date ]'))
}
const openEdit = () => fireEvent.click([...document.querySelectorAll('.reminder-item .item-actions > button')].at(-1))
const save = () => fireEvent.click(button('Save'))

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('adding a due date', () => {
  it('saves the typed date and time', async () => {
    const dbApi = show()
    openAdd()
    fill('2031-04-02', '14:30')
    add()
    await waitFor(() => expect(dbApi.addReminder).toHaveBeenCalledWith({ text: 'Call', label: '', dueAt: new Date(2031, 3, 2, 14, 30) }))
  })

  it('opens the number keypad of a phone and needs only digits', async () => {
    const dbApi = show()
    openAdd()
    expect(screen.getByLabelText('Due date')).toHaveAttribute('inputmode', 'numeric')
    expect(screen.getByLabelText('Due time')).toHaveAttribute('inputmode', 'numeric')
    fill('20310402', '1430')
    expect(screen.getByLabelText('Due date').value).toBe('2031-04-02')
    add()
    await waitFor(() => expect(dbApi.addReminder).toHaveBeenCalledWith({ text: 'Call', label: '', dueAt: new Date(2031, 3, 2, 14, 30) }))
  })

  it('fills the fields with a quick pick', () => {
    show()
    openAdd()
    fireEvent.click(button('[ tomorrow ]'))
    expect(screen.getByLabelText('Due time').value).toBe('09:00')
    expect(screen.getByLabelText('Due date').value).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    fireEvent.click(button('[ remove ]'))
    expect(screen.getByLabelText('Due date').value).toBe('')
  })

  it('saves no date without one, or after the fields are hidden', async () => {
    const dbApi = show()
    openAdd()
    fill('2031-04-02', '')
    fireEvent.click(button('[ - due_date ]'))
    add()
    await waitFor(() => expect(dbApi.addReminder).toHaveBeenCalledWith({ text: 'Call', label: '' }))
  })

  it('shows an error for an invalid date and saves nothing', () => {
    const dbApi = show()
    openAdd()
    fill('2031-02-30', '')
    add()
    expect(screen.getByRole('alert').textContent).toMatch(/not a valid date/)
    expect(dbApi.addReminder).not.toHaveBeenCalled()
  })

  it('keeps the form and the date when saving fails', async () => {
    show([], { addReminder: vi.fn().mockRejectedValue(new Error('denied')) })
    openAdd()
    fill('2031-04-02', '14:30')
    add()
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not save/)
    expect(screen.getByLabelText('Due date').value).toBe('2031-04-02')
  })

  it('says that alerts need the app to be open', () => {
    show()
    openAdd()
    expect(screen.getByText('alerts only work while teno is open.')).toBeTruthy()
  })
})

describe('the list', () => {
  it('marks reminders in words, and leaves one without a date alone', () => {
    show([
      { id: 'a', text: 'Old', dueAt: at(-3 * DAY) },
      { id: 'b', text: 'Far', dueAt: at(9 * DAY) },
      { id: 'c', text: 'None' },
    ])
    expect(screen.getByText(/^overdue: /)).toBeTruthy()
    expect(screen.getByText(/^due: /)).toBeTruthy()
    expect(document.querySelectorAll('.due-text')).toHaveLength(2)
  })
})

describe('editing', () => {
  const saved = { id: 'a', text: 'Old', label: 'home', dueAt: { toMillis: () => new Date(2031, 3, 2, 14, 30).getTime() } }

  it('changes a due date', async () => {
    const dbApi = show([saved])
    openEdit()
    expect(screen.getByLabelText('Due date').value).toBe('2031-04-02')
    expect(screen.getByLabelText('Due time').value).toBe('14:30')
    fill('2031-05-01', '8:00')
    save()
    await waitFor(() => expect(dbApi.updateReminder).toHaveBeenCalledWith('a', { text: 'Old', label: 'home', dueAt: new Date(2031, 4, 1, 8, 0) }))
  })

  it('removes a due date', async () => {
    const dbApi = show([saved])
    openEdit()
    fireEvent.click(button('[ remove ]'))
    save()
    await waitFor(() => expect(dbApi.updateReminder).toHaveBeenCalledWith('a', { text: 'Old', label: 'home', dueAt: null }))
  })

  it('leaves an old reminder without the field', async () => {
    const dbApi = show([{ id: 'a', text: 'Old' }])
    openEdit()
    save()
    await waitFor(() => expect(dbApi.updateReminder).toHaveBeenCalledWith('a', { text: 'Old', label: '' }))
  })

  it('keeps the dialog open with an error for an invalid date or a failed save', async () => {
    const dbApi = show([saved], { updateReminder: vi.fn().mockRejectedValue(new Error('denied')) })
    openEdit()
    fill('soon', '')
    save()
    expect(screen.getByRole('alert').textContent).toMatch(/not a valid date/)
    expect(dbApi.updateReminder).not.toHaveBeenCalled()

    fill('2031-05-01', '')
    save()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/could not save/))
    expect(document.querySelector('.custom-modal')).toBeTruthy()
  })
})
