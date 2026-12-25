/** Cart items: a price, and a list of what is bought. */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../src/ThemeContext', () => ({ useTheme: () => ({ styleMode: 'minimal' }) }))
vi.mock('../../src/firebase', () => ({ auth: {}, db: {} }))

import LinkStorer from '../../src/components/LinkStorer'
import UndoMessage from '../../src/components/UndoMessage'
import { clearUndo } from '../../src/lib/undo'

const USER = { uid: 'u1' }
const time = (iso) => ({ toMillis: () => new Date(iso).getTime() })
const CART = [
  { id: 'a', nickname: 'Lamp', url: 'https://shop.example/lamp', domain: 'shop.example', label: 'home', description: '', price: '₹1,299', sortKey: 1 },
  { id: 'b', nickname: 'Desk', url: 'https://shop.example/desk', domain: 'shop.example', label: 'home', description: '', price: '$90', sortKey: 2, boughtAt: time('2026-03-01T10:00:00') },
  { id: 'c', nickname: 'Tent', url: 'https://shop.example/tent', domain: 'shop.example', label: 'camping', description: '', sortKey: 3, boughtAt: time('2026-03-02T10:00:00') },
  { id: 'd', nickname: 'Mug', url: 'https://shop.example/mug', domain: 'shop.example', label: 'office', description: '', sortKey: 4, boughtAt: null },
]
const show = (items = CART, overrides = {}, collectionName = 'cart_items') => {
  const dbApi = {
    subscribeLabelOrder: (_name, callback) => { callback({ exists: () => false }); return vi.fn() },
    subscribeLabelsForSection: (_type, callback) => { callback({ docs: [] }); return vi.fn() },
    subscribeEntries: (_name, callback) => { callback({ docs: items.map((item) => ({ id: item.id, data: () => item })) }); return vi.fn() },
    updateLabelOrder: vi.fn(async () => {}),
    addEntry: vi.fn(async () => {}),
    updateEntry: vi.fn(async () => {}),
    deleteEntry: vi.fn(async () => {}),
    restoreEntries: vi.fn(async () => {}),
    ...overrides,
  }
  render(<><LinkStorer user={USER} dbApi={dbApi} collectionName={collectionName} /><UndoMessage uid="u1" /></>)
  return dbApi
}
const names = () => [...document.querySelectorAll('.list-item .item-text')].map((el) => el.textContent.replace(/^\[\d\]/, ''))
const bought = () => [...document.querySelectorAll('.completed-text')].map((el) => el.textContent)
const click = (name) => fireEvent.click(screen.getAllByRole('button', { name })[0])
const type = (placeholder, value, root = document) => fireEvent.change(root.querySelector(`[placeholder="${placeholder}"]`), { target: { value } })

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(window, 'open').mockReturnValue(null) })
afterEach(() => { act(() => clearUndo()); cleanup(); vi.restoreAllMocks() })

describe('cart price', () => {
  it('is shown, and saved with a new item', async () => {
    const dbApi = show()
    expect([...document.querySelectorAll('.item-price')].map((el) => el.textContent)).toEqual(['₹1,299'])
    const form = document.querySelector('form')
    type('Add Nickname', 'Chair', form)
    type('Enter URL', 'https://shop.example/chair', form)
    type('Price (optional)', '  € 40 ', form)
    fireEvent.submit(form)
    await waitFor(() => expect(dbApi.addEntry).toHaveBeenCalledWith('cart_items', expect.objectContaining({ nickname: 'Chair', price: '€ 40' })))
    await waitFor(() => expect(form.querySelector('[placeholder="Price (optional)"]').value).toBe(''))
  })

  it('is left out when empty', async () => {
    const dbApi = show()
    const form = document.querySelector('form')
    type('Add Nickname', 'Chair', form)
    type('Enter URL', 'https://shop.example/chair', form)
    fireEvent.submit(form)
    await waitFor(() => expect(dbApi.addEntry).toHaveBeenCalled())
    expect(dbApi.addEntry.mock.calls[0][1]).not.toHaveProperty('price')
  })

  it('can be changed or cleared', async () => {
    const dbApi = show()
    fireEvent.click(document.querySelectorAll('.menu-wrapper > button')[0])
    click(/edit/i)
    const field = document.querySelector('#edit-price')
    expect(field.value).toBe('₹1,299')
    fireEvent.change(field, { target: { value: '' } })
    fireEvent.submit(field.closest('form'))
    await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalledWith('cart_items', 'a', expect.objectContaining({ price: '' })))
  })

  it('does not exist for links', async () => {
    const dbApi = show(CART, {}, 'saved_links')
    expect(document.querySelector('[placeholder="Price (optional)"]')).toBeNull()
    expect(screen.queryByRole('button', { name: 'mark as bought' })).toBeNull()
    expect(document.querySelector('.completed-section')).toBeNull()
    expect(names()).toHaveLength(4)
    fireEvent.click(document.querySelectorAll('.menu-wrapper > button')[0])
    click(/edit/i)
    fireEvent.submit(document.querySelector('.custom-modal form'))
    await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalled())
    expect(dbApi.updateEntry.mock.calls[0][2]).not.toHaveProperty('price')
  })
})

