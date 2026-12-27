// Saving a page from Chrome: the manifest, the background script and the link form.
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import LinkStorer from '../src/components/LinkStorer.jsx'
import { pageFields } from '../src/browserTab.js'

vi.mock('../../teno-web/src/firebase', () => ({ auth: {}, db: {} }))
vi.mock('../src/firebase', () => ({ auth: {}, db: {} }))

const PAGE = { url: 'https://a.com/x', title: ' A page ' }
const read = (file) => JSON.parse(readFileSync(path.resolve(__dirname, '..', file), 'utf8'))
const event = () => { const run = []; return { addListener: (fn) => run.push(fn), removeListener: vi.fn(), fire: (...args) => run.map((fn) => fn(...args)) } }
const makeChrome = (pending, tab = PAGE) => ({
  tabs: { query: vi.fn(async () => [tab]) },
  action: { openPopup: vi.fn(async () => {}), setBadgeText: vi.fn(async () => {}) },
  storage: { local: { get: vi.fn((_keys, cb) => cb({ pendingWebsiteAdd: pending })), set: vi.fn(async () => {}), remove: vi.fn() }, onChanged: event() },
  runtime: { onInstalled: event() },
  contextMenus: { create: vi.fn(), onClicked: event() },
  commands: { onCommand: event() },
})
const dbApi = {
  subscribeLabelsForSection: () => vi.fn(),
  subscribeLabelOrder: (_, cb) => { cb({ exists: () => false }); return vi.fn() },
  subscribeEntries: (_, cb) => { cb({ docs: [] }); return vi.fn() },
}
const show = (props) => render(<LinkStorer user={{ uid: 'u' }} dbApi={dbApi} {...props} />)
const field = (name) => screen.getByPlaceholderText(name).value

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('manifest', () => {
  const manifest = read('public/manifest.json')
  it('matches the package version and names files that exist', () => {
    expect(manifest.manifest_version).toBe(3)
    expect(manifest.version).toBe(read('package.json').version)
    for (const file of [...Object.values(manifest.icons), manifest.background.service_worker]) {
      expect(existsSync(path.resolve(__dirname, '../public', file)), file).toBe(true)
    }
  })
  it('asks for no access to every site', () => {
    expect(manifest.permissions.sort()).toEqual(['activeTab', 'contextMenus', 'storage'])
    expect(manifest.host_permissions).toBeUndefined()
  })
})

describe('background script', () => {
  let chrome
  beforeEach(async () => {
    chrome = makeChrome()
    vi.stubGlobal('chrome', chrome)
    vi.resetModules()
    await import('../public/background.js')
  })
  const saved = () => chrome.storage.local.set.mock.calls[0][0].pendingWebsiteAdd

  it('adds the menu item', () => {
    chrome.runtime.onInstalled.fire()
    expect(chrome.contextMenus.create).toHaveBeenCalledWith(expect.objectContaining({ contexts: ['page', 'link'] }))
  })
  it('saves the page or the link that was clicked, then opens the popup', async () => {
    await Promise.all(chrome.contextMenus.onClicked.fire({ menuItemId: 'save-to-teno', pageUrl: PAGE.url }, { title: 'A page' }))
    expect(saved()).toEqual({ url: PAGE.url, title: 'A page' })
    expect(chrome.action.openPopup).toHaveBeenCalled()
    chrome.storage.local.set.mockClear()
    await Promise.all(chrome.contextMenus.onClicked.fire({ menuItemId: 'save-to-teno', pageUrl: PAGE.url, linkUrl: 'https://b.com' }, { title: 'A page' }))
    expect(saved()).toEqual({ url: 'https://b.com', title: '' })
  })
  it('saves the tab on the shortcut only', async () => {
    await Promise.all(chrome.commands.onCommand.fire('other', PAGE))
    expect(chrome.storage.local.set).not.toHaveBeenCalled()
    await Promise.all(chrome.commands.onCommand.fire('save-tab', PAGE))
    expect(saved()).toEqual(PAGE)
  })
  it('marks the icon when Chrome refuses to open the popup', async () => {
    chrome.action.openPopup.mockRejectedValue(new Error('no window'))
    await Promise.all(chrome.commands.onCommand.fire('save-tab', PAGE))
    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '+' })
  })
})

describe('link form', () => {
  it('takes only web pages and cuts long titles', () => {
    expect(pageFields({ url: 'chrome://settings', title: 'S' })).toBeNull()
    expect(pageFields({ url: 'file:///a', title: 'S' })).toBeNull()
    expect(pageFields(undefined)).toBeNull()
    expect(pageFields({ url: 'http://a.com', title: 'x'.repeat(300) }).nickname).toHaveLength(200)
  })
  it('fills in the current tab', async () => {
    vi.stubGlobal('chrome', makeChrome())
    show()
    fireEvent.click(screen.getByRole('button', { name: /save tab/ }))
    await waitFor(() => expect(field('Enter URL')).toBe(PAGE.url))
    expect(field('Add Nickname')).toBe('A page')
  })
  it('says so when the tab cannot be saved, and keeps what was typed', async () => {
    vi.stubGlobal('chrome', makeChrome(undefined, { url: 'chrome://settings', title: 'Settings' }))
    show()
    fireEvent.change(screen.getByPlaceholderText('Add Nickname'), { target: { value: 'Mine' } })
    fireEvent.click(screen.getByRole('button', { name: /save tab/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('no web address')
    expect(field('Add Nickname')).toBe('Mine')
  })
  it('has no tab button outside Chrome', () => {
    show()
    expect(screen.queryByRole('button', { name: /save tab/ })).toBeNull()
  })
  it('takes the page the background script left, once, and shows the links tab', () => {
    const chrome = makeChrome(PAGE)
    vi.stubGlobal('chrome', chrome)
    const onPendingAdd = vi.fn()
    show({ onPendingAdd })
    expect(field('Enter URL')).toBe(PAGE.url)
    expect(chrome.storage.local.remove).toHaveBeenCalledWith('pendingWebsiteAdd')
    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '' })
    act(() => { chrome.storage.onChanged.fire({ pendingWebsiteAdd: { newValue: { url: 'https://c.com', title: 'C' } } }, 'local') })
    expect(field('Enter URL')).toBe('https://c.com')
    expect(onPendingAdd).toHaveBeenCalledTimes(2)
  })
  it('leaves the page alone in the cart', () => {
    const chrome = makeChrome(PAGE)
    vi.stubGlobal('chrome', chrome)
    show({ collectionName: 'cart_items' })
    expect(field('Enter URL')).toBe('')
    expect(chrome.storage.local.remove).not.toHaveBeenCalled()
  })
})
