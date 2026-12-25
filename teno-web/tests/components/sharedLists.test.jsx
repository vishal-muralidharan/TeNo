/** Shared labels in links, cart and reminders: what an owner, an editor and a viewer can do. */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))
vi.mock('../../src/components/ShareModal', () => ({
  default: ({ label, beforeEnable }) => <button onClick={() => beforeEnable(label)}>mock enable</button>,
}))

import LinkStorer from '../../src/components/LinkStorer'
import Reminders from '../../src/components/Reminders'
import UndoMessage from '../../src/components/UndoMessage'
import { clearUndo } from '../../src/lib/undo'

const USER = { uid: 'ann', displayName: 'Ann', email: 'ann@example.com' }
const time = { toMillis: () => 1000 }
const label = (extra) => ({ id: 'L1', name: 'team', ownerId: 'ann', isShared: true, memberUids: ['ann', 'bob'], members: { ann: { role: 'owner' }, bob: { role: 'editor' } }, ...extra })
const OWN = label()
const PRIVATE_LABEL = label({ isShared: false, memberUids: ['ann'], members: { ann: { role: 'owner' } } })
const as = (role) => label({ ownerId: 'bob', members: { bob: { role: 'owner' }, ann: { role } } })
const link = (id, extra) => ({ id, nickname: id, text: id, url: `https://${id}.example`, domain: `${id}.example`, label: 'team', sortKey: 1, createdAt: time, ...extra })
const IN = { labelId: 'L1', memberUids: ['ann', 'bob'] }

const show = (Tab, items, labels, props) => {
  const sends = (list) => (...args) => {
    const callback = args.find((arg) => typeof arg === 'function')
    callback({ docs: list.map((item) => ({ id: item.id, data: () => item })) })
    return vi.fn()
  }
  const dbApi = {
    subscribeLabelOrder: (_name, callback) => { callback({ exists: () => false }); return vi.fn() },
    subscribeLabelsForSection: vi.fn(sends(labels)),
    subscribeEntries: sends(items),
    subscribeReminders: sends(items),
    addEntry: vi.fn(async () => {}), addReminder: vi.fn(async () => {}),
    updateEntry: vi.fn(async () => {}), updateReminder: vi.fn(async () => {}),
    moveItem: vi.fn(async (_name, id) => `${id}-moved`),
    updateLabel: vi.fn(async () => {}),
    deleteEntry: vi.fn(async () => {}),
    restoreEntries: vi.fn(async () => {}),
    createOrGetLabel: vi.fn(async () => 'L1'),
    getLabel: vi.fn(async () => PRIVATE_LABEL),
  }
  render(<><Tab user={USER} dbApi={dbApi} {...props} /><UndoMessage uid="ann" /></>)
  return dbApi
}
const showLinks = (items, labels, collectionName = 'saved_links') => show(LinkStorer, items, labels, { collectionName })
const type = (placeholder, value) => fireEvent.change(document.querySelector(`form [placeholder="${placeholder}"]`), { target: { value } })
const openEdit = (index = 0) => {
  fireEvent.click(document.querySelectorAll('.menu-wrapper > button')[index])
  fireEvent.click([...document.querySelectorAll('.dropdown-menu button')].find((button) => /edit/i.test(button.textContent)))
  return document.querySelector('.custom-modal form')
}
const alertText = async () => (await screen.findByRole('alert')).textContent

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { act(() => clearUndo()); cleanup(); vi.restoreAllMocks() })