describe('bought items', () => {
  it('leave the cart for a closed list, the latest first', () => {
    show()
    expect(names()).toEqual(['Lamp', 'Mug'])
    expect(bought()).toEqual([])
    click('[ + bought: 2 ]')
    expect(bought()).toEqual(['Tent', 'Desk ($90)'])
  })

  it('are marked in one click, without opening the page', async () => {
    const dbApi = show()
    click('mark as bought')
    await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalledWith('cart_items', 'a', { boughtAt: expect.any(Date) }))
    expect(window.open).not.toHaveBeenCalled()
  })

  it('go back to the cart', async () => {
    const dbApi = show()
    click('[ + bought: 2 ]')
    click('[ to_cart ]')
    await waitFor(() => expect(dbApi.updateEntry).toHaveBeenCalledWith('cart_items', 'c', { boughtAt: null }))
  })

  it('say when a save fails', async () => {
    show(CART, { updateEntry: vi.fn(async () => { throw new Error('denied') }) })
    click('mark as bought')
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not save/i)
  })

  it('are deleted after a question, and come back with undo', async () => {
    const dbApi = show()
    click('[ + bought: 2 ]')
    click('[ delete all bought ]')
    expect(dbApi.deleteEntry).not.toHaveBeenCalled()
    click('delete for good')
    fireEvent.click(await screen.findByRole('button', { name: '[ undo ]' }))
    expect(dbApi.deleteEntry.mock.calls.map(([, id]) => id).sort()).toEqual(['b', 'c'])
    await waitFor(() => expect(dbApi.restoreEntries).toHaveBeenCalledWith('cart_items', [CART[1], CART[2]]))
  })

  it('are skipped by the number keys', () => {
    show()
    fireEvent.keyDown(document.body, { key: '2' })
    expect(window.open.mock.calls[0][0]).toBe('https://shop.example/mug')
  })

  it('are found by a search', () => {
    show()
    fireEvent.change(document.querySelector('[type="search"], .list-search input'), { target: { value: 'tent' } })
    expect(names()).toEqual([])
    click('[ + bought: 1 ]')
    expect(bought()).toEqual(['Tent'])
  })

  it('do not count as a duplicate', () => {
    show()
    const form = document.querySelector('form')
    type('Enter URL', 'https://shop.example/desk', form)
    expect(document.body.textContent).not.toMatch(/you already have this link/i)
    type('Enter URL', 'https://shop.example/lamp', form)
    expect(document.body.textContent).toMatch(/you already have this link/i)
  })

  it('leave a cart that says all is done', () => {
    show([CART[1]])
    expect(document.querySelector('.list-status').textContent).toBe('$_ all done.')
    expect(screen.getByRole('button', { name: '[ + bought: 1 ]' })).toBeTruthy()
  })

  it('go with their label when it is deleted', async () => {
    const dbApi = show()
    fireEvent.click(document.querySelectorAll('.label-header [title*="elete label" i], .section-block [title*="elete label" i]')[0])
    click(/just delete label/i)
    await waitFor(() => expect(dbApi.updateEntry.mock.calls.map(([, id]) => id).sort()).toEqual(['a', 'b']))
  })

  it('keep the place of a label that only holds bought items', async () => {
    const dbApi = show([CART[0], CART[1], { ...CART[2], label: 'music' }, CART[3]])
    fireEvent.click(document.querySelectorAll('[title*="down" i]')[0])
    await waitFor(() => expect(dbApi.updateLabelOrder).toHaveBeenCalledWith('cart_items', ['office', 'music', 'home']))
  })
})
