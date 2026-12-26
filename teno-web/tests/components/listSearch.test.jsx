/**
 * listSearch.test.jsx
 *
 * Search and the empty, loading and error messages of the links, cart and reminders lists.
 */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const theme = vi.hoisted(() => ({ styleMode: 'minimal' }))
vi.mock('../../src/ThemeContext', () => ({ useTheme: () => theme }))
vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import LinkStorer from '../../src/components/LinkStorer'
import Reminders from '../../src/components/Reminders'

const USER = { uid: 'u1' }
const LINKS = [
  { id: 'a', nickname: 'Invoices', url: 'https://example.com/a', domain: 'example.com', label: 'work', description: 'billing', sortKey: 1 },
  { id: 'b', nickname: 'Handbook', url: 'https://example.com/b', domain: 'example.com', label: 'work', description: '', sortKey: 2 },
  { id: 'c', nickname: 'Maps', url: 'https://example.org/c', domain: 'example.org', label: 'travel', description: '', sortKey: 3 },
  { id: 'd', nickname: 'Work log', url: 'https://example.net/d', domain: 'example.net', label: '', description: '', sortKey: 4 },
]
const REMINDERS = [
  { id: 'r1', text: 'Call the bank', label: 'money', createdAt: { seconds: 1 } },
  { id: 'r2', text: 'Pay rent', label: 'money', createdAt: { seconds: 2 } },
  { id: 'r3', text: 'Water plants', label: '', createdAt: { seconds: 3 } },
]
const snapshot = (items, fromCache = false) => ({ metadata: { fromCache }, docs: items.map((item) => ({ id: item.id, data: () => item })) })
const sends = (items) => (callback) => callback(snapshot(items))
const stays = () => {}
const fails = (_callback, onError) => onError(new Error('denied'))

const makeApi = (answer) => ({
  subscribeLabelOrder: (_name, callback) => { callback({ exists: () => false }); return vi.fn() },
  subscribeLabelsForSection: (_type, callback) => { callback(snapshot([])); return vi.fn() },
  subscribeEntries: (_name, callback, onError) => { answer(callback, onError); return vi.fn() },
  subscribeReminders: (callback, onError) => { answer(callback, onError); return vi.fn() },
  updateEntry: vi.fn(async () => {}),
  deleteEntry: vi.fn(async () => {}),
  updateReminder: vi.fn(async () => {}),
  addReminder: vi.fn(async () => {}),
})
const showLinks = (answer = sends(LINKS), props = {}) => {
  const dbApi = makeApi(answer)
  render(<LinkStorer user={USER} dbApi={dbApi} {...props} />)
  return dbApi
}
const showReminders = (answer = sends(REMINDERS)) => {
  const dbApi = makeApi(answer)
  render(<Reminders user={USER} dbApi={dbApi} />)
  return dbApi
}
const box = () => screen.getByRole('textbox', { name: /^search/i })
const search = (value) => fireEvent.change(box(), { target: { value } })
const shown = () => [...document.querySelectorAll('.item-text')].map((el) => el.textContent.replace(/^\[\d+\]/, '').trim())

let open
beforeEach(() => { open = vi.spyOn(window, 'open').mockImplementation(() => null) })
afterEach(() => { cleanup(); open.mockRestore() })