describe.each([['saved_links', 'links'], ['cart_items', 'cart']])('sharing in %s', (collectionName, labelType) => {
  const open = (items, labels) => showLinks(items, labels, collectionName)

  it('puts a new item into the shared label with its members', async () => {
    const dbApi = open([link('a')], [as('editor')])
    expect(dbApi.subscribeLabelsForSection).toHaveBeenCalledWith(labelType, expect.any(Function))
    type('Add Nickname', 'New')
    type('Enter URL', 'https://new.example')
    type('Label', 'Team')
    fireEvent.submit(document.querySelector('form'))
    await waitFor(() => expect(dbApi.addEntry).toHaveBeenCalledWith(collectionName, expect.objectContaining({ label: 'team', ...IN })))
  })

  it('keeps a new item without such a label private', async () => {
    const dbApi = open([link('a')], [OWN])
    type('Add Nickname', 'New')
    type('Enter URL', 'https://new.example')
    type('Label', 'other')
    fireEvent.submit(document.querySelector('form'))
    await waitFor(() => expect(dbApi.addEntry).toHaveBeenCalled())
    expect(dbApi.addEntry.mock.calls[0][1]).not.toHaveProperty('labelId')
  })

  it('refuses to add to a label the user can only view, and keeps the text', async () => {
    const dbApi = open([link('a', { ...IN, ownerId: 'bob' })], [as('viewer')])
    type('Add Nickname', 'New')
    type('Enter URL', 'https://new.example')
    type('Label', 'team')
    fireEvent.submit(document.querySelector('form'))
    expect(await alertText()).toMatch(/can only view/)
    expect(dbApi.addEntry).not.toHaveBeenCalled()
    expect(document.querySelector('form [placeholder="Add Nickname"]').value).toBe('New')
  })

  it('moves an item when its label changes to a shared one, and back', async () => {
    let dbApi = open([link('a', { label: '' })], [OWN])
    let form = openEdit()
    fireEvent.change(form.querySelector('[placeholder="Label"]'), { target: { value: 'team' } })
    fireEvent.submit(form)
    await waitFor(() => expect(dbApi.moveItem).toHaveBeenCalledWith(collectionName, 'a', IN, expect.objectContaining({ label: 'team', nickname: 'a' })))
    expect(dbApi.updateEntry).not.toHaveBeenCalled()
    cleanup()

    dbApi = open([link('a', { ...IN, ownerId: 'ann' })], [OWN])
    form = openEdit()
    fireEvent.change(form.querySelector('[placeholder="Label"]'), { target: { value: '' } })
    fireEvent.submit(form)
    await waitFor(() => expect(dbApi.moveItem).toHaveBeenCalledWith(collectionName, 'a', { labelId: 'default_ann', memberUids: ['ann'] }, expect.objectContaining({ label: '' })))
  })

  it('lets an editor change the item of someone else, but not its label', async () => {
    const dbApi = open([link('a', { ...IN, ownerId: 'bob' })], [as('editor')])
    const form = openEdit()
    expect(form.querySelector('[placeholder="Label"]').disabled).toBe(true)
    fireEvent.change(form.querySelector('[placeholder="Nickname"]'), { target: { value: 'Better' } })
    fireEvent.submit(form)
    await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalledWith(collectionName, 'a', expect.objectContaining({ nickname: 'Better' })))
    expect(dbApi.moveItem).not.toHaveBeenCalled()
  })

  it('shows a viewer no way to change anything', () => {
    open([link('a', { ...IN, ownerId: 'bob' }), link('b', { ...IN, ownerId: 'bob', sortKey: 2 })], [as('viewer')])
    expect(document.querySelector('.share-badge').textContent).toBeTruthy()
    expect(document.querySelectorAll('.item-actions .lucide-star, .item-actions .lucide-check')).toHaveLength(0)
    expect([...document.querySelectorAll('.item-actions .order-controls button')].every((button) => button.disabled)).toBe(true)
    fireEvent.click(document.querySelector('.menu-wrapper > button'))
    expect([...document.querySelectorAll('.dropdown-menu button')].map((button) => button.textContent.trim())).toEqual(['New Window'])
    expect(document.querySelector('[title^="Delete label"], [title^="Add to"], [title="Click to rename"]')).toBeNull()
  })

  it('does not offer to delete a label that others use', () => {
    open([link('a', { ...IN, ownerId: 'ann' })], [OWN])
    expect(document.querySelector('[title^="Delete label"]')).toBeNull()
    cleanup()
    // An own private label, with an item from a label of the same name that belongs to someone else
    open([link('a'), link('b', { labelId: 'L2', ownerId: 'bob' })], [PRIVATE_LABEL, { ...as('editor'), id: 'L2' }])
    expect(document.querySelector('[title^="Delete label"]')).toBeNull()
    cleanup()
    open([link('a')], [PRIVATE_LABEL])
    expect(document.querySelector('[title^="Delete label"]')).not.toBeNull()
  })

  it('takes items out of an own label that is deleted, and undo puts them back', async () => {
    const dbApi = open([link('a', { labelId: 'L1', memberUids: ['ann'], ownerId: 'ann' }), link('b')], [PRIVATE_LABEL])
    fireEvent.click(document.querySelector('[title^="Delete label"]'))
    fireEvent.click(screen.getByText(/just delete label/i))
    fireEvent.click(await screen.findByRole('button', { name: '[ undo ]' }))
    expect(dbApi.moveItem.mock.calls[0]).toEqual([collectionName, 'a', { labelId: 'default_ann', memberUids: ['ann'] }, { label: '' }])
    await waitFor(() => expect(dbApi.moveItem.mock.calls.slice(1)).toContainEqual([collectionName, 'a-moved', { labelId: 'L1', memberUids: ['ann'] }, { label: 'team' }]))
  })

  it('renames the label for everyone', async () => {
    const dbApi = open([link('a', { ...IN, ownerId: 'bob' }), link('b')], [OWN])
    fireEvent.click(screen.getByTitle('Click to rename'))
    fireEvent.change(document.querySelector('.section-title input'), { target: { value: 'Crew' } })
    fireEvent.keyDown(document.querySelector('.section-title input'), { key: 'Enter' })
    await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalledTimes(2))
    expect(dbApi.updateLabel).toHaveBeenCalledWith('L1', { name: 'crew' })
    expect(dbApi.updateEntry).toHaveBeenCalledWith(collectionName, 'a', { label: 'crew' })
  })
})

