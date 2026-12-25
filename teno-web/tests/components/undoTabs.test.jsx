/** Every tab offers to undo a delete, with the item as it was. */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import LinkStorer from '../../src/components/LinkStorer'
import PromptsTab from '../../src/components/PromptsTab'
import Reminders from '../../src/components/Reminders'
import UndoMessage from '../../src/components/UndoMessage'
import { clearUndo } from '../../src/lib/undo'

const USER = { uid: 'u1' }
const time = { toMillis: () => 1000 }
const LINKS = [
  { id: 'a', nickname: 'Invoices', url: 'https://example.com/a', domain: 'example.com', label: 'work', description: 'billing', sortKey: 1, clickCount: 4 },
  { id: 'b', nickname: 'Handbook', url: 'https://example.com/b', domain: 'example.com', label: 'Work', description: '', sortKey: 2 },
]
const DONE = [
  { id: 'r1', text: 'Call', label: 'home', dueAt: time, createdAt: time, completedAt: time },
  { id: 'r2', text: 'Pay', label: '', createdAt: time, completedAt: time },
]
const sends = (items) => (callback) => { callback({ docs: items.map((item) => ({ id: item.id, data: () => item })) }); return vi.fn() }
const makeApi = (items, overrides = {}) => ({
  subscribeLabelOrder: (_name, callback) => { callback({ exists: () => false }); return vi.fn() },
  subscribeLabelsForSection: (_type, callback) => { callback({ docs: [] }); return vi.fn() },
  subscribeEntries: (_name, callback) => sends(items)(callback),
  subscribeReminders: sends(items),
  updateEntry: vi.fn(async () => {}),
  deleteEntry: vi.fn(async () => {}),
  restoreEntries: vi.fn(async () => {}),
  deleteAllReminders: vi.fn(async () => {}),
  restoreReminders: vi.fn(async () => {}),
  ...overrides,
})
const show = (Tab, items, overrides, props) => {
  const dbApi = makeApi(items, overrides)
  render(<><Tab user={USER} dbApi={dbApi} {...props} /><UndoMessage uid="u1" /></>)
  return dbApi
}
const click = (name) => fireEvent.click(screen.getAllByRole('button', { name })[0])
const undo = async () => fireEvent.click(await screen.findByRole('button', { name: '[ undo ]' }))
const deleteFirstLink = () => {
  fireEvent.click(document.querySelector('.menu-wrapper > button'))
  fireEvent.click(document.querySelector('.dropdown-menu .danger'))
  fireEvent.click(document.querySelector('.custom-modal .danger'))
}

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { act(() => clearUndo()); cleanup(); vi.restoreAllMocks() })

describe.each(['saved_links', 'cart_items'])('undo in %s', (collectionName) => {
  const open = (items = LINKS, overrides) => show(LinkStorer, items, overrides, { collectionName })

  it('restores one deleted item with every field', async () => {
    const dbApi = open()
    deleteFirstLink()
    expect(await screen.findByText('deleted: Invoices')).toBeTruthy()
    await undo()
    await waitFor(() => expect(dbApi.restoreEntries).toHaveBeenCalledWith(collectionName, [LINKS[0]]))
  })

  it('gives the label back to its items', async () => {
    const dbApi = open()
    fireEvent.click(screen.getByTitle(/delete label/i))
    click(/just delete label/i)
    await undo()
    await waitFor(() => expect(dbApi.updateEntry.mock.calls.slice(2)).toEqual([
      [collectionName, 'a', { label: 'work' }], [collectionName, 'b', { label: 'Work' }],
    ]))
  })

  it('restores a label together with its items', async () => {
    const dbApi = open()
    fireEvent.click(screen.getByTitle(/delete label/i))
    click(/all items/i)
    await undo()
    await waitFor(() => expect(dbApi.restoreEntries).toHaveBeenCalledWith(collectionName, LINKS))
  })

  it('shows a failed delete', async () => {
    open(LINKS, { deleteEntry: vi.fn().mockRejectedValue(new Error('denied')) })
    deleteFirstLink()
    expect(await screen.findByText('could not delete, try again.')).toBeTruthy()
  })
})

it('offers no undo for a link someone else owns', async () => {
  show(LinkStorer, [{ ...LINKS[0], ownerId: 'u2' }], {}, { collectionName: 'saved_links' })
  deleteFirstLink()
  expect(await screen.findByText('deleted: Invoices')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '[ undo ]' })).toBeNull()
})

it('restores deleted reminders with every field', async () => {
  const dbApi = show(Reminders, DONE)
  click('[ + completed: 2 ]')
  click('[ delete all completed ]')
  click('delete for good')
  expect(await screen.findByText('2 items deleted.')).toBeTruthy()
  await undo()
  await waitFor(() => expect(dbApi.restoreReminders).toHaveBeenCalledWith(DONE))
})

describe('undo in prompts', () => {
  const prompt = { id: 'p1', title: 'Review', content: 'two', label: '', ownerId: 'u1', labelId: 'default_u1', memberUids: ['u1'], currentVersionId: 'v2', versions: [{ id: 'v1', content: 'one' }, { id: 'v2', content: 'two' }] }
  const open = (item) => show(PromptsTab, [item], { subscribePrompts: sends([item]), deletePrompt: vi.fn(async () => {}), restorePrompt: vi.fn(async () => {}) })
  const remove = () => {
    fireEvent.click(document.querySelector('.prompt-card-btn-delete'))
    click('[ yes ]')
  }

  it('restores a prompt with all its versions', async () => {
    const dbApi = open(prompt)
    remove()
    await undo()
    await waitFor(() => expect(dbApi.restorePrompt).toHaveBeenCalledWith(prompt))
  })

  it('offers no undo for a prompt someone else owns', async () => {
    open({ ...prompt, ownerId: 'u2' })
    remove()
    expect(await screen.findByText('prompt deleted')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '[ undo ]' })).toBeNull()
  })
})
