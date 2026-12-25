import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import ImportSection from '../../src/components/ImportSection'
import { MAX_IMPORT_BYTES } from '../../src/lib/importData'

const EMPTY = { links: [], cart: [], reminders: [], prompts: [] }
const DATA = { links: [{ url: 'https://a.com' }, { url: 'https://b.com' }, { url: 'ftp://c.com' }], reminders: [{ text: 'call' }] }
const button = (name) => screen.getByRole('button', { name })
const alertText = async () => (await screen.findByRole('alert')).textContent
let dbApi

const choose = (text) => fireEvent.change(document.querySelector('input[type=file]'), { target: { files: [new File([text], 'data.json')] } })

beforeEach(() => {
  dbApi = { loadForImport: vi.fn(async () => ({ ...EMPTY, links: [{ url: 'https://b.com' }] })), importItems: vi.fn(async (_items, onSaved) => onSaved(2)) }
  vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<ImportSection dbApi={dbApi} styleMode="minimal" />)
})
afterEach(() => vi.restoreAllMocks())

describe('importing a file', () => {
  it('shows the counts first and saves only after a click', async () => {
    choose(JSON.stringify(DATA))
    await waitFor(() => button('[ import 2 ]'))
    expect(screen.getByRole('group', { name: 'import preview' })).toHaveTextContent('links1 new, 1 duplicate, 1 skippedreminders1 new, 0 duplicate, 0 skipped')
    expect(dbApi.importItems).not.toHaveBeenCalled()

    fireEvent.click(button('[ import 2 ]'))
    expect((await screen.findByRole('status')).textContent).toBe('2 items imported.')
    const [items] = dbApi.importItems.mock.calls[0]
    expect([items.links.length, items.reminders.length, items.cart.length]).toEqual([1, 1, 0])
    expect(screen.queryByRole('group')).toBeNull()
  })

  it('saves nothing on cancel', async () => {
    choose(JSON.stringify(DATA))
    await waitFor(() => button('[ cancel ]'))
    fireEvent.click(button('[ cancel ]'))
    expect(screen.queryByRole('group')).toBeNull()
    expect(dbApi.importItems).not.toHaveBeenCalled()
  })

  it('offers no import when everything is saved already', async () => {
    choose(JSON.stringify({ links: [{ url: 'https://b.com' }] }))
    await screen.findByText('nothing new to import.')
    expect(screen.queryByRole('button', { name: /import/ })).toBeNull()
  })

  it('says how many texts will be shortened', async () => {
    choose(JSON.stringify({ links: [{ url: 'https://a.com', nickname: 'x'.repeat(300) }] }))
    await screen.findByText('1 long texts will be shortened.')
  })

  it.each([
    ['', 'this file is empty.'],
    ['{"links": [', 'this file is damaged and cannot be read.'],
    ['hello', 'this is not a bookmarks file or a teno export.'],
    ['{"links": []}', 'no links or other items in this file.'],
    ['x'.repeat(MAX_IMPORT_BYTES + 1), 'this file is over 5 MB.'],
  ])('refuses a bad file (%.12j)', async (text, message) => {
    choose(text)
    expect(await alertText()).toBe(message)
    expect(dbApi.loadForImport).not.toHaveBeenCalled()
    expect(screen.queryByRole('group')).toBeNull()
  })

  it('lets the user try again when the saved data cannot be read', async () => {
    dbApi.loadForImport.mockRejectedValueOnce(new Error('offline'))
    choose(JSON.stringify(DATA))
    expect(await alertText()).toMatch('could not compare the file')
    fireEvent.click(button('[ check_again ]'))
    await waitFor(() => button('[ import 2 ]'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('reports what was saved when it stops partway, and then imports the rest', async () => {
    dbApi.importItems.mockImplementationOnce(async (_items, onSaved) => { onSaved(1); throw new Error('denied') })
    choose(JSON.stringify(DATA))
    await waitFor(() => button('[ import 2 ]'))
    fireEvent.click(button('[ import 2 ]'))
    expect(await alertText()).toBe('the import stopped. 1 of 2 items were saved. check again to import the rest.')

    dbApi.loadForImport.mockResolvedValue({ ...EMPTY, links: [{ url: 'https://a.com' }, { url: 'https://b.com' }] })
    fireEvent.click(button('[ check_again ]'))
    await waitFor(() => button('[ import 1 ]'))
  })
})