describe('sharing reminders', () => {
  const DONE = { completedAt: time }

  it('adds to, moves into and edits in a shared label', async () => {
    const dbApi = show(Reminders, [link('a', { label: '' }), link('b', { ...IN, ownerId: 'bob' })], [as('editor')])
    type('Add new reminder here', 'New')
    type('Label', 'team')
    fireEvent.submit(document.querySelector('form'))
    await waitFor(() => expect(dbApi.addReminder).toHaveBeenCalledWith(expect.objectContaining({ text: 'New', label: 'team', ...IN })))

    const pens = () => document.querySelectorAll('.reminder-item .lucide-pen, .reminder-item .lucide-edit2, .reminder-item .lucide-pen-line, .reminder-item [class*="lucide-pen"]')
    expect(pens()).toHaveLength(2)
    fireEvent.click(pens()[1].closest('button')) // the one without a label comes last
    fireEvent.change(document.querySelector('.custom-modal [placeholder="Label"]'), { target: { value: 'team' } })
    fireEvent.submit(document.querySelector('.custom-modal form'))
    await waitFor(() => expect(dbApi.moveItem).toHaveBeenCalledWith('reminders', 'a', IN, expect.objectContaining({ label: 'team' })))
    await waitFor(() => expect(document.querySelector('.custom-modal')).toBeNull())

    fireEvent.click(pens()[0].closest('button'))
    expect(document.querySelector('.custom-modal [placeholder="Label"]').disabled).toBe(true)
    fireEvent.submit(document.querySelector('.custom-modal form'))
    await waitFor(() => expect(dbApi.updateReminder).toHaveBeenCalledWith('b', expect.objectContaining({ text: 'b' })))
  })

  it('deletes only own items in bulk, because the ones of others cannot come back', async () => {
    const done = { completedAt: time, boughtAt: time }
    const items = [link('theirs', { ...IN, ownerId: 'bob', ...done }), link('ours', { ...IN, ownerId: 'ann', ...done }), link('mine', { label: '', ...done })]
    const dbApi = showLinks(items, [as('editor')], 'cart_items')
    fireEvent.click(screen.getByRole('button', { name: '[ + bought: 3 ]' }))
    expect(document.querySelectorAll('.completed-actions')).toHaveLength(3)
    fireEvent.click([...document.querySelectorAll('.completed-section > .completed-toggle')].at(-1))
    fireEvent.click(screen.getByRole('button', { name: 'delete for good' }))
    await waitFor(() => expect(dbApi.deleteEntry.mock.calls.map(([, id]) => id).sort()).toEqual(['mine', 'ours']))
    cleanup()

    const api = show(Reminders, items, [as('editor')])
    api.deleteAllReminders = vi.fn(async () => {})
    fireEvent.click(screen.getByRole('button', { name: '[ + completed: 3 ]' }))
    fireEvent.click(screen.getByRole('button', { name: '[ delete all completed ]' }))
    fireEvent.click(screen.getByRole('button', { name: 'delete for good' }))
    await waitFor(() => expect(api.deleteAllReminders).toHaveBeenCalledWith(['ours', 'mine']))
    cleanup()

    show(Reminders, items.slice(0, 1), [as('editor')])
    fireEvent.click(screen.getByRole('button', { name: '[ + completed: 1 ]' }))
    expect(screen.queryByRole('button', { name: '[ delete all completed ]' })).toBeNull()
  })

  it('a viewer cannot complete, edit, restore or delete', async () => {
    const dbApi = show(Reminders, [link('a', { ...IN, ownerId: 'bob' }), link('b', { ...IN, ownerId: 'bob', ...DONE }), link('mine', { label: '', ...DONE })], [as('viewer')])
    expect(document.querySelector('.reminder-item [type="checkbox"]').disabled).toBe(true)
    expect(document.querySelectorAll('.reminder-item [class*="lucide-pen"]')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: '[ + completed: 2 ]' }))
    expect(document.querySelectorAll('.completed-item')).toHaveLength(2)
    expect(document.querySelectorAll('.completed-actions')).toHaveLength(1)
    dbApi.deleteAllReminders = vi.fn(async () => {})
    fireEvent.click(screen.getByRole('button', { name: '[ delete all completed ]' }))
    fireEvent.click(screen.getByRole('button', { name: 'delete for good' }))
    await waitFor(() => expect(dbApi.deleteAllReminders).toHaveBeenCalledWith(['mine']))

    type('Add new reminder here', 'New')
    type('Label', 'team')
    fireEvent.submit(document.querySelector('form'))
    expect(await alertText()).toMatch(/can only view/)
  })
})