describe('searching links', () => {
  it.each([
    ['name', 'INVO', ['Invoices']],
    ['URL', 'example.org', ['Maps']],
    ['label', 'travel', ['Maps']],
    ['description', 'Billing', ['Invoices']],
    ['label or name', 'work', ['Invoices', 'Handbook', 'Work log']],
  ])('matches the %s', (_field, query, expected) => {
    showLinks()
    search(query)
    expect(shown()).toEqual(expected)
  })

  it('works the same on the cart', () => {
    showLinks(sends(LINKS), { collectionName: 'cart_items', title: 'Cart' })
    search('billing')
    expect(shown()).toEqual(['Invoices'])
  })

  it('opens the filtered results with the number keys, in the order shown', () => {
    showLinks()
    search('work')
    fireEvent.keyDown(document.body, { key: '2' })
    expect(open).toHaveBeenCalledTimes(1)
    expect(open.mock.calls[0][0]).toBe('https://example.com/b')

    fireEvent.keyDown(document.body, { key: '4' })
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('switches reordering off while searching', () => {
    showLinks()
    const movable = () => [...document.querySelectorAll('.order-controls button')].filter((button) => !button.disabled)
    expect(movable().length).toBeGreaterThan(0)
    search('work')
    expect(movable()).toHaveLength(0)
    expect(document.querySelector('[draggable="true"]')).toBeNull()
  })

  it('deletes a label with all its items, also the ones the search hides', async () => {
    const dbApi = showLinks()
    search('invoices')
    fireEvent.click(screen.getByTitle(/delete label/i))
    fireEvent.click(screen.getByRole('button', { name: /all items/i }))
    await waitFor(() => expect(dbApi.deleteEntry.mock.calls.map((call) => call[1])).toEqual(['a', 'b']))
  })

  it('renames a label on all its items, also the ones the search hides', async () => {
    const dbApi = showLinks()
    search('invoices')
    fireEvent.click(screen.getByTitle('Click to rename'))
    fireEvent.change(screen.getByDisplayValue('work'), { target: { value: 'office' } })
    fireEvent.keyDown(screen.getByDisplayValue('office'), { key: 'Enter' })
    await waitFor(() => expect(dbApi.updateEntry.mock.calls.map((call) => call[1])).toEqual(['a', 'b']))
  })
})

describe('searching reminders', () => {
  it('matches text and label', () => {
    showReminders()
    search('BANK')
    expect(shown()).toEqual(['Call the bank'])
    search('money')
    expect(shown()).toEqual(['Call the bank', 'Pay rent'])
    expect([...document.querySelectorAll('.order-controls button')].every((button) => button.disabled)).toBe(true)
  })

  it('shows a new reminder that does not match the search', async () => {
    showReminders()
    search('bank')
    fireEvent.change(screen.getByPlaceholderText(/add new reminder/i), { target: { value: 'Buy milk' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(box().value).toBe(''))
  })
})

describe('keys', () => {
  it('focuses with / and clears with Esc', () => {
    showLinks()
    fireEvent.keyDown(document.body, { key: '/' })
    expect(document.activeElement).toBe(box())

    search('maps')
    fireEvent.keyDown(box(), { key: 'Escape' })
    expect(box().value).toBe('')
    expect(shown()).toHaveLength(4)
  })

  it('leaves the box with Enter, so the number keys work', () => {
    showLinks()
    box().focus()
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(document.activeElement).not.toBe(box())
  })

  it('ignores / while typing, with a modifier, with a dialog open and on a hidden tab', () => {
    showLinks()
    const field = screen.getByPlaceholderText('Enter URL')
    field.focus()
    fireEvent.keyDown(field, { key: '/' })
    expect(document.activeElement).toBe(field)
    field.blur()

    fireEvent.keyDown(document.body, { key: '/', metaKey: true })
    expect(document.activeElement).not.toBe(box())

    fireEvent.click(screen.getAllByTitle(/delete label/i)[0])
    fireEvent.keyDown(document.body, { key: '/' })
    expect(document.activeElement).not.toBe(box())

    cleanup()
    showLinks(sends(LINKS), { isActive: false })
    fireEvent.keyDown(document.body, { key: '/' })
    expect(document.activeElement).not.toBe(box())
  })
})

describe.each([['links', showLinks], ['reminders', showReminders]])('an empty %s list', (_name, show) => {
  it('tells loading, failed, nothing saved and no matches apart', () => {
    show(stays)
    expect(screen.getByRole('status').textContent).toMatch(/loading/i)
    cleanup()

    show(fails)
    expect(screen.getByRole('alert').textContent).toMatch(/could not load/i)
    cleanup()

    show((callback) => callback(snapshot([], true)))
    expect(screen.getByRole('alert').textContent).toMatch(/could not load/i)
    cleanup()

    show(sends([]))
    expect(screen.getByRole('status').textContent).toMatch(/nothing saved yet/i)
    cleanup()

    show()
    expect(screen.queryByRole('status')).toBeNull()
    search('zzz')
    expect(screen.getByRole('status').textContent).toMatch(/no matches/i)
  })
})

it('switches dragging and the sliding animation off while searching in the modern theme', () => {
  theme.styleMode = 'modern'
  showLinks()
  expect(document.querySelectorAll('[draggable="true"]')).toHaveLength(4)
  search('work')
  expect(document.querySelectorAll('[draggable="true"]')).toHaveLength(0)
  expect([...document.querySelectorAll('.list-item')].some((item) => item.style.transform.includes('translate'))).toBe(false)
  theme.styleMode = 'minimal'
})

describe('the hint about the / key', () => {
  it.each([[false, 'search... ( / )'], [true, 'search...']])('touch screen %s shows %j', (matches, expected) => {
    const original = window.matchMedia
    window.matchMedia = (query) => ({ matches: matches && query === '(pointer: coarse)', addEventListener() {}, removeEventListener() {} })
    showLinks()
    expect(screen.getByRole('textbox', { name: /^search/i })).toHaveAttribute('placeholder', expected)
    window.matchMedia = original
  })
})