describe('turning sharing on', () => {
  const items = [
    link('old'), // filed under the label before it was shared
    link('in', { labelId: 'L1', memberUids: ['ann'], ownerId: 'ann' }),
    link('gone', { label: 'other', labelId: 'L1', memberUids: ['ann'], ownerId: 'ann' }), // renamed away
    link('apart', { label: 'other' }),
  ]
  it.each([['links', LinkStorer, { collectionName: 'saved_links' }, 'saved_links'], ['cart', LinkStorer, { collectionName: 'cart_items' }, 'cart_items'], ['reminders', Reminders, {}, 'reminders']])('attaches the %s filed under the label', async (_type, Tab, props, collectionName) => {
    const dbApi = show(Tab, items, [PRIVATE_LABEL], props)
    const section = [...document.querySelectorAll('.section-title')].find((title) => title.textContent.includes('team'))
    fireEvent.click(section.querySelector('.share-trigger'))
    fireEvent.click(await screen.findByText('mock enable'))
    await waitFor(() => expect(dbApi.moveItem).toHaveBeenCalledTimes(2))
    expect(dbApi.moveItem).toHaveBeenCalledWith(collectionName, 'old', { labelId: 'L1', memberUids: ['ann'] }, {})
    expect(dbApi.moveItem).toHaveBeenCalledWith(collectionName, 'gone', { labelId: 'default_ann', memberUids: ['ann'] }, {})
  })

  it('creates the label the first time, and says when that fails', async () => {
    const dbApi = showLinks([link('old')], [])
    fireEvent.click(document.querySelector('.share-trigger'))
    expect(await screen.findByText('mock enable')).toBeTruthy()
    expect(dbApi.createOrGetLabel).toHaveBeenCalledWith('team', 'links', { displayName: 'Ann', email: 'ann@example.com' })
    cleanup()
    const failing = showLinks([link('old')], [])
    failing.createOrGetLabel.mockRejectedValue(new Error('denied'))
    fireEvent.click(document.querySelector('.share-trigger'))
    expect(await alertText()).toMatch(/could not open sharing/)
  })
})
